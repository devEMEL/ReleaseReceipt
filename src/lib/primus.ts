import { PrimusCoreTLS } from "@primuslabs/zktls-core-sdk";
import { computeAttestationSha256 } from "./crypto";
import type { AttestationRecord, ExtractedClaim } from "./types";

const DEFAULT_APP_ID = "0x72aa95c71467806025f6179648bafaa8b8f39739";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const MAX_CLOCK_SKEW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTESTATION_AGE_MS = 30 * 60 * 1000; // 30 minutes for freshly generated proofs

export interface PrimusConfigStatus {
  configured: boolean;
  appId: string;
  hasSecret: boolean;
  subjectAddress: string;
}

export function getPrimusConfigStatus(): PrimusConfigStatus {
  const appId = process.env.PRIMUS_APP_ID?.trim() || DEFAULT_APP_ID;
  const hasSecret = Boolean(process.env.PRIMUS_APP_SECRET?.trim());
  const subjectAddress = process.env.PRIMUS_SUBJECT_ADDRESS?.trim() || ZERO_ADDRESS;
  return {
    configured: Boolean(appId && hasSecret),
    appId,
    hasSecret,
    subjectAddress,
  };
}

export type ClaimBindingResult =
  | { ok: true; claim: ExtractedClaim }
  | { ok: false; error: string };

/**
 * Pure application-level claim-binding check.
 * Ensures the Primus attestation proves the exact npm URL, package name, and version.
 */
export function validateClaimBinding(
  attestation: AttestationRecord,
  expectedCanonicalUrl: string,
  expectedPackageName: string,
  expectedVersion: string,
  options?: { nowMs?: number; skipFreshnessCheck?: boolean }
): ClaimBindingResult {
  if (!attestation || typeof attestation !== "object") {
    return { ok: false, error: "Attestation payload is missing or malformed." };
  }

  if (!Array.isArray(attestation.signatures) || attestation.signatures.length === 0) {
    return { ok: false, error: "Attestation is missing cryptographic signatures." };
  }

  if (!attestation.request || attestation.request.url !== expectedCanonicalUrl) {
    return {
      ok: false,
      error: "Attested request URL does not match the canonical npm registry endpoint.",
    };
  }

  if (attestation.request.method?.toUpperCase() !== "GET") {
    return { ok: false, error: "Attested HTTP method must be GET." };
  }

  if (typeof attestation.timestamp !== "number" || !Number.isFinite(attestation.timestamp)) {
    return { ok: false, error: "Attestation timestamp is missing or invalid." };
  }

  if (!options?.skipFreshnessCheck) {
    const nowMs = options?.nowMs ?? Date.now();
    // Primus timestamps are typically in milliseconds; normalize if seconds.
    const tsMs = attestation.timestamp < 1e12 ? attestation.timestamp * 1000 : attestation.timestamp;
    if (tsMs > nowMs + MAX_CLOCK_SKEW_MS) {
      return { ok: false, error: "Attestation timestamp is in the future." };
    }
    if (nowMs - tsMs > MAX_ATTESTATION_AGE_MS) {
      return { ok: false, error: "Attestation timestamp is stale." };
    }
  }

  if (typeof attestation.data !== "string" || !attestation.data.trim()) {
    return { ok: false, error: "Attestation contains no extracted data." };
  }

  let parsedData: Record<string, unknown>;
  try {
    parsedData = JSON.parse(attestation.data) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "Attestation extracted data is not valid JSON." };
  }

  const attestedName = typeof parsedData.name === "string" ? parsedData.name : "";
  const attestedVersion = typeof parsedData.version === "string" ? parsedData.version : "";
  const attestedIntegrity =
    typeof parsedData.integrity === "string" && parsedData.integrity.trim()
      ? parsedData.integrity
      : undefined;

  if (attestedName !== expectedPackageName || attestedVersion !== expectedVersion) {
    return {
      ok: false,
      error: "Attested package name or version does not match the requested release.",
    };
  }

  return {
    ok: true,
    claim: {
      name: attestedName,
      version: attestedVersion,
      ...(attestedIntegrity ? { integrity: attestedIntegrity } : {}),
    },
  };
}

