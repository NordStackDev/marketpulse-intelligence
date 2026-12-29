import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/scenario-simulator")({
  validateSearch: filterSearch,
  head: () => pageHead("Scenario Simulator"),
  component: () => (
    <PagePlaceholder
      title="Scenario Simulator"
      description="Simulate pricing and demand changes."
    />
  ),
});
