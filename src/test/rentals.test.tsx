import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RentalImport } from "@/components/market/rental-import";
import { importDays } from "@/services/rentals";

vi.mock("@/services/rentals", () => ({ importDays: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ Link: () => <span>Outlook</span> }));
it("requires a preview before committing rental data", async () => {
  vi.mocked(importDays).mockResolvedValue({ new: 1, duplicates: 0, sample: [] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RentalImport />
    </QueryClientProvider>,
  );
  const file = new File([""], "days.csv");
  fireEvent.change(screen.getByLabelText("Rental days CSV"), { target: { files: [file] } });
  const button = await screen.findByText("Import rental days");
  expect(importDays).toHaveBeenCalledTimes(1);
  expect(importDays).toHaveBeenCalledWith("", file, false);
  fireEvent.click(button);
  await screen.findByText("Outlook");
  expect(importDays).toHaveBeenLastCalledWith("", file, true);
});
