import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-[#e2dfd7] bg-[#faf8f4]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[#141b16] hover:opacity-85 transition-opacity"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#16422b] text-xs font-mono font-semibold text-[#b7f34d]"
          >
            RR
          </span>
          <span className="font-semibold tracking-tight text-base">ReleaseReceipt</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-5 text-sm">
          <Link
            href="/"
            className="text-[#525d55] hover:text-[#141b16] font-medium transition-colors"
          >
            Create receipt
          </Link>
          <Link
            href="/about"
            className="text-[#525d55] hover:text-[#141b16] font-medium transition-colors"
          >
            Methodology
          </Link>
        </nav>
      </div>
    </header>
  );
}
