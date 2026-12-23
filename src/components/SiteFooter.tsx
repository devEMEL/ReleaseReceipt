import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#e2dfd7] bg-[#f2efe8]/60 mt-16">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-xs text-[#525d55] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-medium text-[#141b16]">ReleaseReceipt — Verifiable receipts for software releases</p>
          <p className="mt-1">
            Powered by Primus zkTLS. Receipts prove npm registry listing at check time — not authorship, ownership, or code quality.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <Link href="/about" className="underline underline-offset-4 hover:text-[#141b16]">
            About &amp; limitations
          </Link>
          <Link href="/api/health" className="underline underline-offset-4 hover:text-[#141b16]">
            Service status
          </Link>
        </div>
      </div>
    </footer>
  );
}
