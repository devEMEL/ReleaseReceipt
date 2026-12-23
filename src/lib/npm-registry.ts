export interface NpmLookupSuccess {
  ok: true;
  name: string;
  version: string;
  integrity?: string;
}

export type NpmLookupFailureCode =
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "TIMEOUT"
  | "INVALID_RESPONSE"
  | "OVERSIZED_RESPONSE"
  | "UNEXPECTED_REDIRECT";

export interface NpmLookupFailure {
  ok: false;
  code: NpmLookupFailureCode;
  status: number;
  message: string;
}

export type NpmLookupResult = NpmLookupSuccess | NpmLookupFailure;

const NPM_ORIGIN = "https://registry.npmjs.org";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB
const REQUEST_TIMEOUT_MS = 8000;

export async function fetchNpmReleaseMetadata(
  canonicalUrl: string,
  expectedPackage: string,
  expectedVersion: string,
  fetchImpl: typeof fetch = fetch
): Promise<NpmLookupResult> {
  const parsedUrl = new URL(canonicalUrl);
  if (parsedUrl.origin !== NPM_ORIGIN || parsedUrl.protocol !== "https:") {
    return {
      ok: false,
      code: "UNEXPECTED_REDIRECT",
      status: 400,
      message: "Invalid npm registry URL.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetchImpl(canonicalUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "ReleaseReceipt/1.0",
      },
      redirect: "manual",
      signal: controller.signal,
      cache: "no-store",
    });

    if (response.status >= 300 && response.status < 400) {
      return {
        ok: false,
        code: "UNEXPECTED_REDIRECT",
        status: 502,
        message: "npm registry returned an unexpected redirect.",
      };
    }

    if (response.status === 404) {
      return {
        ok: false,
        code: "NOT_FOUND",
        status: 404,
        message: `Package "${expectedPackage}@${expectedVersion}" was not found on the npm registry.`,
      };
    }

    if (response.status === 429) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        status: 503,
        message: "npm registry is currently rate-limiting requests. Please try again shortly.",
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        code: "UPSTREAM_ERROR",
        status: 502,
        message: `npm registry returned an error (${response.status}).`,
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return {
        ok: false,
        code: "INVALID_RESPONSE",
        status: 502,
        message: "npm registry returned a non-JSON response.",
      };
    }

    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
        return {
          ok: false,
          code: "OVERSIZED_RESPONSE",
          status: 502,
          message: "npm registry response exceeded the maximum allowed size.",
        };
      }
    }

    const rawText = await response.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_RESPONSE_BYTES) {
      return {
        ok: false,
        code: "OVERSIZED_RESPONSE",
        status: 502,
        message: "npm registry response exceeded the maximum allowed size.",
      };
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        code: "INVALID_RESPONSE",
        status: 502,
        message: "npm registry returned malformed JSON.",
      };
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      parsed.name !== expectedPackage ||
      parsed.version !== expectedVersion
    ) {
      return {
        ok: false,
        code: "INVALID_RESPONSE",
        status: 502,
        message: "npm registry response did not match the requested package and version.",
      };
    }

    const dist = parsed.dist as Record<string, unknown> | undefined;
    const integrity = typeof dist?.integrity === "string" ? dist.integrity : undefined;

    return {
      ok: true,
      name: parsed.name,
      version: parsed.version,
      integrity,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        code: "TIMEOUT",
        status: 504,
        message: "Timed out while checking the npm registry.",
      };
    }
    return {
      ok: false,
      code: "UPSTREAM_ERROR",
      status: 502,
      message: "Failed to reach the npm registry.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
