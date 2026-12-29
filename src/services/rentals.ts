import { z } from "zod";
import { api } from "./auth";

const counts = z.object({
  as_of: z.string(),
  service_day: z.string(),
  category: z.string(),
  pickups: z.number(),
  peak_in_use: z.number(),
  fleet: z.number(),
});
const preview = z.object({
  new: z.number(),
  duplicates: z.number(),
  sample: z.array(counts.extend({ location: z.string() })),
});
const rental = z.object({
  category: z.string(),
  actual_days: z.number(),
  actual: z.number().nullable(),
  booked: z.number().nullable(),
  covered: z.number(),
  shortage_days: z.number(),
  outlook: z
    .object({
      pickups: z.number(),
      mae: z.number(),
      last_week_mae: z.number(),
      days: z.number(),
      daily: z.array(z.number()),
    })
    .nullable(),
  upcoming: z.array(
    z.object({ date: z.string(), balance: z.number().nullable(), snapshot: counts.nullable() }),
  ),
});
export type Rental = z.infer<typeof rental>;
const report = z.object({
  today: z.string(),
  location: z.string(),
  locations: z.array(z.string()),
  classes: z.array(rental),
});
export async function fetchRentals(org: string, station: string, signal: AbortSignal) {
  return report.parse(await api("rentals?station=" + encodeURIComponent(station), signal, org));
}
export async function importDays(org: string, file: File, commit: boolean) {
  return preview.parse(
    await api("rentals/import?commit=" + commit, new AbortController().signal, org, file),
  );
}
