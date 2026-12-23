import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function ReceiptNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
      <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#e2dfd7] bg-white text-[#525d55]">
        <FileQuestion className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-5 font-serif text-3xl font-medium text-[#141b16]">Receipt not found</h1>
      <p className="mt-3 text-sm leading-relaxed text-[#525d55]">
        This receipt ID does not exist or may have been mistyped. ReleaseReceipt only issues
        receipts after a genuine Primus zkTLS attestation passes verification.
      </p>
      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-lg bg-[#16422b] px-5 py-2.5 text-sm font-semibold text-[#faf8f4] hover:bg-[#0f311f] transition-colors"
        >
          Create a release receipt
        </Link>
      </div>
    </div>
  );
}
