import { createFileRoute } from "@tanstack/react-router";

import { Monitor } from "@/components/market/monitor";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/competitors")({
  validateSearch: filterSearch,
  head: () => pageHead("Competitors"),
  component: () => <Monitor title="Competitors" />,
});
