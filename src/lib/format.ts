import { language, translate } from "./language";
const utc = { timeZone: "UTC" } as const;
function makeFormats(locale: string) {
  // en-GB would write 4.95m and 836k.
  const compact = new Intl.NumberFormat(locale === "da-DK" ? locale : "en-US", {
    notation: "compact",
    maximumSignificantDigits: 3,
  });
  const dayFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", ...utc });
  const shortDayFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...utc,
  });
  const timeFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    ...utc,
  });
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const signed = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  });
  const percent = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });
  return { dayFormat, shortDayFormat, timeFormat, plain, signed, compact, percent };
}
const formats = { en: makeFormats("en-GB"), da: makeFormats("da-DK") };
/** Formats an API date. Values that are not dates pass through unchanged. */
const date = (format: "dayFormat" | "shortDayFormat" | "timeFormat") => (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : formats[language()][format].format(parsed);
};
/** 29 Dec 2026 */
export const formatDay = date("dayFormat");
/** 29 Dec, for chart axes */
export const formatShortDay = date("shortDayFormat");
/** 29 Dec 2026, 09:00 */
export const formatTime = date("timeFormat");

export const formatNumber = (value: number | null | undefined, unit = "") =>
  value == null ? "—" : formats[language()].plain.format(value) + unit;
export const formatChange = (value: number | null | undefined, unit = "") =>
  value == null ? "—" : formats[language()].signed.format(value) + unit;

const LABEL = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d) to (\d{4}-\d\d-\d\d) (\d\d:\d\d) UTC · (.+)$/;

/**
 * Splits the API's one-line product labels into a short rental period and separate terms.
 * Products with the same dates also name the terms that set them apart.
 */
export function describeProducts(products: { id: string; label: string }[]) {
  const parsed = products.map(({ id, label }) => {
    const match = LABEL.exec(label);
    if (!match) return { id, period: label, terms: [] as string[] };
    const [, from, start, to, end, rest] = match as unknown as string[];
    const pickup = new Date(`${from}T${start}Z`);
    const dropoff = new Date(`${to}T${end}Z`);
    const days = Math.round(((dropoff.getTime() - pickup.getTime()) / 86_400_000) * 10) / 10;
    return {
      id,
      period: `${formats[language()].dayFormat.formatRange(pickup, dropoff)} · ${formatNumber(days)} ${translate(days === 1 ? "day" : "days")}`,
      terms: [
        start === end
          ? `${translate("Pickup and return")} ${start} UTC`
          : `${translate("Pickup")} ${start}, ${translate("return")} ${end} UTC`,
        ...rest!
          .split(" · ")
          .map((term, i) =>
            i === 0
              ? translate("Return") + " " + translate(term.slice(7))
              : i === 2
                ? translate(term)
                : term,
          ),
      ],
    };
  });
  return parsed.map((product) => {
    const twins = parsed.filter((other) => other.period === product.period);
    const distinct = product.terms.filter((term) => twins.some((t) => !t.terms.includes(term)));
    return { ...product, name: [product.period, ...distinct].join(" · ") };
  });
}

/** 4.95M or 836K, for counts whose source is rounded anyway */
export const formatCompact = (value: number) =>
  language() === "da" && Math.abs(value) < 1_000_000
    ? formatNumber(value)
    : formats[language()].compact.format(value);

export const formatPercent = (value: number | null | undefined) =>
  value == null ? "—" : formats[language()].percent.format(value) + "%";

/** Reads the reporting periods 2025, 2026 Q3 and 2026-10. */
export function formatPeriod(period: string, short = false) {
  const [year, part] = period.split(/[ -]/);
  if (!part) return period;
  if (part.startsWith("Q") && language() === "da") return part.slice(1) + ". kvt. " + year;
  if (part.startsWith("Q")) return short ? `${part} ’${year!.slice(2)}` : `${part} ${year}`;
  const month = formats[language()].shortDayFormat
    .formatToParts(new Date(period + "-01T00:00:00Z"))
    .find((p) => p.type === "month")!.value;
  return short ? month : `${month} ${year}`;
}
export const yearBefore = (period: string) =>
  String(Number(period.slice(0, 4)) - 1) + period.slice(4);
