import { createFileRoute } from "@tanstack/react-router";

import { Monitor } from "@/components/market/monitor";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/")({
  validateSearch: filterSearch,
  head: () => pageHead("Overview"),
  component: () => <Monitor title="Overview" />,
});
