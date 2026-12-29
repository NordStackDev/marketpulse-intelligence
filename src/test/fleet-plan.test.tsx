import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { FleetPlanner } from "@/components/market/fleet-planner";
import {
  carsNeeded,
  emptyPlan,
  fleetPlan,
  marketGrowth,
  parsePlan,
  season,
  yearCurve,
} from "@/lib/fleet-plan";
import type { Airports } from "@/services/integrations";
import type { Travel } from "@/services/travel";

const months = Array.from({ length: 12 }, (_, i) => {
  const period = new Date(Date.UTC(2025, 10 + i, 1)).toISOString().slice(0, 7);
  const guests = period.endsWith("-07") ? 800 : period.endsWith("-01") ? 200 : 400;
  return { period, capital: guests, south: guests, capital_change: 10, south_change: null };
});
const travel = { TURIST2: { status: "ready", rows: months } } as unknown as Travel;
const airports = { departures: [{ CPH_change: 6, BLL_change: null }] } as unknown as Airports;
const now = new Date("2026-12-29T12:00:00Z");

vi.mock("@/services/auth", () => ({ api: vi.fn(), auth: null, signOut: null }));
vi.mock("@/components/market/context", () => ({
  useAccount: () => ({ id: "org" }),
  useMarket: () => ({ filters: {}, update: vi.fn() }),
}));
vi.mock("@/components/market/travel", () => ({
  useTravel: () => ({ data: travel, isPending: false }),
}));
vi.mock("@/components/market/integrations", () => ({
  useAirports: () => ({ data: airports, isPending: false }),
}));
beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("adds growth and spare capacity without rounding noise", () => {
  expect(carsNeeded(17, 8, 85)).toBe(22);
  expect(carsNeeded(17, 0, 85)).toBe(20);
  expect(carsNeeded(0, 8, 85)).toBe(0);
});

it("brackets growth with the official figures and admits when there are none", () => {
  const july = season("CPH", now, travel).find((m) => m.month === "2027-07");
  expect(marketGrowth("CPH", july, airports)).toEqual({ low: 6, expected: 8, high: 10 });
  expect(marketGrowth("BLL", season("BLL", now, travel)[0], airports)).toBeNull();
});

it("leaves unknown classes out and never totals an incomplete fleet", () => {
  const inputs = {
    ...emptyPlan,
    classes: {
      ...emptyPlan.classes,
      Compact: { cars: 20, rented: 17 },
      SUV: { cars: null, rented: 10 },
    },
  };
  const plan = fleetPlan(inputs, { low: 0, expected: 8, high: 10 });
  expect(plan.rows.map((r) => [r.name, r.low, r.expected, r.high])).toEqual([
    ["Compact", 20, 22, 22],
    ["SUV", 12, 13, 13],
  ]);
  expect(plan.total).toMatchObject({ cars: null, expected: 35 });
});

it("follows overnight guests through the year", () => {
  const inputs = {
    ...emptyPlan,
    target: 100,
    classes: { ...emptyPlan.classes, SUV: { cars: null, rented: 80 } },
  };
  const curve = yearCurve(season("CPH", now, travel), "2027-07", inputs, 0);
  expect(curve).toHaveLength(12);
  expect(curve.find((m) => m.month === "2027-07")?.cars).toBe(80);
  expect(curve.find((m) => m.month === "2027-01")?.cars).toBe(20);
});

it("ignores damaged saved plans", () => {
  expect(parsePlan("{broken")).toEqual(emptyPlan);
  expect(parsePlan('{"target":900}')).toEqual(emptyPlan);
});

it("plans from the form, warns about a sold-out class and restores the inputs", () => {
  render(<FleetPlanner />);
  expect(screen.getByText(/Fill in how many cars/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Compact · Cars today"), { target: { value: "17" } });
  fireEvent.change(screen.getByLabelText(/Compact · Rented/), { target: { value: "17" } });
  expect(screen.getAllByText("Get 5 cars more").length).toBeGreaterThan(0);
  expect(screen.getByText(/everything was rented out/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Market growth"), { target: { value: "0" } });
  expect(screen.getAllByText("Get 3 cars more").length).toBeGreaterThan(0);
  const growth = screen.getByLabelText("Market growth");
  fireEvent.change(growth, { target: { value: "" } });
  expect(growth).toBeInTheDocument();
  expect(screen.getAllByText("Get 5 cars more").length).toBeGreaterThan(0);
  fireEvent.change(growth, { target: { value: "0" } });
  fireEvent.click(screen.getByText("Use official figures"));
  expect(screen.getByLabelText("Market growth")).toHaveValue(8);
  cleanup();
  render(<FleetPlanner />);
  expect(screen.getByLabelText("Compact · Cars today")).toHaveValue(17);
});
