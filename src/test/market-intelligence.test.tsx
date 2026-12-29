import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { PriceSpread } from "@/components/market/price-spread";
import { TrendCard } from "@/components/market/trend";
import { formatCompact, formatPeriod, yearBefore } from "@/lib/format";
import { daysOff } from "@/lib/holidays";
import type { Overview } from "@/services/market";

vi.mock("@/services/auth", () => ({ api: vi.fn(), auth: null, signOut: null }));
afterEach(cleanup);

it("names reporting periods and the period one year earlier", () => {
  expect(["2025", "2026 Q3", "2026-10"].map((p) => formatPeriod(p))).toEqual([
    "2025",
    "Q3 2026",
    "Oct 2026",
  ]);
  expect(["2025", "2026 Q3", "2026-10"].map(yearBefore)).toEqual(["2024", "2025 Q3", "2025-10"]);
  expect([4948000, 518000].map(formatCompact)).toEqual(["4.95M", "518K"]);
});

it("joins holidays with the weekends they touch", () => {
  const breaks = daysOff(
    [
      { date: "2027-01-01", name: "New Year's Day" },
      { date: "2027-03-25", name: "Maundy Thursday" },
      { date: "2027-03-26", name: "Good Friday" },
      { date: "2027-03-28", name: "Easter Sunday" },
      { date: "2027-03-29", name: "Easter Monday" },
      { date: "2027-05-06", name: "Ascension Day" },
    ],
    new Date("2026-12-29T14:00:00Z"),
  );
  expect(breaks.map((b) => [b.name, b.days, b.until])).toEqual([
    ["New Year's Day", 3, 3],
    ["Maundy Thursday to Easter Monday", 5, 86],
    ["Ascension Day", 1, 128],
  ]);
});

it("compares the latest period with the year before and names the busiest", () => {
  render(
    <TrendCard
      title="Billund"
      unit="passengers"
      span="quarter"
      color="blue"
      points={[
        { period: "2025 Q3", value: 660000, change: null },
        { period: "2026 Q3", value: 518000, change: -21.5 },
      ]}
    />,
  );
  expect(screen.getByText("518K")).toBeInTheDocument();
  expect(screen.getByText("-21.5%")).toHaveClass("red");
  expect(screen.getByRole("img")).toHaveAccessibleName(/Busiest: Q3 2025/);
});

it("explains price spread and leaves missing prices blank", () => {
  const data = {
    currency: "DKK",
    median: 1200,
    minimum: 1100,
    maximum: 1500,
    deviation: 99.6,
    volatility: 8.25,
    daily: [
      { date: "2026-12-26", matched: 0, matched_change: null },
      { date: "2026-12-29", matched: 4, matched_change: 1.24 },
    ],
  } as unknown as Overview;
  const { rerender } = render(<PriceSpread data={{ ...data }} />);
  expect(screen.getByText("From 1,100 to 1,500")).toBeInTheDocument();
  expect(screen.getByText("Change since 26 Dec")).toBeInTheDocument();
  expect(screen.getAllByText("+1.2%")).toHaveLength(2);
  rerender(
    <PriceSpread
      data={{
        ...data,
        median: null,
        minimum: null,
        maximum: null,
        deviation: null,
        volatility: null,
        daily: [],
      }}
    />,
  );
  expect(screen.getAllByText("—")).toHaveLength(4);
});
