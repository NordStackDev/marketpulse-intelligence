import { locale, translate } from "./language";
const DAY = 86_400_000;
const dateNames = () =>
  new Intl.DateTimeFormat(locale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/**
 * Joins public holidays with the weekends and holidays they touch, because the length of the
 * break matters more to a rental business than each separate day.
 */
export function daysOff(holidays: { date: string; name: string }[], now: Date) {
  const names = dateNames();
  const named = new Map(
    holidays.map((h) => [Date.parse(h.date + "T00:00:00Z"), translate(h.name)]),
  );
  const free = (time: number) => named.has(time) || [0, 6].includes(new Date(time).getUTCDay());
  const breaks: { name: string; dates: string; days: number; until: number; key: number }[] = [];
  let covered = -Infinity;
  for (const time of [...named.keys()].sort((a, b) => a - b)) {
    if (time <= covered) continue;
    let start = time;
    let end = time;
    while (free(start - DAY)) start -= DAY;
    while (free(end + DAY)) end += DAY;
    covered = end;
    const inside = [...named].filter(([t]) => t >= start && t <= end).sort(([a], [b]) => a - b);
    const first = inside[0]![1];
    const last = inside.at(-1)![1];
    breaks.push({
      key: start,
      name: first === last ? first : `${first} ${translate("to")} ${last}`,
      dates: start === end ? names.format(start) : `${names.format(start)} – ${names.format(end)}`,
      days: (end - start) / DAY + 1,
      until: Math.max(0, Math.ceil((start - now.getTime()) / DAY)),
    });
  }
  return breaks;
}
