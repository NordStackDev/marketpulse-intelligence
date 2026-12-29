import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/components/market/settings";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/settings")({
  validateSearch: filterSearch,
  head: () => pageHead("Settings"),
  component: SettingsPage,
});
