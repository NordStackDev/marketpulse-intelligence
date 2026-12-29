import { locale, useTranslation } from "@/lib/language";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useAccount, useMarket } from "./context";
import { TableSkeleton } from "./loading";
import { Segmented, TrendCard, TrendTable } from "./trend";
import { daysOff } from "@/lib/holidays";
import { formatNumber, formatShortDay, formatTime } from "@/lib/format";
import { fetchTravel, type Travel } from "@/services/travel";

const keys = ["TURIST2", "HOTEL2", "CPH", "BLL"] as const;
const labels = {
  TURIST2: "Regional guests",
  HOTEL2: "Hotel nights",
  CPH: "Copenhagen weather",
  BLL: "Billund weather",
};
const states = {
  ready: "Connected",
  unavailable: "Unavailable",
  loading: "Checking…",
  stale: "Stale",
};
export function useTravel() {
  const { id } = useAccount();
  return useQuery({
    queryKey: ["travel", id],
    queryFn: ({ signal }) => fetchTravel(id, signal),
    retry: false,
    staleTime: 30000,
    refetchInterval: (query) =>
      keys.some((k) => query.state.data?.[k].status === "loading") ? 3000 : 300000,
  });
}
export function TravelStatus() {
  const tr = useTranslation();

  const { data, isError } = useTravel();
  return (
    <div className="space-y-3 border-t border-border py-4">
      {isError ? (
        <p role="alert">{tr("Travel sources unavailable.")}</p>
      ) : !data ? (
        <TableSkeleton rows={3} />
      ) : (
        <>
          {keys.map((k) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>{tr(labels[k])}</strong>
                <p className="text-xs text-muted-foreground">
                  {k === "CPH" || k === "BLL"
                    ? tr("MET Norway · Hourly")
                    : tr("Statistics Denmark · Every six hours")}
                  {data[k].synced_at && " · " + formatTime(data[k].synced_at) + " UTC"}
                </p>
              </div>
              <span className="badge">{tr(states[data[k].status])}</span>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <strong>{tr("Danish public holidays")}</strong>
            <span className="badge">{tr("Local calendar")}</span>
          </div>
        </>
      )}
    </div>
  );
}
const regions = [
  { key: "capital", title: "Capital Region", color: "var(--chart-1)" },
  { key: "south", title: "Southern Denmark", color: "var(--chart-3)" },
] as const;

function Tourism({ data }: { data: Travel }) {
  const tr = useTranslation();

  const { filters, update } = useMarket();
  const hotel = filters.tourism === "hotels";
  const table = hotel ? "HOTEL2" : "TURIST2";
  const source = data[table];
  const columns = regions.map(({ key, ...region }) => ({
    ...region,
    points: source.rows.map((row) => ({
      period: row.period,
      value: row[key],
      change: row[`${key}_change`],
    })),
  }));
  return (
    <section className="panel mb-5">
      <div className="panel-header flex-wrap">
        <div>
          <h2>{tr("Overnight tourism")}</h2>
          <p className="panel-subtitle">
            {hotel ? tr("Nights spent at hotels") : tr("Guests staying overnight")}{" "}
            {tr("per month · Each chart has its own scale")}
          </p>
        </div>
        <Segmented
          label={tr("Tourism figures")}
          options={[
            ["guests", tr("Guests")],
            ["hotels", tr("Hotel nights")],
          ]}
          value={hotel ? "hotels" : "guests"}
          onChange={(tourism) => update({ tourism }, { keepPosition: true })}
        />
      </div>
      {source.status === "loading" ? (
        <TableSkeleton rows={3} />
      ) : !source.rows.length ? (
        <p className="panel-body">{tr("Monthly figures unavailable.")}</p>
      ) : (
        <>
          {source.status === "stale" && (
            <p role="alert" className="panel-body">
              {tr("Refresh failed. Showing previous figures.")}
            </p>
          )}
          <div className="trend-grid">
            {columns.map((column) => (
              <TrendCard
                key={column.title}
                {...column}
                unit={hotel ? "nights" : "guests"}
                span="month"
              />
            ))}
          </div>
          <TrendTable columns={columns} />
          <p className="source-note">
            {hotel
              ? tr("Hotels with at least 40 beds. One guest staying three nights counts as three.")
              : tr("All accommodation except holiday cottages and marinas.")}{" "}
            {tr("Danish and foreign guests. Source:")}{" "}
            <a href={"https://www.statistikbanken.dk/" + table} target="_blank" rel="noreferrer">
              {tr("Statistics Denmark,")} {table}
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}

const weekday = () => new Intl.DateTimeFormat(locale(), { weekday: "short", timeZone: "UTC" });
const stations = [
  { code: "CPH", name: "Copenhagen" },
  { code: "BLL", name: "Billund" },
] as const;

function Weather({ data }: { data: Travel }) {
  const tr = useTranslation();

  const days = [...new Set(stations.flatMap((s) => data[s.code].rows.map((r) => r.time)))]
    .sort()
    .slice(0, 7);
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{tr("Weather at the airports")}</h2>
          <p className="panel-subtitle">{tr("Expected temperature at 12:00 UTC, °C")}</p>
        </div>
      </div>
      {stations.map(
        ({ code, name }) =>
          data[code].status !== "ready" && (
            <p key={code} className="px-5 pb-3 text-sm">
              {tr(name)} · {tr(states[data[code].status])}
            </p>
          ),
      )}
      {days.length > 0 && (
        <table className="weather">
          <thead>
            <tr>
              <th>
                <span className="sr-only">{tr("Airport")}</span>
              </th>
              {days.map((day) => (
                <th key={day} scope="col">
                  {weekday().format(new Date(day))}
                  <small>{formatShortDay(day)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stations.map(({ code, name }) => (
              <tr key={code}>
                <th scope="row">
                  <span className="weather-name">{tr(name)}</span>
                  <small>{code}</small>
                </th>
                {days.map((day) => {
                  const point = data[code].rows.find((r) => r.time === day);
                  return (
                    <td key={day}>
                      {point ? formatNumber(Math.round(point.temperature) + 0) + "°" : "—"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="source-note">
        {tr("Source:")}{" "}
        <a href="https://api.met.no/weatherapi/locationforecast/2.0/documentation">MET Norway</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        {tr(". Rounded to whole degrees.")}
      </p>
    </section>
  );
}

function Holidays({ data }: { data: Travel }) {
  const tr = useTranslation();

  const breaks = daysOff(data.holidays, new Date());
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{tr("Danish public holidays")}</h2>
          <p className="panel-subtitle">{tr("Days off in a row, including weekends")}</p>
        </div>
      </div>
      <ul className="break-list">
        {breaks.map((b) => (
          <li key={b.key}>
            <div className="min-w-0">
              <strong>{b.name}</strong>
              <span>
                {b.dates} ·{" "}
                {b.until === 0
                  ? tr("now")
                  : b.until === 1
                    ? tr("tomorrow")
                    : tr("in {count} days", b.until)}
              </span>
            </div>
            <span className={`badge ${b.days > 2 ? "blue" : ""}`}>
              {b.days} {b.days === 1 ? tr("day") : tr("days")}
            </span>
          </li>
        ))}
      </ul>
      <p className="source-note">{tr("School holidays are not included.")}</p>
    </section>
  );
}

function useTravelPanel(render: (data: Travel) => ReactNode) {
  const tr = useTranslation();

  const { data, isError, error, refetch } = useTravel();
  if (isError)
    return (
      <div role="alert" className="panel mb-5 p-5">
        {error?.message === "The selected API does not include this integration."
          ? tr(error.message)
          : tr("Travel context unavailable.")}{" "}
        <button className="text-primary" onClick={() => refetch()}>
          {tr("Retry")}
        </button>
      </div>
    );
  if (!data)
    return (
      <div className="panel mb-5">
        <TableSkeleton rows={4} />
      </div>
    );
  return render(data);
}

export function TourismTrends() {
  return useTravelPanel((data) => <Tourism data={data} />);
}

export function Upcoming() {
  return useTravelPanel((data) => (
    <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
      <Weather data={data} />
      <Holidays data={data} />
    </div>
  ));
}
