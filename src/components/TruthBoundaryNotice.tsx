import { AlertTriangle } from "lucide-react";

export function TruthBoundaryNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      className={`rounded-lg border border-[#e6d39a] bg-[#fef9e7] text-[#5c4610] ${
        compact ? "p-3.5 text-xs" : "p-4 text-sm"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6814]" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[#45340a]">What this receipt proves (and does not prove)</p>
          <p className="mt-1 leading-relaxed">
            A receipt proves that the npm registry listed this exact package version at the time checked.
            It does <strong>not</strong> prove who wrote the code, who owns the package, whether the code is safe,
            or whether the release is high quality.
          </p>
        </div>
      </div>
    </div>
  );
}
