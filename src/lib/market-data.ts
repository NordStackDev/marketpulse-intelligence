export type Filters = {
  tourism?: string;
  station?: string;
  competitor?: string;
  product?: string;
  location?: string;
  category?: string;
  range?: string;
  q?: string;
  sort?: string;
  horizon?: string;
  metric?: string;
  tab?: string;
};
export const filterSearch = (raw: Record<string, unknown>): Filters => {
  const out: Filters = {};
  for (const key of [
    "station",
    "competitor",
    "product",
    "location",
    "category",
    "range",
    "q",
    "sort",
    "horizon",
    "metric",
    "tab",
  ] as const)
    if (typeof raw[key] === "string" && raw[key]) out[key] = raw[key];
  if (["7", "14", "30", "90"].includes(String(raw["range"]))) out.range = String(raw["range"]);
  else delete out.range;
  if (typeof raw["product"] === "number" && Number.isSafeInteger(raw["product"]))
    out.product = String(raw["product"]);
  if (raw["tourism"] === "hotels" || raw["tourism"] === "guests") out.tourism = raw["tourism"];
  return out;
};
export const pageHead = (title: string) => ({
  meta: [
    { title: `${title} · MarketPulse AI` },
    {
      name: "description",
      content: `${title} — Copenhagen car rental market intelligence, competitor pricing and demand insights.`,
    },
    { property: "og:title", content: `${title} · MarketPulse AI` },
    {
      property: "og:description",
      content: "Predictive market intelligence for smarter car rental decisions.",
    },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
