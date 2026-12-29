import { createFileRoute } from "@tanstack/react-router";

import { Monitor } from "@/components/market/monitor";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/market-intelligence")({
  validateSearch: filterSearch,
  head: () => pageHead("Market Intelligence"),
  component: () => <Monitor intelligence />,
});