export type ProofGenerationResult =
  | {
      ok: true;
      attestation: AttestationRecord;
      claim: ExtractedClaim;
      attestorAddresses: string[];
    }
  | {
      ok: false;
      code: "PRIMUS_NOT_CONFIGURED" | "ATTESTATION_FAILED" | "VERIFICATION_FAILED" | "CLAIM_MISMATCH";
      message: string;
    };

const globalForPrimus = globalThis as typeof globalThis & {
  __rrPrimusClient?: PrimusCoreTLS | null;
  __rrPrimusClientKey?: string;
  __rrPrimusInitPromise?: Promise<PrimusCoreTLS> | null;
};

async function getPrimusClient(appId: string, appSecret: string): Promise<PrimusCoreTLS> {
  const key = `${appId}:${appSecret.slice(0, 8)}:${appSecret.length}`;
  if (globalForPrimus.__rrPrimusClient && globalForPrimus.__rrPrimusClientKey === key) {
    return globalForPrimus.__rrPrimusClient;
  }
  if (globalForPrimus.__rrPrimusInitPromise && globalForPrimus.__rrPrimusClientKey === key) {
    return globalForPrimus.__rrPrimusInitPromise;
  }

  globalForPrimus.__rrPrimusClientKey = key;
  globalForPrimus.__rrPrimusInitPromise = (async () => {
    const client = new PrimusCoreTLS();
    await client.init(appId, appSecret, "auto");
    globalForPrimus.__rrPrimusClient = client;
    return client;
  })().catch((err) => {
    globalForPrimus.__rrPrimusClient = null;
    globalForPrimus.__rrPrimusClientKey = "";
    globalForPrimus.__rrPrimusInitPromise = null;
    throw err;
  });

  return globalForPrimus.__rrPrimusInitPromise;
}

export async function generateAndVerifyNpmProof(
  canonicalRegistryUrl: string,
  expectedPackageName: string,
  expectedVersion: string
): Promise<ProofGenerationResult> {
  const { configured, appId, subjectAddress } = getPrimusConfigStatus();
  const appSecret = process.env.PRIMUS_APP_SECRET?.trim();

  if (!configured || !appSecret) {
    return {
      ok: false,
      code: "PRIMUS_NOT_CONFIGURED",
      message:
        "Primus zkTLS server credentials are not configured. Set PRIMUS_APP_ID and PRIMUS_APP_SECRET in server environment variables.",
    };
  }

  try {
    const primus = await getPrimusClient(appId, appSecret);

    const request = primus.generateRequestParams(
      {
        url: canonicalRegistryUrl,
        method: "GET",
        header: { Accept: "application/json" },
        body: "",
      },
      [
        { keyName: "name", parseType: "json", parsePath: "$.name" },
        { keyName: "version", parseType: "json", parsePath: "$.version" },
        { keyName: "integrity", parseType: "json", parsePath: "$.dist.integrity" },
      ],
      subjectAddress
    );

    request.setAttMode({ algorithmType: "proxytls", resultType: "plain" });
    const requestStr = request.toJsonString();
    const signedRequestStr = await primus.sign(requestStr);

    const rawAttestation = await primus.startAttestation(signedRequestStr, {
      timeout: 45000,
    });

    const attestation = rawAttestation as unknown as AttestationRecord;
    const isSignatureValid = primus.verifyAttestation(rawAttestation as never);

    if (!isSignatureValid) {
      return {
        ok: false,
        code: "VERIFICATION_FAILED",
        message: "Primus attestation signature verification failed.",
      };
    }

    const binding = validateClaimBinding(
      attestation,
      canonicalRegistryUrl,
      expectedPackageName,
      expectedVersion
    );

    if (!binding.ok) {
      return {
        ok: false,
        code: "CLAIM_MISMATCH",
        message: binding.error,
      };
    }

    const attestorAddresses = Array.isArray(attestation.attestors)
      ? attestation.attestors
          .map((a) => a?.attestorAddr)
          .filter((addr): addr is string => typeof addr === "string" && addr.length > 0)
      : [];

    return {
      ok: true,
      attestation,
      claim: binding.claim,
      attestorAddresses,
    };
  } catch (err) {
    const errObj = err as {
      name?: unknown;
      code?: unknown;
      subCode?: unknown;
      message?: unknown;
      data?: {
        retdesc?: unknown;
        details?: { errlog?: { desc?: unknown } };
      };
    } | null;
    const primusCode = errObj?.code != null ? String(errObj.code) : "";
    const rawMsg = typeof errObj?.message === "string" ? errObj.message : "";
    const retdesc =
      typeof errObj?.data?.retdesc === "string"
        ? errObj.data.retdesc
        : typeof errObj?.data?.details?.errlog?.desc === "string"
          ? errObj.data.details.errlog.desc
          : "";

    console.error("[primus] startAttestation error:", {
      name: errObj?.name,
      code: primusCode,
      subCode: errObj?.subCode,
      message: rawMsg,
      retdesc,
    });

    let message = "Primus zkTLS attestation failed to complete. Please try again.";
    if (primusCode === "-1002003" || primusCode === "-1002005" || /quota/i.test(rawMsg)) {
      message = "Primus developer quota is exhausted or expired.";
    } else if (/too many requests/i.test(rawMsg)) {
      message = "Primus attestor rate limit hit. Please wait 20 seconds and try again.";
    } else if (
      primusCode === "10003" ||
      primusCode === "10004" ||
      /connect.*pado|proxy/i.test(rawMsg) ||
      /connect.*pado|proxy/i.test(retdesc)
    ) {
      message =
        "Unable to connect to the Primus attestor network (api2.padolabs.org:443). Check network/firewall access or try from your deployed environment.";
    } else if (/\[ParseJsonError\]|30004:/.test(retdesc) || /\[ParseJsonError\]|30004:/.test(rawMsg)) {
      message =
        "Primus zkTLS could not parse this package's npm manifest (caused by a known SDK JSON-key regex bug when a package.json key contains characters like '(ts|tsx)'). Try another package or version.";
    } else if (retdesc) {
      message = `Primus zkTLS attestation failed (${primusCode ? `code ${primusCode}: ` : ""}${retdesc}).`;
    } else if (rawMsg) {
      message = `Primus zkTLS attestation failed (${primusCode ? `code ${primusCode}: ` : ""}${rawMsg}).`;
    } else if (primusCode) {
      message = `Primus zkTLS attestation failed (SDK code ${primusCode}). Please try again.`;
    }

    return {
      ok: false,
      code: "ATTESTATION_FAILED",
      message,
    };
  }
}

