import { createFileRoute } from "@tanstack/react-router";

import { Competitors } from "@/components/market/competitors";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/competitors")({
  validateSearch: filterSearch,
  head: () => pageHead("Competitors"),
  component: Competitors,
});
