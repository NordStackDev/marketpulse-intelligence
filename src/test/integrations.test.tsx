import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { IntegrationCenter } from "@/components/market/integrations";
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/components/market/context", () => ({
  useAccount: () => ({ id: "org", role: "admin" }),
}));
vi.mock("@/services/travel", () => ({
  fetchTravel: async () =>
    Object.fromEntries(
      ["CPH", "BLL", "HOTEL2", "TURIST2"].map((k) => [
        k,
        { status: "ready", synced_at: null, rows: [] },
      ]),
    ),
}));
vi.mock("@/services/integrations", () => ({
  providers: async () => ({ hq: true, avis: false }),
  fetchAirports: async () => ({ stale: true, synced_at: "2025-01-01T10:00:00Z" }),
}));
it("distinguishes configured access from verified access and stale statistics", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntegrationCenter />
    </QueryClientProvider>,
  );
  await screen.findByText("Configured");
  expect(await screen.findByText("Regional guests")).toBeInTheDocument();
  expect(screen.getByText("Not configured")).toBeInTheDocument();
  expect(screen.getByText("Stale")).toBeInTheDocument();
  expect(screen.queryByText("Verified")).toBeNull();
  expect(screen.getAllByText("Test connection")).toHaveLength(1);
});
