import { z } from "zod";
import { type Filters } from "@/lib/market-data";

import { api } from "./auth";
const price = z.number().nullable();
export const overview = z.object({
  locations: z.array(z.string()),
  categories: z.array(z.string()),
  brands: z.array(z.string()),
  products: z.array(z.object({ id: z.string(), label: z.string() })),
  location: z.string(),
  category: z.string(),
  product: z.string(),
  currency: z.string(),
  as_of: z.string(),
  mean: price,
  median: price,
  deviation: price,
  volatility: price,
  daily: z
    .array(
      z.object({
        date: z.string(),
        minimum: price,
        median: price,
        maximum: price,
        available: z.number(),
        observed: z.number(),
        incomplete: z.number(),
        matched: z.number(),
        matched_change: price,
      }),
    )
    .optional(),
  minimum: price,
  maximum: price,
  availability: price,
  series: z.array(z.object({ date: z.string(), price })),
  rows: z.array(z.object({ name: z.string(), price, difference: price, status: z.string() })),
});
export type Overview = z.infer<typeof overview>;
export async function fetchOverview(
  filters: Filters,
  signal: AbortSignal,
  organization: string,
): Promise<Overview> {
  const params = marketParams(filters);
  return overview.parse(await api("dashboard/overview?" + params, signal, organization));
}

const runs = z.array(
  z.object({
    id: z.string(),
    source: z.string(),
    status: z.string(),
    started_at: z.string(),
    inserted: z.number().nullable(),
    duplicates: z.number().nullish(),
    issue: z.string().nullish(),
  }),
);
export async function fetchRuns(organization: string, signal: AbortSignal) {
  return runs.parse(await api("data-sources/runs", signal, organization));
}

export function marketParams(filters: Filters) {
  const params = new URLSearchParams();
  for (const key of ["location", "category", "competitor", "range", "product"] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  return params;
}

const feedSchema = z.object({ name: z.string(), hour_utc: z.number(), enabled: z.boolean() });
export type Feed = z.infer<typeof feedSchema>;
export async function fetchFeeds(organization: string, signal: AbortSignal) {
  return z.array(feedSchema).parse(await api("data-sources/feeds", signal, organization));
}
export async function saveSchedule(organization: string, feed: Feed) {
  return feedSchema.parse(
    await api(
      "data-sources/feeds/" + encodeURIComponent(feed.name),
      new AbortController().signal,
      organization,
      { hour_utc: feed.hour_utc, enabled: feed.enabled },
    ),
  );
}
