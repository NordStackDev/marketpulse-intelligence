import { z } from "zod";
import { api } from "./auth";

const series = z
  .array(
    z.object({
      period: z.string(),
      CPH: z.number(),
      BLL: z.number(),
      CPH_change: z.number().nullable(),
      BLL_change: z.number().nullable(),
    }),
  )
  .min(1);
export const airportData = z.object({
  synced_at: z.string(),
  stale: z.boolean(),
  arrivals: series,
  departures: series,
});
export type Airports = z.infer<typeof airportData>;
export async function fetchAirports(org: string, signal: AbortSignal) {
  return airportData.parse(await api("integrations/airports", signal, org));
}
export async function providers(org: string, signal: AbortSignal) {
  return z
    .object({ hq: z.boolean(), avis: z.boolean() })
    .parse(await api("integrations", signal, org));
}
export async function check(org: string, name: "hq" | "avis") {
  return z
    .object({ message: z.string() })
    .parse(await api("integrations/" + name + "/check", new AbortController().signal, org, {}));
}
