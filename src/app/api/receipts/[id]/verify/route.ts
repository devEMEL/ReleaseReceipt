import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  getReceiptById,
  isValidReceiptIdFormat,
  recordReverificationResult,
} from "@/lib/db";
import { logEvent } from "@/lib/logger";
import { reverifyStoredAttestation } from "@/lib/primus";
import { checkReverifyRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const correlationId = crypto.randomUUID();
  const { id } = await context.params;

  if (!isValidReceiptIdFormat(id)) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  const clientIp = getClientIpFromHeaders(request.headers);
  const rateLimit = checkReverifyRateLimit(clientIp, id);
  if (!rateLimit.allowed) {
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

  const record = await getReceiptById(id);
  if (!record) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  const result = await reverifyStoredAttestation(record);
  const checkedAt = new Date().toISOString();
  await recordReverificationResult(id, result.valid, checkedAt);

  logEvent("info", "receipt.reverified", correlationId, {
    receiptId: id,
    valid: result.valid,
  });

  return NextResponse.json(
    {
      receiptId: id,
      valid: result.valid,
      ecdsaVerified: result.ecdsaVerified,
      evidenceIntegrityMatch: result.evidenceIntegrityMatch,
      evidenceSha256: result.evidenceSha256,
      checkedAt,
      ...(result.reason ? { reason: result.reason } : {}),
    },
    { status: 200 }
  );
}
