import { useTranslation } from "@/lib/language";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { fetchCompetitors, fetchHistory, type Profile } from "@/services/competitors";
import { formatChange, formatDay, formatNumber, formatShortDay, formatTime } from "@/lib/format";
import { marketParams } from "@/services/market";
import { DashboardSkeleton, TableSkeleton } from "./loading";
import { PageHeading } from "./shell";
import { ProductFilters } from "./monitor";
import { useAccount, useMarket } from "./context";
import { OfferDialog } from "./offer-dialog";
import { SortHeader, StatusBadge, useSort } from "./table";

const amount = (value: number | null | undefined, unit = "", delta = false) =>
  (delta ? formatChange : formatNumber)(value, unit);

function Comparison({ profiles, currency }: { profiles: Profile[]; currency: string }) {
  const tr = useTranslation();

  const { update } = useMarket();
  const { sorted, sort } = useSort(
    profiles,
    {
      name: (p) => p.name,
      status: (p) => p.days.at(-1)?.status,
      price: (p) => p.days.at(-1)?.price,
      change: (p) => p.change_pct,
      gap: (p) => p.days.at(-1)?.gap,
    },
    "price",
  );
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>
            {tr("Price positioning ·")} {currency}
          </h2>
          <p className="panel-subtitle">
            {tr(
              "Latest observation per competitor. Select a name to view its profile. Gaps use the other available offers on the same UTC day.",
            )}
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortHeader column="name" label={tr("Competitor")} sort={sort} />
              <th>{tr("Observed (UTC)")}</th>
              <SortHeader column="status" label={tr("Status")} sort={sort} />
              <SortHeader column="price" label={tr("Total")} sort={sort} numeric />
              <SortHeader column="change" label={tr("Change")} sort={sort} numeric />
              <th className="numeric">{tr("Peer mean")}</th>
              <SortHeader column="gap" label={tr("Gap")} sort={sort} numeric />
            </tr>
          </thead>
          <tbody>
            {sorted.map((profile) => {
              const last = profile.days.at(-1);
              return (
                <tr key={profile.name}>
                  <td>
                    <button
                      className="text-link"
                      onClick={() => update({ competitor: profile.name })}
                    >
                      {profile.name}
                      <ChevronRight />
                    </button>
                  </td>
                  <td>{last ? formatTime(last.observed_at) : "—"}</td>
                  <td>
                    <StatusBadge status={last?.status ?? tr("No data")} />
                  </td>
                  <td className="numeric font-semibold">{amount(last?.price)}</td>
                  <td className="numeric">{amount(profile.change_pct, "%", true)}</td>
                  <td className="numeric">{amount(last?.peer_mean)}</td>
                  <td className="numeric">{amount(last?.gap, "", true)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="p-4 text-xs text-muted-foreground">
        {tr(
          "Change compares the last two available daily closing prices. A dash means there is no comparable value.",
        )}
      </p>
    </section>
  );
}

function PriceHistory({
  profile,
  product,
  currency,
}: {
  profile: Profile;
  product: string;
  currency: string;
}) {
  const tr = useTranslation();

  const { filters } = useMarket();
  const { id } = useAccount();
  const query = { ...filters, product, competitor: profile.name };
  const history = useQuery({
    queryKey: ["history", id, marketParams(query).toString()],
    queryFn: ({ signal }) => fetchHistory(id, query, signal),
    retry: false,
  });
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("Observation history")}</h2>
          <p className="panel-subtitle">
            {tr("Up to 100 most recent observations in this window, including intraday changes.")}
          </p>
        </div>
      </div>
      {history.error ? (
        <p className="panel-body" role="alert">
          {tr("Could not load history.")}{" "}
          <button className="text-link" onClick={() => history.refetch()}>
            {tr("Retry")}
          </button>
        </p>
      ) : !history.data ? (
        <div role="status">
          <span className="sr-only">{tr("Loading observations…")}</span>
          <TableSkeleton />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{tr("Observed (UTC)")}</th>
                <th>{tr("Competitor")}</th>
                <th>{tr("Availability")}</th>
                <th className="numeric">
                  {tr("Total (")}
                  {currency})
                </th>
              </tr>
            </thead>
            <tbody>
              {history.data.items.map((row) => (
                <tr key={row.observed_at}>
                  <td>{formatTime(row.observed_at)}</td>
                  <td>{row.competitor}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="numeric">
                    {row.total === null ? "—" : amount(Number(row.total))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ProfileView({
  profile,
  currency,
  product,
}: {
  profile: Profile;
  currency: string;
  product: string;
}) {
  const tr = useTranslation();

  const { update } = useMarket();
  const last = profile.days.at(-1);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{profile.name}</h2>
        <button className="text-link" onClick={() => update({ competitor: "" })}>
          {tr("All competitors")}
        </button>
      </div>
      {!last ? (
        <p>{tr("No observations for this competitor in the selected window.")}</p>
      ) : (
        <>
          <div className="kpi-grid">
            {[
              [
                tr("Latest total"),
                amount(last.price),
                tr(last.status) + " · " + formatDay(last.day),
              ],
              [
                tr("Gap to peer mean"),
                amount(last.gap, "", true),
                last.peers + " other available offers",
              ],
              [
                tr("Price change"),
                amount(profile.change_pct, "%", true),
                "vs. previous available close",
              ],
              [
                tr("Average daily close"),
                amount(profile.mean),
                tr("Low ") + amount(profile.minimum) + tr(" · High ") + amount(profile.maximum),
              ],
            ].map(([label, value, note]) => (
              <div key={label} className="kpi">
                <div className="kpi-top">{label}</div>
                <div className="kpi-value flex-wrap">
                  {value}
                  {value !== "—" && label !== tr("Price change") && <small>{currency}</small>}
                </div>
                <div className="kpi-bottom">{note}</div>
              </div>
            ))}
          </div>
          <section className="panel mb-5">
            <div className="panel-header">
              <div>
                <h2>
                  {tr("Daily closing prices ·")} {currency}
                </h2>
                <p className="panel-subtitle">
                  {tr("Latest observation per UTC day for")} {profile.name}
                  {tr(", compared with available peers on those dates.")}
                </p>
              </div>
            </div>
            <div className="chart pr-5">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={profile.days} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={formatShortDay}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={22}
                    padding={{ left: 25, right: 28 }}
                  />
                  <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} />
                  <Tooltip
                    labelFormatter={(label) => formatDay(String(label))}
                    formatter={(v) => amount(Number(v), " " + currency)}
                  />
                  <Legend />
                  <Line
                    name={profile.name}
                    dataKey="price"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    isAnimationActive={false}
                  />
                  <Line
                    name={tr("Other competitors")}
                    dataKey="peer_mean"
                    stroke="var(--muted-foreground)"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <PriceHistory profile={profile} currency={currency} product={product} />
        </>
      )}
    </>
  );
}

export function Competitors() {
  const tr = useTranslation();

  const { id, role } = useAccount();
  const { filters } = useMarket();
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["competitors", id, marketParams(filters).toString()],
    queryFn: ({ signal }) => fetchCompetitors(id, filters, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const selected = data?.profiles.find((p) => p.name === filters.competitor);
  return (
    <>
      <PageHeading
        title={tr("Competitors")}
        description={tr("Compare rental offers with matching dates, coverage and terms.")}
      >
        {role === "admin" && data && <OfferDialog terms={data.terms} />}
      </PageHeading>
      {error ? (
        <div className="panel p-5" role="alert">
          {tr("Could not load competitors.")}{" "}
          <button className="text-link" onClick={() => refetch()}>
            {tr("Retry")}
          </button>{" "}
          <Link to="/competitors" search={{}} className="text-link">
            {tr("Reset filters")}
          </Link>
        </div>
      ) : !data ? (
        <DashboardSkeleton label={tr("Loading competitors…")} />
      ) : (
        <>
          {data.terms ? (
            <ProductFilters data={data.selection} />
          ) : (
            <div className="panel mb-5 space-y-3 p-5">
              <h2>{tr("Start tracking competitor prices")}</h2>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Record an offer, then reuse the same rental dates and terms to compare other providers.",
                )}
              </p>
              <Link to="/data-sources" className="text-link">
                {tr("View data sources")}
              </Link>
            </div>
          )}
          <div className={isPlaceholderData ? "refreshing" : ""} aria-busy={isPlaceholderData}>
            {selected ? (
              <ProfileView
                profile={selected}
                currency={data.selection.currency}
                product={data.selection.product}
              />
            ) : (
              <Comparison
                profiles={data.profiles}
                currency={data.selection.currency || data.terms?.currency || tr("Rental total")}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}
