import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/market-intelligence")({
  validateSearch: filterSearch,
  head: () => pageHead("Market Intelligence"),
  component: () => (
    <PagePlaceholder
      title="Market Intelligence"
      description="Historical market data, pricing trends and market volatility."
    />
  ),
});
