import { createFileRoute } from "@tanstack/react-router";

import { FleetPlanner } from "@/components/market/fleet-planner";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/scenario-simulator")({
  validateSearch: filterSearch,
  head: () => pageHead("Fleet Planner"),
  component: FleetPlanner,
});
