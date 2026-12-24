import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { computeAttestationSha256 } from "@/lib/crypto";
import { generateReceiptId, saveReceipt } from "@/lib/db";
import { logEvent } from "@/lib/logger";
import { fetchNpmReleaseMetadata } from "@/lib/npm-registry";
import { generateAndVerifyNpmProof } from "@/lib/primus";
import {
  acquireAttestationSlot,
  checkReceiptCreationRateLimit,
  getClientIpFromHeaders,
  releaseAttestationSlot,
} from "@/lib/rate-limit";
import type { ReceiptRecord } from "@/lib/types";
import { validateAndCanonicalizeReleaseInput } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const correlationId = crypto.randomUUID();
  const clientIp = getClientIpFromHeaders(request.headers);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", correlationId },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload.", correlationId },
      { status: 400 }
    );
  }

  const { packageName: rawPkg, version: rawVer } = body as Record<string, unknown>;
  const validated = validateAndCanonicalizeReleaseInput(rawPkg, rawVer);
  if (!validated.ok) {
    return NextResponse.json(
      { error: validated.error, field: validated.field, correlationId },
      { status: 400 }
    );
  }

  const { packageName, version, canonicalRegistryUrl } = validated.data;
  const normalizedKey = `${packageName}@${version}`;

  const rateLimit = checkReceiptCreationRateLimit(clientIp, normalizedKey);
  if (!rateLimit.allowed) {
    logEvent("warn", "receipt.rate_limited", correlationId, { packageName, version });
    return NextResponse.json(
      { error: rateLimit.reason, correlationId },
      {
        status: 429,
        headers: rateLimit.retryAfterSeconds
          ? { "Retry-After": String(rateLimit.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  logEvent("info", "receipt.lookup_started", correlationId, { packageName, version });

  const npmCheck = await fetchNpmReleaseMetadata(canonicalRegistryUrl, packageName, version);
  if (!npmCheck.ok) {
    logEvent("warn", "receipt.npm_lookup_failed", correlationId, {
      packageName,
      version,
      code: npmCheck.code,
    });
    return NextResponse.json(
      { error: npmCheck.message, code: npmCheck.code, correlationId },
      { status: npmCheck.status }
    );
  }

  if (!acquireAttestationSlot()) {
    return NextResponse.json(
      {
        error: "Attestation service is currently busy. Please retry in a few seconds.",
        code: "CONCURRENCY_LIMIT",
        correlationId,
      },
      { status: 503 }
    );
  }

  try {
    logEvent("info", "receipt.primus_started", correlationId, { packageName, version });
    const proof = await generateAndVerifyNpmProof(canonicalRegistryUrl, packageName, version);

    if (!proof.ok) {
      logEvent("warn", "receipt.primus_failed", correlationId, {
        packageName,
        version,
        code: proof.code,
      });
      const status =
        proof.code === "PRIMUS_NOT_CONFIGURED"
          ? 503
          : proof.code === "CLAIM_MISMATCH" || proof.code === "VERIFICATION_FAILED"
            ? 422
            : 502;
      return NextResponse.json(
        { error: proof.message, code: proof.code, correlationId },
        { status }
      );
    }

    const nowIso = new Date().toISOString();
    const receiptId = generateReceiptId();
    const evidenceSha256 = computeAttestationSha256(proof.attestation);

    const record: ReceiptRecord = {
      receiptId,
      packageName,
      version,
      canonicalRegistryUrl,
      attestationJson: proof.attestation,
      primusVerified: true,
      verifiedAt: nowIso,
      createdAt: nowIso,
      attestorAddresses: proof.attestorAddresses,
      extractedClaim: {
        ...proof.claim,
        ...(proof.claim.integrity ? {} : npmCheck.integrity ? { integrity: npmCheck.integrity } : {}),
      },
      evidenceSha256,
      schemaVersion: 1,
    };

    await saveReceipt(record);
    logEvent("info", "receipt.created", correlationId, { receiptId, packageName, version });

    const configuredBaseUrl = process.env.APP_BASE_URL?.trim().replace(/\/$/, "");
    const hostHeader =
      request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
    const isLocalHost =
      hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
    const protoHeader =
      request.headers.get("x-forwarded-proto") || (isLocalHost ? "http" : "https");
    const requestOrigin = hostHeader ? `${protoHeader}://${hostHeader}` : "";
    const baseUrl = isLocalHost ? requestOrigin : configuredBaseUrl || requestOrigin;

    const receiptPath = `/receipts/${receiptId}`;
    const receiptUrl = baseUrl ? `${baseUrl}${receiptPath}` : receiptPath;

    return NextResponse.json(
      {
        receiptId,
        receiptPath,
        receiptUrl,
        packageName,
        version,
        canonicalRegistryUrl,
        primusVerified: true,
        ecdsaVerified: true,
        evidenceSha256,
        verifiedAt: nowIso,
        extractedClaim: record.extractedClaim,
      },
      { status: 201 }
    );
  } catch (err) {
    logEvent("error", "receipt.unexpected_error", correlationId, {
      message: err instanceof Error ? err.message : "Unknown error",
    });
    return NextResponse.json(
      { error: "Unable to create receipt right now. Please try again.", correlationId },
      { status: 500 }
    );
  } finally {
    releaseAttestationSlot();
  }
}
