import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Metrics } from "@/components/market/monitor";
import { SortHeader, useSort } from "@/components/market/table";
import { describeProducts } from "@/lib/format";
import type { Overview } from "@/services/market";

const market = vi.hoisted(() => ({ filters: {} as { sort?: string }, update: vi.fn() }));
vi.mock("@/components/market/context", () => ({
  useMarket: () => market,
  useAccount: () => ({ id: "org" }),
}));
vi.mock("@/services/auth", () => ({ api: vi.fn(), auth: null, signOut: null }));
beforeEach(() => {
  market.filters = {};
  market.update.mockReset();
});
afterEach(cleanup);

const label = (from: string, to: string, insurance = "Basic CDW") =>
  `${from} 09:00 to ${to} 09:00 UTC · Return Billund Airport · DKK · Taxes included, fees included · ${insurance} · Unlimited · Free cancellation`;

it("shortens rental products and keeps every term", () => {
  const [product] = describeProducts([{ id: "1", label: label("2027-01-08", "2027-01-11") }]);
  expect(product!.name).toMatch(/^8\s?–\s?11 Jan 2027 · 3 days$/);
  expect(product!.terms).toEqual([
    "Pickup and return 09:00 UTC",
    "Return Billund Airport",
    "DKK",
    "Taxes included, fees included",
    "Basic CDW",
    "Unlimited",
    "Free cancellation",
  ]);
});

it("names the differing term when products share dates", () => {
  const names = describeProducts([
    { id: "1", label: label("2027-01-08", "2027-01-11") },
    { id: "2", label: label("2027-01-08", "2027-01-11", "Zero excess") },
  ]).map((p) => p.name);
  expect(names[0]).toMatch(/3 days · Basic CDW$/);
  expect(names[1]).toMatch(/3 days · Zero excess$/);
});

it("shows an unknown label unchanged", () => {
  expect(describeProducts([{ id: "1", label: "Custom" }])[0]).toMatchObject({
    name: "Custom",
    terms: [],
  });
});

it("names the cheapest supplier and the change for shared suppliers", () => {
  const data = {
    currency: "DKK",
    mean: 1200,
    minimum: 1100,
    maximum: 1300,
    availability: 66.67,
    daily: [{ matched_change: 1.5 }],
    rows: [
      { name: "Avis", price: 1300, status: "available", difference: 100 },
      { name: "Budget", price: 1100, status: "available", difference: -100 },
      { name: "Sixt", price: null, status: "unavailable", difference: null },
    ],
  } as unknown as Overview;
  render(<Metrics data={data} />);
  expect(screen.getByText("Budget")).toBeInTheDocument();
  expect(screen.getByText("+1.5%")).toBeInTheDocument();
  expect(screen.getByText("2 of 3 with a car available")).toBeInTheDocument();
});

function Prices() {
  const { sorted, sort } = useSort(
    [
      { name: "Sixt", price: null },
      { name: "Avis", price: 1300 },
      { name: "Budget", price: 950 },
    ],
    { name: (r) => r.name, price: (r) => r.price },
    "price",
  );
  return (
    <table>
      <thead>
        <tr>
          <SortHeader column="price" label="Price" sort={sort} />
        </tr>
      </thead>
      <tbody>
        {sorted.map((r) => (
          <tr key={r.name}>
            <td>{r.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const order = () => screen.getAllByRole("cell").map((cell) => cell.textContent);

it("sorts cheapest first, reverses on request and keeps missing prices last", () => {
  render(<Prices />);
  expect(order()).toEqual(["Budget", "Avis", "Sixt"]);
  fireEvent.click(screen.getByRole("button", { name: "Price" }));
  expect(market.update).toHaveBeenCalledWith({ sort: "-price" }, { keepPosition: true });
  cleanup();
  market.filters = { sort: "-price" };
  render(<Prices />);
  expect(order()).toEqual(["Avis", "Budget", "Sixt"]);
  cleanup();
  market.filters = { sort: "unknown" };
  render(<Prices />);
  expect(order()).toEqual(["Budget", "Avis", "Sixt"]);
});
