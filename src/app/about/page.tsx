import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TruthBoundaryNotice } from "@/components/TruthBoundaryNotice";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525d55] hover:text-[#141b16] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to ReleaseReceipt
        </Link>
        <h1 className="mt-4 font-serif text-3xl font-medium text-[#141b16] sm:text-4xl">
          Methodology &amp; Verification
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#525d55]">
          How ReleaseReceipt uses Primus zkTLS to turn an npm registry listing into an
          independently verifiable receipt.
        </p>
      </div>

      <TruthBoundaryNotice />

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-[#141b16]">What is zkTLS?</h2>
        <p className="text-sm leading-relaxed text-[#525d55]">
          When your browser or server fetches data over HTTPS (TLS), the server does not normally
          sign the response for third parties. zkTLS allows a Primus attestor to participate in
          the TLS session and produce a cryptographic attestation confirming that a specific HTTPS
          endpoint returned specific JSON fields at a recorded timestamp — without needing custom
          APIs from npm.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-[#141b16]">
          How ReleaseReceipt verifies a release
        </h2>
        <ol className="list-decimal pl-5 space-y-2.5 text-sm leading-relaxed text-[#525d55]">
          <li>
            <strong className="text-[#141b16]">Strict input validation:</strong> The backend
            validates the npm package name and exact semantic version, rejecting ranges, tags, and
            unsafe characters.
          </li>
          <li>
            <strong className="text-[#141b16]">Fixed-origin URL construction:</strong> The server
            constructs the canonical{" "}
            <code className="font-mono text-xs bg-[#f2efe8] px-1.5 py-0.5 rounded">
              https://registry.npmjs.org/&#123;package&#125;/&#123;version&#125;
            </code>{" "}
            endpoint itself. Arbitrary URLs are never accepted.
          </li>
          <li>
            <strong className="text-[#141b16]">Server-side Primus Core SDK attestation:</strong>{" "}
            Using <code className="font-mono text-xs">@primuslabs/zktls-core-sdk</code> in{" "}
            <code className="font-mono text-xs">proxytls</code> mode, the backend obtains a signed
            attestation extracting <code className="font-mono text-xs">$.name</code>,{" "}
            <code className="font-mono text-xs">$.version</code>, and{" "}
            <code className="font-mono text-xs">$.dist.integrity</code> without requiring any
            browser extension, wallet, or login.
          </li>
          <li>
            <strong className="text-[#141b16]">Cryptographic &amp; claim-binding checks:</strong>{" "}
            Before persisting a receipt, the backend calls{" "}
            <code className="font-mono text-xs">verifyAttestation</code> and verifies that the
            attested URL, package name, version, and timestamp match the submitted request.
          </li>
          <li>
            <strong className="text-[#141b16]">Immutable public receipt:</strong> The verified
            attestation snapshot is stored under an unguessable, high-entropy receipt ID. Anyone
            with the link can inspect the attestation and trigger a re-verification check.
          </li>
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-[#141b16]">Explicit limitations</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed text-[#525d55]">
          <li>
            Publication on npm is <strong className="text-[#141b16]">not</strong> proof of
            authorship, package ownership, or maintainer identity.
          </li>
          <li>
            A receipt does <strong className="text-[#141b16]">not</strong> audit source code,
            dependencies, security, or release quality.
          </li>
          <li>
            A receipt is a time-bound record of what npm listed at check time; packages may later be
            unpublished or deprecated.
          </li>
          <li>
            Public receipt URLs are accessible to anyone who has the link. No npm credentials,
            GitHub tokens, or user accounts are requested.
          </li>
        </ul>
      </section>
    </div>
  );
}
