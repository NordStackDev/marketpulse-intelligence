import { createFileRoute } from "@tanstack/react-router";

import { PagePlaceholder } from "@/components/market/page-placeholder";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/settings")({
  validateSearch: filterSearch,
  head: () => pageHead("Settings"),
  component: () => (
    <PagePlaceholder title="Settings" description="Organization and user preferences." />
  ),
});
