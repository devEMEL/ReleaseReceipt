import { CheckCircle2, ExternalLink, Lock } from "lucide-react";
import { CreateReceiptForm } from "@/components/CreateReceiptForm";
import { TruthBoundaryNotice } from "@/components/TruthBoundaryNotice";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e2dfd7] bg-white px-3 py-1 text-xs font-medium text-[#525d55]">
          <span className="h-2 w-2 rounded-full bg-[#b7f34d] ring-1 ring-[#16422b]/30" />
          Powered by Primus zkTLS · No extension or wallet required
        </div>

        <h1 className="mt-5 font-serif text-4xl font-medium tracking-tight text-[#141b16] sm:text-5xl">
          Proof that you shipped.
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[#525d55] sm:text-lg">
          Turn an npm release into a shareable, verifiable receipt. No screenshots. No account.
          Just cryptographic proof that the npm registry listed your exact version.
        </p>
      </section>

      <section className="mt-8">
        <CreateReceiptForm />
      </section>

      <section className="mt-6">
        <TruthBoundaryNotice />
      </section>

      <section className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-serif text-2xl font-medium text-[#141b16]">
            Why a receipt instead of a screenshot?
          </h2>
          <p className="text-sm leading-relaxed text-[#525d55]">
            Freelancers, independent developers, and grant builders often need to prove to a
            client or reviewer that a specific release shipped. Screenshots are trivial to edit.
          </p>
          <ul className="space-y-2.5 text-sm text-[#141b16]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16422b]" aria-hidden="true" />
              <span>Bound to the exact npm registry URL, package name, and semantic version.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16422b]" aria-hidden="true" />
              <span>Verified server-side with Primus zkTLS before any receipt URL is issued.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16422b]" aria-hidden="true" />
              <span>Anyone with the link can inspect and re-verify the signed attestation.</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-xl border border-[#e2dfd7] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2dfd7] pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#525d55]">
                Sample receipt preview (illustrative)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2efe8] px-2.5 py-0.5 text-xs font-medium text-[#525d55]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Example layout
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-mono text-lg font-semibold text-[#141b16]">zod@3.24.1</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16422b] px-2.5 py-0.5 text-xs font-semibold text-[#faf8f4]">
                  Primus Verified
                </span>
              </div>

              <dl className="divide-y divide-[#e2dfd7] rounded-lg border border-[#e2dfd7] bg-[#faf8f4] text-xs">
                <div className="grid grid-cols-1 gap-1 px-3.5 py-2.5 sm:grid-cols-3">
                  <dt className="font-semibold text-[#525d55]">Claim</dt>
                  <dd className="sm:col-span-2 text-[#141b16]">
                    npm registry listed <span className="font-mono">zod@3.24.1</span> at check time
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 px-3.5 py-2.5 sm:grid-cols-3">
                  <dt className="font-semibold text-[#525d55]">Registry source</dt>
                  <dd className="sm:col-span-2 font-mono text-[#141b16] inline-flex items-center gap-1 break-all">
                    https://registry.npmjs.org/zod/3.24.1
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#525d55]" aria-hidden="true" />
                  </dd>
                </div>
                <div className="grid grid-cols-1 gap-1 px-3.5 py-2.5 sm:grid-cols-3">
                  <dt className="font-semibold text-[#525d55]">Proof verified at</dt>
                  <dd className="sm:col-span-2 font-mono text-[#141b16]">
                    Timestamp recorded on issuance
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
