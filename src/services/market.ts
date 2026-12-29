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
