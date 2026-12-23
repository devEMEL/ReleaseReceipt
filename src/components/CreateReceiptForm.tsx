"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Copy, Loader2, ShieldAlert } from "lucide-react";

type GenerationStep = 0 | 1 | 2 | 3;

const STEPS = [
  "Validating release & npm registry metadata",
  "Requesting Primus zkTLS proof",
  "Verifying attestation & claim binding",
  "Issuing immutable receipt",
];

interface CreatedReceipt {
  receiptId: string;
  receiptPath: string;
  receiptUrl: string;
  packageName: string;
  version: string;
  canonicalRegistryUrl: string;
  primusVerified: boolean;
  verifiedAt: string;
}

export function CreateReceiptForm() {
  const [packageName, setPackageName] = useState("");
  const [version, setVersion] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState<GenerationStep>(0);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [created, setCreated] = useState<CreatedReceipt | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isSubmitting) return;
    const t1 = setTimeout(() => setActiveStep(1), 900);
    const t2 = setTimeout(() => setActiveStep(2), 4500);
    const t3 = setTimeout(() => setActiveStep(3), 8500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isSubmitting]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreated(null);
    setCopied(false);
    setActiveStep(0);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageName, version }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError({
          message: data.error || "Unable to generate receipt.",
          code: data.code,
        });
        return;
      }

      setCreated(data as CreatedReceipt);
    } catch {
      setError({
        message: "Network error while contacting ReleaseReceipt. Please try again.",
        code: "NETWORK_ERROR",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyLink() {
    if (!created) return;
    const shareUrl =
      created.receiptUrl.startsWith("http")
        ? created.receiptUrl
        : `${window.location.origin}${created.receiptPath}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  function fillExample(pkg: string, ver: string) {
    setPackageName(pkg);
    setVersion(ver);
    setError(null);
  }

  return (
    <div className="rounded-xl border border-[#e2dfd7] bg-white p-5 shadow-xs sm:p-7">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label
              htmlFor="packageName"
              className="block text-xs font-semibold uppercase tracking-wider text-[#525d55]"
            >
              npm package name
            </label>
            <input
              id="packageName"
              name="packageName"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. zod or @scope/package"
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              disabled={isSubmitting}
              required
              className="mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-[#faf8f4] px-3.5 py-2.5 font-mono text-sm text-[#141b16] placeholder:text-[#8c948e] focus:border-[#16422b] focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="version"
              className="block text-xs font-semibold uppercase tracking-wider text-[#525d55]"
            >
              Exact version
            </label>
            <input
              id="version"
              name="version"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. 3.24.1"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              disabled={isSubmitting}
              required
              className="mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-[#faf8f4] px-3.5 py-2.5 font-mono text-sm text-[#141b16] placeholder:text-[#8c948e] focus:border-[#16422b] focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#525d55]">
            <span>Examples:</span>
            <button
              type="button"
              onClick={() => fillExample("zod", "3.24.1")}
              disabled={isSubmitting}
              className="rounded-md border border-[#e2dfd7] bg-[#faf8f4] px-2 py-1 font-mono text-xs text-[#141b16] hover:border-[#16422b] transition-colors disabled:opacity-50"
            >
              zod@3.24.1
            </button>
            <button
              type="button"
              onClick={() => fillExample("@primuslabs/zktls-core-sdk", "0.3.9")}
              disabled={isSubmitting}
              className="rounded-md border border-[#e2dfd7] bg-[#faf8f4] px-2 py-1 font-mono text-xs text-[#141b16] hover:border-[#16422b] transition-colors disabled:opacity-50"
            >
              @primuslabs/zktls-core-sdk@0.3.9
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#16422b] px-5 py-2.5 text-sm font-semibold text-[#faf8f4] hover:bg-[#0f311f] transition-colors disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating proof...
              </>
            ) : (
              <>
                Create a release receipt
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>

      {isSubmitting && (
        <div
          aria-live="polite"
          className="mt-6 rounded-lg border border-[#e2dfd7] bg-[#faf8f4] p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
            Attestation progress
          </p>
          <ol className="mt-3 space-y-2.5">
            {STEPS.map((label, idx) => {
              const isDone = idx < activeStep;
              const isCurrent = idx === activeStep;
              return (
                <li key={label} className="flex items-center gap-2.5 text-sm">
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16422b]" aria-hidden="true" />
                  ) : isCurrent ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#16422b]" aria-hidden="true" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border border-[#d6d2c8]"
                    />
                  )}
                  <span
                    className={
                      isCurrent
                        ? "font-medium text-[#141b16]"
                        : isDone
                          ? "text-[#16422b]"
                          : "text-[#8c948e]"
                    }
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#991b1b]"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">No receipt issued</p>
              <p className="mt-1">{error.message}</p>
              {error.code && (
                <p className="mt-1.5 font-mono text-xs opacity-80">Code: {error.code}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {created && (
        <div
          aria-live="polite"
          className="mt-6 rounded-lg border border-[#16422b]/30 bg-[#16422b]/[0.04] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#b7f34d] px-2.5 py-0.5 text-xs font-semibold text-[#142616]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Primus zkTLS Verified
            </div>
            <span className="font-mono text-xs text-[#525d55]">
              Checked {new Date(created.verifiedAt).toUTCString()}
            </span>
          </div>

          <p className="mt-3 font-mono text-base font-semibold text-[#141b16] break-all">
            {created.packageName}@{created.version}
          </p>
          <p className="mt-1 text-xs text-[#525d55] break-all">
            Source: {created.canonicalRegistryUrl}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 rounded-lg border border-[#16422b] bg-white px-4 py-2 text-sm font-semibold text-[#16422b] hover:bg-[#faf8f4] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Link copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy receipt link
                </>
              )}
            </button>

            <Link
              href={created.receiptPath}
              className="inline-flex items-center gap-2 rounded-lg bg-[#16422b] px-4 py-2 text-sm font-semibold text-[#faf8f4] hover:bg-[#0f311f] transition-colors"
            >
              View receipt
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
