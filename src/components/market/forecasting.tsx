import { useTranslation } from "@/lib/language";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CarFront } from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { useAccount, useMarket } from "./context";
import { DashboardSkeleton } from "./loading";
import { FilterSelect, PageHeading } from "./shell";
import { SortHeader, useSort } from "./table";
import { formatChange, formatDay, formatNumber, formatShortDay } from "@/lib/format";
import { fetchRentals, type Rental } from "@/services/rentals";

function Ranking({ rows }: { rows: Rental[] }) {
  const tr = useTranslation();

  const { sorted, sort } = useSort(
    rows,
    {
      class: (r) => r.category,
      actual: (r) => (r.actual_days === 28 ? r.actual : null),
      booked: (r) => r.booked,
      estimate: (r) => r.outlook?.pickups,
    },
    "-estimate",
  );
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("Which classes see the most pickups?")}</h2>
          <p className="panel-subtitle">
            {tr(
              "Completed rentals over the past 28 days and pickups for the next seven days, including today.",
            )}
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortHeader label={tr("Class")} column="class" sort={sort} />
              <SortHeader numeric label={tr("Past 28 days")} column="actual" sort={sort} />
              <SortHeader numeric label={tr("Confirmed")} column="booked" sort={sort} />
              <SortHeader numeric label={tr("Baseline")} column="estimate" sort={sort} />
              <th className="numeric">{tr("Days over capacity")}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.category}>
                <td className="font-semibold">{tr(r.category)}</td>
                <td className="numeric">
                  {formatNumber(r.actual)}{" "}
                  {r.actual_days < 28 && (
                    <small>
                      ({r.actual_days}
                      {tr("/28 days)")}
                    </small>
                  )}
                </td>
                <td className="numeric">{formatNumber(r.booked)}</td>
                <td className="numeric font-semibold">{formatNumber(r.outlook?.pickups)}</td>
                <td className="numeric">
                  {r.covered ? (
                    <span className={r.shortage_days ? "badge red" : "badge"}>
                      {r.shortage_days} / {r.covered} {tr("checked")}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Capacity({ row }: { row: Rental }) {
  const tr = useTranslation();

  const forecast = row.outlook;
  const series = row.upcoming.map((r, i) => ({
    day: formatShortDay(r.date),
    confirmed: r.snapshot?.pickups ?? null,
    baseline: forecast?.daily[i] ?? null,
  }));
  return (
    <>
      <section className="panel mb-5">
        <div className="panel-header">
          <div>
            <h2>
              {tr("Pickup outlook ·")} {tr(row.category)}
            </h2>
            <p className="panel-subtitle">
              {tr(
                "The baseline averages the last four matching weekdays. Confirmed bookings are shown separately.",
              )}
            </p>
          </div>
        </div>
        {forecast || row.covered > 0 ? (
          <div className="chart pr-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="day" tickLine={false} />
                <YAxis width={44} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ background: "var(--background)", borderColor: "var(--border)" }}
                />
                <Legend />
                {row.covered > 0 && (
                  <Bar
                    dataKey="confirmed"
                    name={tr("Confirmed")}
                    fill="var(--primary)"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                )}
                {forecast && (
                  <Bar
                    dataKey="baseline"
                    name={tr("Baseline")}
                    fill="var(--muted-foreground)"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
        <div className="panel-body text-sm text-muted-foreground">
          {forecast ? (
            <p>
              {tr("Mean absolute error across")} {forecast.days} {tr("historical days ·")}{" "}
              <strong>
                {formatNumber(forecast.mae)} {tr("pickups/day")}
              </strong>{" "}
              {tr("for this baseline vs")} {formatNumber(forecast.last_week_mae)}{" "}
              {tr("using last week alone.")}{" "}
              {forecast.mae >= forecast.last_week_mae &&
                tr("The baseline did not outperform last week.")}{" "}
              {tr("This estimates observed pickups, excluding unmet demand.")}
            </p>
          ) : (
            <p>
              {tr(
                "Baseline unavailable. It needs 56 consecutive completed days with snapshots available at each weekly cutoff. Missing observations stay blank.",
              )}
            </p>
          )}
        </div>
      </section>
      <section className="panel mb-5">
        <div className="panel-header">
          <div>
            <h2>
              {tr("Fleet capacity ·")} {tr(row.category)}
            </h2>
            <p className="panel-subtitle">
              {tr(
                "Serviceable cars minus peak simultaneous reservations. Negative balances flag a shortage at the snapshot date.",
              )}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{tr("Rental day")}</th>
                <th>{tr("Snapshot")}</th>
                <th className="numeric">{tr("Fleet")}</th>
                <th className="numeric">{tr("Peak in use")}</th>
                <th className="numeric">{tr("Balance")}</th>
              </tr>
            </thead>
            <tbody>
              {row.upcoming.map((r) => (
                <tr key={r.date}>
                  <td>{formatDay(r.date)}</td>
                  <td>{r.snapshot ? formatDay(r.snapshot.as_of) : tr("Missing")}</td>
                  <td className="numeric">{formatNumber(r.snapshot?.fleet)}</td>
                  <td className="numeric">{formatNumber(r.snapshot?.peak_in_use)}</td>
                  <td className="numeric">
                    <span
                      className={r.balance != null && r.balance < 0 ? "badge red" : "font-semibold"}
                    >
                      {formatChange(r.balance)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function Forecasting() {
  const tr = useTranslation();

  const { id } = useAccount();
  const { filters, update } = useMarket();
  const station = filters.station ?? "";
  const { data, isError, refetch } = useQuery({
    queryKey: ["rentals", id, station],
    queryFn: ({ signal }) => fetchRentals(id, station, signal),
    retry: false,
  });
  const row = data?.classes.find((r) => r.category === filters.tab) ?? data?.classes[0];
  return (
    <>
      <PageHeading
        title={tr("Forecasting")}
        description={tr("Rental pickups and fleet capacity · Copenhagen local dates")}
      >
        <Link className="button" to="/data-sources">
          {tr("Data Sources")}
        </Link>
      </PageHeading>
      {isError ? (
        <div role="alert" className="panel empty-state">
          <h2>{tr("Rental data unavailable")}</h2>
          <p>{tr("Check that the rental API and database migration are installed.")}</p>
          <button className="button" onClick={() => refetch()}>
            {tr("Retry")}
          </button>
        </div>
      ) : !data ? (
        <DashboardSkeleton label={tr("Loading fleet outlook…")} />
      ) : !data.locations.length ? (
        <div className="panel empty-state">
          <CarFront />
          <h2>{tr("No booking or fleet data yet")}</h2>
          <p>
            {tr(
              "Import daily pickups, peak reservations and serviceable vehicles from your rental system to compare classes and spot shortages.",
            )}
          </p>
          <Link className="button primary" to="/data-sources">
            {tr("View import template")}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <FilterSelect
              label={tr("Station")}
              options={data.locations}
              value={data.location}
              onChange={(v) => update({ station: v, tab: "" })}
            />
            <span className="badge">{formatDay(data.today)}</span>
          </div>
          {row ? (
            <>
              <Ranking rows={data.classes} />
              <div className="mb-4 flex flex-wrap gap-2">
                {data.classes.map((r) => (
                  <button
                    key={r.category}
                    aria-pressed={r === row}
                    className={r === row ? "button primary" : "button"}
                    onClick={() => update({ tab: r.category }, { keepPosition: true })}
                  >
                    {tr(r.category)}
                  </button>
                ))}
              </div>
              <Capacity row={row} />
            </>
          ) : (
            <p className="panel panel-body">{tr("No rental days in the current window.")}</p>
          )}
        </>
      )}
    </>
  );
}
