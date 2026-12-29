import type { Airports } from "@/services/integrations";
import type { Overview } from "@/services/market";
import type { Travel } from "@/services/travel";
import { formatCompact, formatNumber, formatPercent, formatPeriod, formatShortDay } from "./format";
import { daysOff } from "./holidays";
import { language, locale, translate } from "./language";

export const areas = { CPH: { key: "capital" }, BLL: { key: "south" } } as const;
export type Area = keyof typeof areas;
const cities = { CPH: "Copenhagen", BLL: "Billund" };
export const areaOf = (location = ""): Area | undefined =>
  (Object.keys(cities) as Area[]).find((code) => location.startsWith(cities[code]));

export type Insight = {
  kind: "travel" | "season" | "break" | "price";
  title: string;
  text: string;
};

const size = (change: number) => formatPercent(Math.abs(change)).replace("+", "");

/** Whole sentences per language, because word order differs too much to translate in pieces. */
const copy = {
  en: {
    city: cities,
    region: { CPH: "the Capital Region", BLL: "Southern Denmark" },
    heading: (city: string) => `What to know for ${city}`,
    labels: { price: "Prices", season: "Next month", break: "Holidays", travel: "Travel" },
    airport: "Airport",
    compare: "Compare competitors",
    loading: "Loading key points…",
    and: "and",
    moved: (c: number) => (c === 0 ? "unchanged" : `${c > 0 ? "up" : "down"} ${size(c)}`),
    travel: {
      up: (city: string) => `More people are travelling around ${city}`,
      down: (city: string) => `Fewer people are travelling around ${city}`,
      mixed: (city: string) => `Travel around ${city} is mixed`,
      flights: (moved: string, period: string) => `Airport passengers were ${moved} in ${period}`,
      guests: (moved: string, period: string, region: string) =>
        `Overnight guests in ${region} were ${moved} in ${period}`,
      basis: "Compared with the year before.",
    },
    season: {
      peak: (month: string) => `${month} was a peak month last time`,
      quiet: (month: string) => `${month} was a quiet month last time`,
      average: (month: string) => `${month} was an average month last time`,
      guests: (count: string, period: string, region: string) =>
        `${count} overnight guests in ${region} in ${period}.`,
      top: (period: string, count: string) => `The busiest month was ${period} with ${count}.`,
      most: "No other month had more.",
    },
    break: {
      now: "A long break is under way",
      tomorrow: "The next long break starts tomorrow",
      later: (days: number) => `The next long break is ${days} days away`,
      text: (days: number) => `${days} days off in a row, including the weekend.`,
    },
    price: {
      title: (names: string, many: boolean, category: string) =>
        `${names} ${many ? "are" : "is"} cheapest for ${category}`,
      text: (price: string, gap: string) =>
        `${price}, ${gap} below the average of the selected offers.`,
      change: (moved: string, day: string) => `Prices are ${moved} since ${day}.`,
    },
  },
  da: {
    city: { CPH: "København", BLL: "Billund" },
    region: { CPH: "Region Hovedstaden", BLL: "Region Syddanmark" },
    heading: (city: string) => `Det vigtigste for ${city}`,
    labels: { price: "Priser", season: "Næste måned", break: "Helligdage", travel: "Rejser" },
    airport: "Lufthavn",
    compare: "Sammenlign konkurrenter",
    loading: "Henter det vigtigste…",
    and: "og",
    moved: (c: number) => (c === 0 ? "uændret" : `${size(c)} ${c > 0 ? "højere" : "lavere"}`),
    travel: {
      up: (city: string) => `Flere rejser omkring ${city}`,
      down: (city: string) => `Færre rejser omkring ${city}`,
      mixed: (city: string) => `Blandet udvikling i rejser omkring ${city}`,
      flights: (moved: string, period: string) =>
        `Antallet af flypassagerer var ${moved} i ${period}`,
      guests: (moved: string, period: string, region: string) =>
        `Antallet af overnattende gæster i ${region} var ${moved} i ${period}`,
      basis: "Sammenlignet med året før.",
    },
    season: {
      peak: (month: string) => `${month} var en travl måned sidste gang`,
      quiet: (month: string) => `${month} var en stille måned sidste gang`,
      average: (month: string) => `${month} var en gennemsnitlig måned sidste gang`,
      guests: (count: string, period: string, region: string) =>
        `${count} overnattende gæster i ${region} i ${period}.`,
      top: (period: string, count: string) => `Den travleste måned var ${period} med ${count}.`,
      most: "Ingen anden måned havde flere.",
    },
    break: {
      now: "Der er en lang friperiode lige nu",
      tomorrow: "Næste lange friperiode starter i morgen",
      later: (days: number) => `Næste lange friperiode er om ${days} dage`,
      text: (days: number) => `${days} fridage i træk, inklusive weekenden.`,
    },
    price: {
      title: (names: string, _many: boolean, category: string) =>
        `${names} er billigst i ${category}`,
      text: (price: string, gap: string) =>
        `${price}, ${gap} under gennemsnittet af de valgte tilbud.`,
      change: (moved: string, day: string) => `Priserne er ${moved} siden ${day}.`,
    },
  },
};
export const briefingCopy = () => copy[language()];

