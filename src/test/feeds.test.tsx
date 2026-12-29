import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Feeds } from "@/components/market/feeds";
import { api } from "@/services/auth";

vi.mock("@/services/auth", () => ({ api: vi.fn() }));
const account = { id: "org", role: "admin" };
vi.mock("@/components/market/context", () => ({ useAccount: () => account }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function show(role: string) {
  account.role = role;
  vi.mocked(api).mockResolvedValue([{ name: "feed-dk", hour_utc: 6, enabled: false }]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Feeds />
    </QueryClientProvider>,
  );
}
it("saves a registered schedule without exposing credentials", async () => {
  show("admin");
  fireEvent.click(await screen.findByLabelText("Enabled"));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "9" } });
  vi.mocked(api).mockResolvedValueOnce({ name: "feed-dk", hour_utc: 9, enabled: true });
  fireEvent.click(screen.getByText("Save schedule"));
  await screen.findByText("Saved");
  expect(api).toHaveBeenCalledWith("data-sources/feeds/feed-dk", expect.any(AbortSignal), "org", {
    enabled: true,
    hour_utc: 9,
  });
});
it("shows viewers the schedule without controls", async () => {
  show("viewer");
  await screen.findByText("Paused");
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
});
