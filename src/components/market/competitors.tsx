import { useQuery } from "@tanstack/react-query";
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

import { PageHeading } from "./shell";
import { ProductFilters } from "./monitor";
import { useAccount, useMarket } from "./context";
import { OfferDialog } from "./offer-dialog";

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const amount = (v: number | null | undefined, unit = "", delta = false) =>
  v == null ? "—" : (delta ? signed : number).format(v) + unit;
const stamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function Comparison({ profiles, currency }: { profiles: Profile[]; currency: string }) {
  const { update } = useMarket();
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>Price positioning · {currency}</h2>
          <p className="panel-subtitle">
            Latest observation per competitor. Select a name to view its profile. Gaps use the other
            available offers on the same UTC day.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              {[
                "Competitor",
                "Observed (UTC)",
                "Status",
                "Total",
                "Change",
                "Peer mean",
                "Gap",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {profiles.map((profile) => {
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
                  <td>{last ? stamp.format(new Date(last.observed_at)) : "—"}</td>
                  <td>
                    <span className="badge">{last?.status ?? "No data"}</span>
                  </td>
                  <td className="font-semibold">{amount(last?.price)}</td>
                  <td>{amount(profile.change_pct, "%", true)}</td>
                  <td>{amount(last?.peer_mean)}</td>
                  <td>{amount(last?.gap, "", true)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="p-4 text-xs text-muted-foreground">
        Change compares the last two available daily closing prices. A dash means there is no
        comparable value.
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
  const { filters } = useMarket();
  const { id } = useAccount();
  const query = { ...filters, product, competitor: profile.name };
  const history = useQuery({
    queryKey: ["history", id, query],
    queryFn: ({ signal }) => fetchHistory(id, query, signal),
    retry: false,
  });
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>Observation history</h2>
          <p className="panel-subtitle">
            Up to 100 most recent observations in this window, including intraday changes.
          </p>
        </div>
      </div>
      {history.error ? (
        <p className="panel-body" role="alert">
          Could not load history.{" "}
          <button className="text-link" onClick={() => history.refetch()}>
            Retry
          </button>
        </p>
      ) : !history.data ? (
        <p role="status">Loading observations...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Observed (UTC)</th>
                <th>Competitor</th>
                <th>Availability</th>
                <th>Total ({currency})</th>
              </tr>
            </thead>
            <tbody>
              {history.data.items.map((row) => (
                <tr key={row.observed_at}>
                  <td>{stamp.format(new Date(row.observed_at))}</td>
                  <td>{row.competitor}</td>
                  <td>{row.status}</td>
                  <td>{row.total === null ? "—" : amount(Number(row.total))}</td>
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
  const { update } = useMarket();
  const last = profile.days.at(-1);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{profile.name}</h2>
        <button className="text-link" onClick={() => update({ competitor: "" })}>
          All competitors
        </button>
      </div>
      {!last ? (
        <p>No observations for this competitor in the selected window.</p>
      ) : (
        <>
          <div className="kpi-grid">
            {[
              ["Latest total", amount(last.price), last.status + " · " + last.day],
              [
                "Gap to peer mean",
                amount(last.gap, "", true),
                last.peers + " other available offers",
              ],
              [
                "Price change",
                amount(profile.change_pct, "%", true),
                "vs. previous available close",
              ],
              [
                "Average daily close",
                amount(profile.mean),
                "Low " + amount(profile.minimum) + " · High " + amount(profile.maximum),
              ],
            ].map(([label, value, note]) => (
              <div key={label} className="kpi">
                <div className="kpi-top">{label}</div>
                <div className="kpi-value flex-wrap">
                  {value}
                  {value !== "—" && label !== "Price change" && <small>{currency}</small>}
                </div>
                <div className="kpi-bottom">{note}</div>
              </div>
            ))}
          </div>
          <section className="panel mb-5">
            <div className="panel-header">
              <div>
                <h2>Daily closing prices · {currency}</h2>
                <p className="panel-subtitle">
                  Latest observation per UTC day for {profile.name}, compared with available peers
                  on those dates.
                </p>
              </div>
            </div>
            <div className="chart pr-5">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={profile.days} accessibilityLayer>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={22}
                    padding={{ left: 25, right: 28 }}
                  />
                  <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v) => amount(Number(v), " " + currency)} />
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
                    name="Other competitors"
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
  const { id, role } = useAccount();
  const { filters } = useMarket();
  const { data, error, refetch } = useQuery({
    queryKey: ["competitors", id, filters],
    queryFn: ({ signal }) => fetchCompetitors(id, filters, signal),
    retry: false,
  });
  const selected = data?.profiles.find((p) => p.name === filters.competitor);
  return (
    <>
      <PageHeading
        title="Competitors"
        description="Compare rental offers with matching dates, coverage and terms."
      >
        {role === "admin" && data && <OfferDialog terms={data.terms} />}
      </PageHeading>
      {error ? (
        <div className="panel p-5" role="alert">
          Could not load competitors.{" "}
          <button className="text-link" onClick={() => refetch()}>
            Retry
          </button>{" "}
          <Link to="/competitors" search={{}} className="text-link">
            Reset filters
          </Link>
        </div>
      ) : !data ? (
        <p role="status">Loading competitors...</p>
      ) : (
        <>
          {data.terms ? (
            <ProductFilters data={data.selection} />
          ) : (
            <div className="panel mb-5 space-y-3 p-5">
              <h2>Start tracking competitor prices</h2>
              <p className="text-sm text-muted-foreground">
                Record an offer, then reuse the same rental dates and terms to compare other
                providers.
              </p>
              <Link to="/data-sources" className="text-link">
                View data sources
              </Link>
            </div>
          )}
          {selected ? (
            <ProfileView
              profile={selected}
              currency={data.selection.currency}
              product={data.selection.product}
            />
          ) : (
            <Comparison
              profiles={data.profiles}
              currency={data.selection.currency || data.terms?.currency || "Rental total"}
            />
          )}
        </>
      )}
    </>
  );
}