/** Two official counts. The title only claims a direction when they agree. */
function travel(area: Area, airports?: Airports, tourism?: Travel): Insight | null {
  const t = briefingCopy();
  const flights = airports?.departures.at(-1);
  const guests = tourism?.TURIST2.rows.at(-1);
  const changes: number[] = [];
  const facts: string[] = [];
  const flightChange = flights?.[`${area}_change`];
  if (flights && flightChange != null) {
    changes.push(flightChange);
    facts.push(t.travel.flights(t.moved(flightChange), formatPeriod(flights.period)));
  }
  const guestChange = guests?.[`${areas[area].key}_change`];
  if (guests && guestChange != null) {
    changes.push(guestChange);
    facts.push(t.travel.guests(t.moved(guestChange), formatPeriod(guests.period), t.region[area]));
  }
  if (!facts.length) return null;
  const direction = changes.every((c) => c > 0)
    ? "up"
    : changes.every((c) => c < 0)
      ? "down"
      : "mixed";
  return {
    kind: "travel",
    title: t.travel[direction](t.city[area]),
    text: [...facts.map((fact) => fact + "."), t.travel.basis].join(" "),
  };
}

/** Next month, judged by where the same month ranked in the latest twelve. */
function season(area: Area, now: Date, tourism?: Travel): Insight | null {
  const t = briefingCopy();
  const rows = tourism?.TURIST2.rows ?? [];
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const same = rows.find((r) => Number(r.period.slice(5)) === next.getUTCMonth() + 1);
  if (rows.length < 12 || !same) return null;
  const { key } = areas[area];
  const ranked = [...rows].sort((a, b) => b[key] - a[key]);
  const rank = ranked.indexOf(same) + 1;
  const top = ranked[0]!;
  const name = new Intl.DateTimeFormat(locale(), { month: "long", timeZone: "UTC" }).format(next);
  const month = name[0]!.toUpperCase() + name.slice(1);
  return {
    kind: "season",
    title: t.season[rank <= 3 ? "peak" : rank >= 10 ? "quiet" : "average"](month),
    text: [
      t.season.guests(formatCompact(same[key]), formatPeriod(same.period), t.region[area]),
      same === top
        ? t.season.most
        : t.season.top(formatPeriod(top.period), formatCompact(top[key])),
    ].join(" "),
  };
}

function nextBreak(now: Date, tourism?: Travel): Insight | null {
  const t = briefingCopy().break;
  const next = daysOff(tourism?.holidays ?? [], now).find((b) => b.days >= 3);
  if (!next) return null;
  return {
    kind: "break",
    title: next.until === 0 ? t.now : next.until === 1 ? t.tomorrow : t.later(next.until),
    text: `${next.name}, ${next.dates}. ${t.text(next.days)}`,
  };
}

function price(area: Area, data?: Overview): Insight | null {
  if (!data || areaOf(data.location) !== area) return null;
  const t = briefingCopy();
  const offers = data.rows.filter((r) => r.status === "available" && r.price !== null);
  // One offer, or equal prices, has nobody to be cheaper than.
  if (offers.length < 2 || data.minimum === null || data.minimum === data.maximum) return null;
  const cheapest = offers.filter((r) => r.price === data.minimum);
  const change = data.daily?.at(-1)?.matched_change;
  const previous = data.daily?.at(-2);
  const gap = formatNumber(Math.round(Math.abs(cheapest[0]!.difference ?? 0)));
  const names = cheapest.map((r) => r.name).join(` ${t.and} `);
  return {
    kind: "price",
    title: t.price.title(names, cheapest.length > 1, translate(data.category)),
    text: [
      t.price.text(`${formatNumber(data.minimum)} ${data.currency}`, gap),
      ...(change != null && previous
        ? [t.price.change(t.moved(change), formatShortDay(previous.date))]
        : []),
    ].join(" "),
  };
}

type Sources = {
  airports?: Airports | undefined;
  travel?: Travel | undefined;
  prices?: Overview | undefined;
};
export function insights(area: Area, now: Date, sources: Sources): Insight[] {
  return (
    [
      price(area, sources.prices),
      season(area, now, sources.travel),
      nextBreak(now, sources.travel),
      travel(area, sources.airports, sources.travel),
    ]
      .filter((insight) => insight !== null)
      // Danish month abbreviations already end in a full stop.
      .map((insight) => ({ ...insight, text: insight.text.replaceAll("..", ".") }))
  );
}
