import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/ai-analyst")({
  validateSearch: filterSearch,
  head: () => pageHead("AI Analyst"),
  component: () => (
    <PagePlaceholder
      title="AI Analyst"
      description="A conversational interface for analyzing market data."
    />
  ),
});
