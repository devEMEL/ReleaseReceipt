"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, RefreshCw, ShieldCheck, ShieldX } from "lucide-react";
import type { PublicReceiptView } from "@/lib/types";

export function ReceiptInspector({ receipt }: { receipt: PublicReceiptView }) {
  const [copied, setCopied] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [reverifyResult, setReverifyResult] = useState<{
    valid: boolean;
    checkedAt: string;
    reason?: string;
  } | null>(
    receipt.lastReverifiedAt && typeof receipt.lastReverifyPassed === "boolean"
      ? {
          valid: receipt.lastReverifyPassed,
          checkedAt: receipt.lastReverifiedAt,
        }
      : null
  );
  const [reverifyError, setReverifyError] = useState<string | null>(null);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard errors
    }
  }

  async function handleReverify() {
    setIsVerifying(true);
    setReverifyError(null);
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(receipt.receiptId)}/verify`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setReverifyError(data.error || "Re-verification request failed.");
        return;
      }
      setReverifyResult({
        valid: Boolean(data.valid),
        checkedAt: data.checkedAt,
        reason: data.reason,
      });
    } catch {
      setReverifyError("Network error while re-verifying stored proof.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleCopySha() {
    try {
      await navigator.clipboard.writeText(receipt.evidenceSha256);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 2500);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#e2dfd7] bg-[#faf8f4] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
            SHA-256 Evidence Fingerprint (canonical attestation)
          </span>
          <button
            type="button"
            onClick={handleCopySha}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d6d2c8] bg-white px-2.5 py-1 text-xs font-medium text-[#141b16] hover:border-[#16422b] transition-colors"
          >
            {copiedSha ? (
              <>
                <Check className="h-3 w-3 text-[#16422b]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy SHA-256
              </>
            )}
          </button>
        </div>
        <p className="mt-1.5 font-mono text-xs text-[#141b16] break-all">
          {receipt.evidenceSha256}
        </p>
        <p className="mt-1.5 text-[11px] text-[#525d55]">
          Locally calculated from canonical JSON of the stored Primus attestation to detect
          tampering. SHA-256 alone does not prove npm publication.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleCopyUrl}
          className="inline-flex items-center gap-2 rounded-lg bg-[#16422b] px-4 py-2 text-sm font-semibold text-[#faf8f4] hover:bg-[#0f311f] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              Receipt URL copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy receipt link
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReverify}
          disabled={isVerifying}
          className="inline-flex items-center gap-2 rounded-lg border border-[#d6d2c8] bg-white px-4 py-2 text-sm font-semibold text-[#141b16] hover:border-[#16422b] transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isVerifying ? "animate-spin" : ""}`} aria-hidden="true" />
          {isVerifying ? "Re-verifying..." : "Re-verify stored proof"}
        </button>
      </div>

      {reverifyError && (
        <p role="alert" className="text-xs text-[#991b1b]">
          {reverifyError}
        </p>
      )}

      {reverifyResult && (
        <div
          aria-live="polite"
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
            reverifyResult.valid
              ? "border-[#16422b]/30 bg-[#16422b]/[0.04] text-[#16422b]"
              : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
          }`}
        >
          {reverifyResult.valid ? (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold">
              {reverifyResult.valid
                ? "Stored attestation signature & claim binding verified"
                : "Stored attestation re-verification failed"}
            </p>
            <p className="mt-0.5 opacity-85">
              Re-checked at {new Date(reverifyResult.checkedAt).toUTCString()}
              {reverifyResult.reason ? ` — ${reverifyResult.reason}` : ""}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#e2dfd7] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-[#141b16] hover:bg-[#faf8f4] transition-colors"
        >
          <span>Attestation &amp; Proof Inspector</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#525d55]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#525d55]" aria-hidden="true" />
          )}
        </button>

        {expanded && (
          <div className="border-t border-[#e2dfd7] bg-[#faf8f4] p-4 space-y-4">
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#525d55]">Request URL</p>
                <p className="mt-1 font-mono text-[#141b16] break-all">
                  {receipt.attestationInspector.requestMethod}{" "}
                  {receipt.attestationInspector.requestUrl}
                </p>
              </div>
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#525d55]">
                  Attestation Timestamp
                </p>
                <p className="mt-1 font-mono text-[#141b16]">
                  {receipt.attestationInspector.timestamp}
                </p>
              </div>
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#525d55]">
                  Subject / Recipient Address
                </p>
                <p className="mt-1 font-mono text-[#141b16] break-all">
                  {receipt.attestationInspector.recipient}
                </p>
              </div>
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#525d55]">
                  Primus Attestor(s)
                </p>
                <p className="mt-1 font-mono text-[#141b16] break-all">
                  {receipt.attestationInspector.attestors.length > 0
                    ? receipt.attestationInspector.attestors.map((a) => a.attestorAddr).join(", ")
                    : "Verified Primus Attestor"}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
                Attested Extracted Data
              </p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-[#e2dfd7] bg-white p-3 font-mono text-xs text-[#141b16]">
                {receipt.attestationInspector.data}
              </pre>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
                Attestor Signature(s)
              </p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-[#e2dfd7] bg-white p-3 font-mono text-xs text-[#141b16]">
                {JSON.stringify(receipt.attestationInspector.signatures, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
