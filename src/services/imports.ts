import { z } from "zod";
import { api } from "./auth";

export const options = z.object({
  columns: z.array(z.string()),
  locations: z.array(z.string()),
  categories: z.array(z.string()),
  competitors: z.array(z.string()),
  currency: z.string(),
  rental_days: z.number(),
  pickup_horizon: z.number(),
  max_rows: z.number(),
  max_bytes: z.number(),
});
const preview = z.object({
  rows: z.number(),
  new: z.number(),
  duplicates: z.number(),
  invalid: z.number(),
  issues: z.array(z.object({ line: z.number(), message: z.string() })),
  sample: z.array(
    z.object({
      competitor: z.string(),
      location: z.string(),
      return_location: z.string(),
      category: z.string(),
      observed_at: z.string(),
      pickup: z.string(),
      dropoff: z.string(),
      currency: z.string(),
      total: z.string().nullable(),
      status: z.string(),
    }),
  ),
});
const result = z.object({ inserted: z.number(), duplicates: z.number() });
export type Preview = z.infer<typeof preview>;
export type Options = z.infer<typeof options>;
const path = "data-sources/csv";
export async function fetchOptions(org: string, signal: AbortSignal) {
  return options.parse(await api(path, signal, org));
}
export async function previewCsv(org: string, file: File, signal: AbortSignal) {
  return preview.parse(await api(path + "/preview", signal, org, file));
}
export async function commitCsv(org: string, file: File, expected: number) {
  return result.parse(
    await api(path + "/commit?expected=" + expected, new AbortController().signal, org, file),
  );
}