export async function reverifyStoredAttestation(
  record: {
    attestationJson: AttestationRecord;
    canonicalRegistryUrl: string;
    packageName: string;
    version: string;
    evidenceSha256?: string;
  }
): Promise<{
  valid: boolean;
  ecdsaVerified: boolean;
  evidenceIntegrityMatch: boolean;
  evidenceSha256: string;
  reason?: string;
}> {
  const computedSha256 = computeAttestationSha256(record.attestationJson);
  const evidenceIntegrityMatch = record.evidenceSha256
    ? computedSha256 === record.evidenceSha256
    : true;

  if (!evidenceIntegrityMatch) {
    return {
      valid: false,
      ecdsaVerified: false,
      evidenceIntegrityMatch: false,
      evidenceSha256: computedSha256,
      reason: "Stored attestation SHA-256 fingerprint does not match the recorded evidence hash.",
    };
  }

  try {
    const primus = new PrimusCoreTLS();
    const isSignatureValid = primus.verifyAttestation(record.attestationJson as never);
    if (!isSignatureValid) {
      return {
        valid: false,
        ecdsaVerified: false,
        evidenceIntegrityMatch,
        evidenceSha256: computedSha256,
        reason: "Primus ECDSA signature verification failed.",
      };
    }

    const binding = validateClaimBinding(
      record.attestationJson,
      record.canonicalRegistryUrl,
      record.packageName,
      record.version,
      { skipFreshnessCheck: true }
    );

    if (!binding.ok) {
      return {
        valid: false,
        ecdsaVerified: true,
        evidenceIntegrityMatch,
        evidenceSha256: computedSha256,
        reason: binding.error,
      };
    }

    return {
      valid: true,
      ecdsaVerified: true,
      evidenceIntegrityMatch,
      evidenceSha256: computedSha256,
    };
  } catch {
    return {
      valid: false,
      ecdsaVerified: false,
      evidenceIntegrityMatch,
      evidenceSha256: computedSha256,
      reason: "Unable to verify attestation payload.",
    };
  }
}
