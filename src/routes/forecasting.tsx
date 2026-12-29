import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/forecasting")({
  validateSearch: filterSearch,
  head: () => pageHead("Forecasting"),
  component: () => (
    <PagePlaceholder
      title="Forecasting"
      description="Price and demand forecasts with uncertainty intervals."
    />
  ),
});
