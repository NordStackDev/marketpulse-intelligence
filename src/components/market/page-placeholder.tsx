import { useTranslation } from "@/lib/language";
import { Hammer } from "lucide-react";

import { PageHeading } from "@/components/market/shell";

export function PagePlaceholder({ title, description }: { title: string; description: string }) {
  const tr = useTranslation();

  return (
    <>
      <PageHeading title={tr(title)} description={tr(description)} />
      <section className="panel empty-state">
        <span className="insight-icon">
          <Hammer size={16} />
        </span>
        <h2>{tr("Coming soon")}</h2>
        <p>{tr("This page has not been built yet.")}</p>
      </section>
    </>
  );
}
