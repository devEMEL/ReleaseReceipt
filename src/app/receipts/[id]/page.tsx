import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import { getReceiptById, isValidReceiptIdFormat, toPublicReceiptView } from "@/lib/db";
import { ReceiptInspector } from "@/components/ReceiptInspector";
import { TruthBoundaryNotice } from "@/components/TruthBoundaryNotice";

export const dynamic = "force-dynamic";

export default async function PublicReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isValidReceiptIdFormat(id)) {
    notFound();
  }

  const record = await getReceiptById(id);
  if (!record) {
    notFound();
  }

  const receipt = toPublicReceiptView(record);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525d55] hover:text-[#141b16] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Create another receipt
        </Link>
      </div>

      <article className="rounded-xl border border-[#e2dfd7] bg-white p-5 shadow-xs sm:p-7 space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e2dfd7] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
              ReleaseReceipt · Public Attestation
            </p>
            <h1 className="mt-1.5 font-mono text-2xl font-semibold text-[#141b16] break-all sm:text-3xl">
              {receipt.packageName}@{receipt.version}
            </h1>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#b7f34d] px-3 py-1 text-xs font-semibold text-[#142616]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {receipt.primusVerified ? "Primus zkTLS Verified" : "Unverified"}
          </span>
        </header>

        <section className="rounded-lg border border-[#16422b]/20 bg-[#16422b]/[0.03] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16422b]">
            Verified Claim
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#141b16]">
            The npm registry (<span className="font-mono">registry.npmjs.org</span>) listed{" "}
            <span className="font-mono font-semibold">
              {receipt.packageName}@{receipt.version}
            </span>{" "}
            when this Primus zkTLS attestation was checked at{" "}
            <span className="font-mono">{new Date(receipt.verifiedAt).toUTCString()}</span>.
          </p>
          <p className="mt-2 text-xs text-[#525d55]">
            Note: &ldquo;Proof verified at {new Date(receipt.verifiedAt).toISOString()}&rdquo; is a
            time-bound record of that check, not a guarantee that npm currently lists this version.
          </p>
        </section>

        <section>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#525d55] mb-2.5">
            Receipt Details
          </h2>
          <dl className="divide-y divide-[#e2dfd7] rounded-lg border border-[#e2dfd7] bg-[#faf8f4] text-sm">
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">Receipt ID</dt>
              <dd className="sm:col-span-2 font-mono text-xs text-[#141b16] break-all">
                {receipt.receiptId}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">Package</dt>
              <dd className="sm:col-span-2 font-mono text-[#141b16] break-all">
                {receipt.packageName}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">Exact version</dt>
              <dd className="sm:col-span-2 font-mono text-[#141b16]">{receipt.version}</dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">npm source URL</dt>
              <dd className="sm:col-span-2 font-mono text-xs text-[#141b16] break-all">
                <a
                  href={receipt.canonicalRegistryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-[#16422b]"
                >
                  {receipt.canonicalRegistryUrl}
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </dd>
            </div>
            {receipt.extractedClaim.integrity && (
              <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
                <dt className="font-medium text-[#525d55]">dist.integrity</dt>
                <dd className="sm:col-span-2 font-mono text-xs text-[#141b16] break-all">
                  {receipt.extractedClaim.integrity}
                </dd>
              </div>
            )}
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">Proof verified at</dt>
              <dd className="sm:col-span-2 font-mono text-xs text-[#141b16]">
                {new Date(receipt.verifiedAt).toUTCString()}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">ECDSA signature</dt>
              <dd className="sm:col-span-2 text-xs text-[#141b16]">
                {receipt.ecdsaVerified ? (
                  <span className="font-medium text-[#16422b]">
                    Verified (secp256k1 · Primus attestor key)
                  </span>
                ) : (
                  <span className="font-medium text-[#991b1b]">Unverified</span>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-medium text-[#525d55]">Stored evidence</dt>
              <dd className="sm:col-span-2 text-xs text-[#141b16]">
                {receipt.evidenceIntegrityMatch ? (
                  <span className="font-medium text-[#16422b]">
                    SHA-256 integrity intact
                  </span>
                ) : (
                  <span className="font-medium text-[#991b1b]">
                    Integrity mismatch detected
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <ReceiptInspector receipt={receipt} />

        <TruthBoundaryNotice compact />
      </article>
    </div>
  );
}
