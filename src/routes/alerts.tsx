import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/alerts")({
  validateSearch: filterSearch,
  head: () => pageHead("Alerts"),
  component: () => (
    <PagePlaceholder
      title="Alerts"
      description="Market anomalies, competitor price changes and emerging trends."
    />
  ),
});
