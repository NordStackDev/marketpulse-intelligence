import { afterEach, expect, it } from "vitest";

import { areaOf, insights } from "@/lib/insights";
import { selectLanguage } from "@/lib/language";
import type { Airports } from "@/services/integrations";
import type { Overview } from "@/services/market";
import type { Travel } from "@/services/travel";

afterEach(() => selectLanguage("en"));
const now = new Date("2026-12-29T12:00:00Z");
const months = Array.from({ length: 12 }, (_, i) => {
  const period = new Date(Date.UTC(2025, 10 + i, 1)).toISOString().slice(0, 7);
  const month = Number(period.slice(5));
  const guests = month === 1 ? 390000 : month === 7 ? 868000 : 500000 + i;
  return { period, capital: guests, south: guests, capital_change: 6.3, south_change: -2 };
});
const travel = {
  TURIST2: { rows: months },
  holidays: [
    { date: "2027-01-06", name: "Single day" },
    { date: "2027-03-26", name: "Good Friday" },
  ],
} as unknown as Travel;
const airports = {
  departures: [{ period: "2026 Q3", CPH_change: 3.73, BLL_change: 8.6 }],
} as unknown as Airports;
const prices = {
  location: "Copenhagen Airport",
  category: "Compact",
  currency: "DKK",
  minimum: 1195,
  maximum: 1520,
  daily: [{ date: "2026-12-28" }, { date: "2026-12-29", matched_change: -1.2 }],
  rows: [
    { name: "Budget", price: 1195, status: "available", difference: -153.4 },
    { name: "Hertz", price: 1520, status: "available", difference: 171.6 },
  ],
} as unknown as Overview;
const byKind = (...args: Parameters<typeof insights>) =>
  Object.fromEntries(insights(...args).map((i) => [i.kind, i]));

it("summarizes the chosen airport", () => {
  const found = byKind("CPH", now, { airports, travel, prices });
  expect(found["price"]!.title).toBe("Budget is cheapest for Compact");
  expect(found["price"]!.text).toBe(
    "1,195 DKK, 153 below the average of the selected offers. Prices are down 1.2% since 28 Dec.",
  );
  expect(found["season"]!.title).toBe("January was a quiet month last time");
  expect(found["season"]!.text).toContain("The busiest month was Jul 2026 with 868K");
  expect(found["break"]!.text).toContain("3 days off");
  expect(found["travel"]!.title).toBe("More people are travelling around Copenhagen");
  expect(found["travel"]!.text).toContain("up 3.7% in Q3 2026");
});

it("reports disagreement and never shows another airport's prices", () => {
  const found = byKind("BLL", now, { airports, travel, prices });
  expect(found["travel"]!.title).toBe("Travel around Billund is mixed");
  expect(found["price"]).toBeUndefined();
});

it("stays silent without data or a competitor to compare", () => {
  expect(insights("CPH", now, {})).toEqual([]);
  const alone = { ...prices, rows: prices.rows.slice(0, 1), maximum: 1195 };
  expect(insights("CPH", now, { prices: alone })).toEqual([]);
  expect(areaOf("Aarhus")).toBeUndefined();
});

it("writes whole sentences in Danish", () => {
  selectLanguage("da");
  const found = byKind("CPH", now, { airports, travel, prices });
  expect(found["price"]!.text).toMatch(
    /^1\.195 DKK, 153 under gennemsnittet af de valgte tilbud\. Priserne er 1,2% lavere siden/,
  );
  expect(found["season"]!.title).toBe("Januar var en stille måned sidste gang");
  expect(Object.values(found).some((i) => i.text.includes(".."))).toBe(false);
  expect(found["travel"]!.text).toContain("3,7% højere i 3. kvt. 2026");
});
