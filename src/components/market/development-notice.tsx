import { useTranslation } from "@/lib/language";
import { Construction } from "lucide-react";

export function DevelopmentNotice() {
  const tr = useTranslation();

  return (
    <aside aria-label={tr("Development notice")} className="notice">
      <Construction size={17} aria-hidden="true" />
      <p>
        <strong className="font-semibold">{tr("MarketPulse AI is under development.")}</strong>{" "}
        {tr("Some features are unavailable.")}
      </p>
    </aside>
  );
}
