import { Construction } from "lucide-react";

export function DevelopmentNotice() {
  return (
    <aside
      aria-label="Development notice"
      className="flex items-center gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950"
    >
      <Construction size={17} aria-hidden="true" className="shrink-0 text-amber-700" />
      <p>
        <strong className="font-semibold">MarketPulse AI is under development.</strong> Some
        features are unavailable.
      </p>
    </aside>
  );
}
