import { useAccount, useMarket } from "./context";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDown, ArrowUp, ChartLine, Car } from "lucide-react";
import { fetchOverview, type Overview } from "@/services/market";
import { GlobalFilters, PageHeading } from "./shell";

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const format = (value: number | null) => (value === null ? "—" : number.format(value));

function PriceChart({ data }: { data: Overview }) {
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>Price history</h2>
          <p className="panel-subtitle">Daily mean of available offers · {data.currency}</p>
        </div>
        <span className="badge blue">{data.as_of}</span>
      </div>
      <div className="chart pr-5">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.series} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              minTickGap={26}
              padding={{ left: 15, right: 35 }}
            />
            <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => [format(Number(value)), data.currency]} />
            <Line
              dataKey="price"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={{ r: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
function PriceTable({ data }: { data: Overview }) {
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <h2>Competitor prices</h2>
        <span className="badge">{data.currency}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Competitor</th>
              <th>Availability</th>
              <th>Price</th>
              <th>vs. selected mean</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.name}>
                <td className="font-semibold">{r.name}</td>
                <td>
                  <span className="badge">{r.status}</span>
                </td>
                <td>{format(r.price)}</td>
                <td>{format(r.difference)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function Metrics({ data }: { data: Overview }) {
  return (
    <div className="kpi-grid">
      {(
        [
          ["Average price", data.mean, ChartLine],
          ["Lowest offer", data.minimum, ArrowDown],
          ["Highest offer", data.maximum, ArrowUp],
          ["Availability", data.availability, Car],
        ] as const
      ).map(([label, value, Icon]) => (
        <div className="kpi" key={label}>
          <div className="kpi-top">
            {label}
            <Icon />
          </div>
          <div className="kpi-value flex-wrap">
            {format(value)} <small>{label === "Availability" ? "%" : data.currency}</small>
          </div>
          <div className="kpi-bottom">Selected offers · {data.as_of}</div>
        </div>
      ))}
    </div>
  );
}
export function Monitor({ title }: { title: string }) {
  const account = useAccount();
  const { filters, update } = useMarket();
  const { data, isError, refetch } = useQuery({
    queryKey: ["overview", account.id, filters],
    queryFn: ({ signal }) => fetchOverview(filters, signal, account.id),
    retry: false,
  });
  return (
    <>
      <PageHeading
        title={title}
        description="Imported rental totals for matching dates and terms. Dates in UTC."
      />
      {isError ? (
        <div role="alert" className="panel p-5">
          Could not load market data.{" "}
          <button className="text-link" onClick={() => refetch()}>
            Retry
          </button>{" "}
          <a className="text-link" href="?">
            Reset filters
          </a>
        </div>
      ) : !data ? (
        <p role="status">Loading prices…</p>
      ) : !data.locations.length ? (
        <div className="panel p-6 space-y-3">
          <h2>No price observations yet</h2>
          <p className="text-sm text-muted-foreground">
            Import your first rental offers to compare competitor prices and follow changes over
            time.
          </p>
          <Link className="text-link" to="/data-sources">
            {account.role === "admin" ? "Import prices from CSV" : "View data sources"}
          </Link>
        </div>
      ) : (
        <>
          <>
            <GlobalFilters data={data} />
            <label className="mb-5 block text-xs">
              Rental product
              <select
                className="mt-2 block w-full rounded-md border bg-card p-3"
                value={data.product}
                onChange={(e) => update({ product: e.target.value, competitor: "" })}
              >
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </>
          {!data.series.length ? (
            <p role="status">No matching observations.</p>
          ) : (
            <>
              <Metrics data={data} />
              {title === "Overview" ? (
                <>
                  <PriceChart data={data} />
                  <PriceTable data={data} />
                </>
              ) : (
                <>
                  <PriceTable data={data} />
                  <PriceChart data={data} />
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
