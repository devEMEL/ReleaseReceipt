const SECRET_PATTERNS = [
  /PRIMUS_APP_SECRET\s*[:=]\s*[^\s,;]+/gi,
  /appSecret["']?\s*[:=]\s*["'][^"']+["']/gi,
  /0x[a-fA-F0-9]{64}/g,
];

export function redactSensitiveText(input: string): string {
  let output = input;
  const envSecret = process.env.PRIMUS_APP_SECRET;
  if (envSecret && envSecret.length > 6) {
    output = output.split(envSecret).join("[REDACTED_SECRET]");
  }
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, "[REDACTED]");
  }
  return output;
}

export function logEvent(
  level: "info" | "warn" | "error",
  event: string,
  correlationId: string,
  meta?: Record<string, unknown>
): void {
  const safeMeta = meta
    ? JSON.parse(redactSensitiveText(JSON.stringify(meta)))
    : undefined;

  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    correlationId,
    ...(safeMeta ? { meta: safeMeta } : {}),
  };

  if (level === "error") {
    console.error(JSON.stringify(entry));
  } else if (level === "warn") {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
