import { z } from "zod";

import type { Airports } from "@/services/integrations";
import type { Travel } from "@/services/travel";
import { areas, type Area } from "./insights";

/** The registered categories of the workspace. */
export const classes = ["Economy", "Compact", "SUV"] as const;
export type CarClass = (typeof classes)[number];

const count = z.number().int().min(0).max(100_000).nullable();
const row = z.object({ cars: count, rented: count });
export const planInputs = z.object({
  classes: z.object({ Economy: row, Compact: row, SUV: row }),
  /** Share of the fleet the company wants rented out in the chosen month. */
  target: z.number().min(50).max(100),
  /** Expected market growth in percent. Null follows the official figures. */
  growth: z.number().min(-50).max(100).nullable(),
});
export type PlanInputs = z.infer<typeof planInputs>;
export const emptyPlan: PlanInputs = {
  classes: {
    Economy: { cars: null, rented: null },
    Compact: { cars: null, rented: null },
    SUV: { cars: null, rented: null },
  },
  target: 85,
  growth: null,
};

export function parsePlan(stored: string): PlanInputs {
  try {
    return planInputs.parse(JSON.parse(stored));
  } catch {
    return emptyPlan;
  }
}

/** The next twelve months with last year's overnight guests, for example 2027-07 from 2026-07. */
export function season(area: Area, now: Date, travel?: Travel) {
  const rows = travel?.TURIST2.rows ?? [];
  return Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1 + i, 1));
    const month = date.toISOString().slice(0, 7);
    const source = rows.find((r) => r.period.slice(5) === month.slice(5));
    return source
      ? [
          {
            month,
            guests: source[areas[area].key],
            change: source[`${areas[area].key}_change`],
          },
        ]
      : [];
  }).flat();
}
export type SeasonMonth = ReturnType<typeof season>[number];

/** Two official year-on-year changes bracket the growth. They describe travellers, not rentals. */
export function marketGrowth(area: Area, month: SeasonMonth | undefined, airports?: Airports) {
  const signals = [airports?.departures.at(-1)?.[`${area}_change`], month?.change].filter(
    (change): change is number => change != null,
  );
  if (!signals.length) return null;
  return {
    low: Math.min(...signals),
    // One decimal, so the plan uses exactly the number shown in the form.
    expected:
      Math.round((signals.reduce((sum, change) => sum + change, 0) / signals.length) * 10) / 10,
    high: Math.max(...signals),
  };
}
export type Growth = NonNullable<ReturnType<typeof marketGrowth>>;

/** Cars needed so that the expected rentals fill the target share of the fleet. */
export function carsNeeded(rented: number, growth: number, target: number) {
  // The small allowance stops floating point noise from adding a car.
  return Math.max(0, Math.ceil((rented * (1 + growth / 100)) / (target / 100) - 1e-9));
}

export function fleetPlan(inputs: PlanInputs, growth: Growth) {
  const rows = classes.flatMap((name) => {
    const { cars, rented } = inputs.classes[name];
    if (rented === null) return [];
    const need = (value: number) => carsNeeded(rented, value, inputs.target);
    return [
      {
        name,
        cars,
        rented,
        low: need(growth.low),
        expected: need(growth.expected),
        high: need(growth.high),
      },
    ];
  });
  const sum = (pick: (r: (typeof rows)[number]) => number) =>
    rows.reduce((total, r) => total + pick(r), 0);
  return {
    rows,
    total: {
      // Without every fleet size the total change would compare different classes.
      cars: rows.every((r) => r.cars !== null) ? sum((r) => r.cars ?? 0) : null,
      rented: sum((r) => r.rented),
      low: sum((r) => r.low),
      expected: sum((r) => r.expected),
      high: sum((r) => r.high),
    },
  };
}

/** Total cars per month if rentals rise and fall with overnight guests, rounded up per class. */
export function yearCurve(
  months: SeasonMonth[],
  chosen: string,
  inputs: PlanInputs,
  growth: number,
) {
  const base = months.find((m) => m.month === chosen);
  if (!base?.guests) return [];
  return months.map((m) => ({
    month: m.month,
    cars: classes.reduce(
      (total, name) =>
        total +
        carsNeeded(
          ((inputs.classes[name].rented ?? 0) * m.guests) / base.guests,
          growth,
          inputs.target,
        ),
      0,
    ),
  }));
}
