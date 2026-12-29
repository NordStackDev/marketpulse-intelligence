import { z } from "zod";
import { api } from "./auth";

const status = z.object({
  synced_at: z.string().nullable(),
  status: z.enum(["loading", "ready", "stale", "unavailable"]),
});
const monthly = status.extend({
  rows: z.array(
    z.object({
      period: z.string(),
      capital: z.number(),
      south: z.number(),
      capital_change: z.number().nullable(),
      south_change: z.number().nullable(),
    }),
  ),
});
const weather = status.extend({
  rows: z.array(z.object({ time: z.string(), temperature: z.number() })),
});
const fleet = status.extend({
  rows: z.array(
    z.object({
      year: z.number(),
      total: z.number(),
      small: z.number(),
      medium: z.number(),
      large: z.number(),
      heavy: z.number(),
    }),
  ),
});
const report = z.object({
  TURIST2: monthly,
  HOTEL2: monthly,
  CPH: weather,
  BLL: weather,
  /** Missing on API versions before the fleet planner. */
  BIL11: fleet.optional(),
  holidays: z.array(z.object({ date: z.string(), name: z.string() })),
});
export type Travel = z.infer<typeof report>;
export async function fetchTravel(id: string, signal: AbortSignal) {
  return report.parse(await api("integrations/travel", signal, id));
}
