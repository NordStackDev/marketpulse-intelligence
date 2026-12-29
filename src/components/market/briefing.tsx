import { Link } from "@tanstack/react-router";
import { CalendarDays, CalendarRange, ChevronRight, Plane, Tag } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { areaOf, briefingCopy, insights, type Area } from "@/lib/insights";
import { useLanguage } from "@/lib/language";
import type { Overview } from "@/services/market";
import { useMarket } from "./context";
import { useAirports } from "./integrations";
import { useTravel } from "./travel";
import { Segmented } from "./trend";

const icons = { price: Tag, season: CalendarRange, break: CalendarDays, travel: Plane };

/** The page in four sentences, for the airport the reader works with. */
export function Briefing({
  prices,
  pricesPending,
}: {
  prices: Overview | undefined;
  pricesPending: boolean;
}) {
  useLanguage();
  const copy = briefingCopy();
  const { filters, update } = useMarket();
  const airports = useAirports();
  const travel = useTravel();
  const area: Area =
    filters.tab === "CPH" || filters.tab === "BLL"
      ? filters.tab
      : (areaOf(filters.location ?? prices?.location) ?? "CPH");
  const items = insights(area, new Date(), {
    airports: airports.data,
    travel: travel.data,
    prices,
  });
  const pending = airports.isPending || travel.isPending || pricesPending;
  if (!items.length && !pending) return null;
  const choose = (next: Area) => {
    const location = prices?.locations.find((l) => areaOf(l) === next);
    void update(
      location ? { tab: next, location, category: "", product: "", competitor: "" } : { tab: next },
      { keepPosition: true },
    );
  };
  return (
    <section className="mb-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="briefing-title">{copy.heading(copy.city[area])}</h2>
        <Segmented
          label={copy.airport}
          options={[
            ["CPH", copy.city.CPH],
            ["BLL", copy.city.BLL],
          ]}
          value={area}
          onChange={choose}
        />
      </div>
      <ul className="briefing">
        {items.map(({ kind, title, text }) => {
          const Icon = icons[kind];
          return (
            <li key={kind} className="kpi">
              <div className="briefing-label">
                <Icon aria-hidden="true" /> {copy.labels[kind]}
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
              {kind === "price" && (
                <Link to="/competitors" search={filters} className="text-link mt-2">
                  {copy.compare} <ChevronRight />
                </Link>
              )}
            </li>
          );
        })}
        {pending &&
          Array.from({ length: Math.max(0, 4 - items.length) }, (_, i) => (
            <li key={i} className="kpi" aria-hidden="true">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="my-3 h-5 w-56 max-w-full" />
              <Skeleton className="h-3.5 w-full" />
            </li>
          ))}
      </ul>
      {pending && (
        <p role="status" className="sr-only">
          {copy.loading}
        </p>
      )}
    </section>
  );
}
