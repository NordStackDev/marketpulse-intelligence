import { createFileRoute } from "@tanstack/react-router";
import { Forecasting } from "@/components/market/forecasting";
import { filterSearch, pageHead } from "@/lib/market-data";

export const Route = createFileRoute("/forecasting")({
  validateSearch: filterSearch,
  head: () => pageHead("Forecasting"),
  component: Forecasting,
});
