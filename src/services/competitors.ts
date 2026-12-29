import { z } from "zod";
import type { Filters } from "@/lib/market-data";
import { api } from "./auth";
import { options } from "./imports";
import { marketParams, overview } from "./market";

const value = z.number().nullable();
const terms = z.object({
  location: z.string(),
  return_location: z.string(),
  category: z.string(),
  pickup: z.string(),
  dropoff: z.string(),
  currency: z.string(),
  taxes_included: z.boolean(),
  fees_included: z.boolean(),
  insurance: z.string(),
  mileage: z.string(),
  cancellation: z.string(),
});
const profile = z.object({
  name: z.string(),
  minimum: value,
  maximum: value,
  mean: value,
  change_pct: value,
  days: z.array(
    z.object({
      day: z.string(),
      observed_at: z.string(),
      price: value,
      status: z.string(),
      peer_mean: value,
      peers: z.number(),
      gap: value,
    }),
  ),
});
const report = z.object({
  selection: overview,
  terms: terms.nullable(),
  profiles: z.array(profile),
});
const history = z.object({
  items: z.array(
    z.object({
      competitor: z.string(),
      observed_at: z.string(),
      total: z.string().nullable(),
      status: z.string(),
    }),
  ),
});
const saved = z.object({
  product: z.string(),
  location: z.string(),
  category: z.string(),
  competitor: z.string(),
});
export type Terms = z.infer<typeof terms>;
export type Profile = z.infer<typeof profile>;
export type Offer = Terms & {
  competitor: string;
  observed_at: string;
  total: string | null;
  status: string;
};
export async function fetchCompetitors(org: string, filters: Filters, signal: AbortSignal) {
  return report.parse(await api("competitors?" + marketParams(filters), signal, org));
}
export async function fetchHistory(org: string, filters: Filters, signal: AbortSignal) {
  return history.parse(await api("prices/history?" + marketParams(filters), signal, org));
}
export async function fetchOfferOptions(org: string, signal: AbortSignal) {
  return options.parse(await api("prices/options", signal, org));
}
export async function saveOffer(org: string, offer: Offer) {
  return saved.parse(await api("prices", new AbortController().signal, org, offer));
}
