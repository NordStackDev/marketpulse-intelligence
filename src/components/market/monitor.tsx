import { translate, useTranslation } from "@/lib/language";
import { useAccount, useMarket } from "./context";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
import { ArrowDown, ArrowUp, ChartLine, Car, FileSpreadsheet } from "lucide-react";
import { fetchOverview, marketParams, type Overview } from "@/services/market";
import {
  describeProducts,
  formatChange,
  formatDay,
  formatNumber,
  formatShortDay,
} from "@/lib/format";
import { TourismTrends, Upcoming } from "./travel";
import { Briefing } from "./briefing";
import { PriceSpread } from "./price-spread";
import { SectionTitle } from "./trend";
import { AirportTrends } from "./integrations";
import { DashboardSkeleton } from "./loading";
import { GlobalFilters, PageHeading, shown } from "./shell";
import { SortHeader, StatusBadge, useSort } from "./table";

function PriceChart({ data }: { data: Overview }) {
  const tr = useTranslation();

  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("Price history")}</h2>
          <p className="panel-subtitle">
            {tr("Daily mean of available offers ·")} {data.currency}
          </p>
        </div>
        <span className="badge blue">{formatDay(data.as_of)}</span>
      </div>
      <div className="chart pr-5">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.series} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDay}
              tickLine={false}
              axisLine={false}
              minTickGap={26}
              padding={{ left: 15, right: 35 }}
            />
            <YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              labelFormatter={(label) => formatDay(String(label))}
              formatter={(value) => [formatNumber(Number(value)), data.currency]}
            />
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
  const tr = useTranslation();

  const { sorted, sort } = useSort(
    data.rows,
    { name: (r) => r.name, status: (r) => r.status, price: (r) => r.price },
    "price",
  );
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <h2>{tr("Competitor prices")}</h2>
        <span className="badge">{data.currency}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortHeader column="name" label={tr("Competitor")} sort={sort} />
              <SortHeader column="status" label={tr("Availability")} sort={sort} />
              <SortHeader column="price" label={tr("Price")} sort={sort} numeric />
              <th className="numeric">{tr("vs. selected mean")}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.name}>
                <td className="font-semibold">{r.name}</td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td className="numeric font-semibold">{formatNumber(r.price)}</td>
                <td className="numeric">{formatChange(r.difference)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Names who has a price, so the cards answer "who is cheapest" without the table. */
function suppliers(data: Overview, price: number | null) {
  const names = data.rows
    .filter((r) => r.status === "available" && r.price !== null && r.price === price)
    .map((r) => r.name);
  if (!names.length) return translate("No available offers");
  return names.length > 2
    ? `${names[0]} ${translate("and")} ${names.length - 1} ${translate("others")}`
    : names.join(" " + translate("and") + " ");
}

export function Metrics({ data }: { data: Overview }) {
  const tr = useTranslation();

  // Compares the same suppliers on both days, so a missing offer never looks like a price change.
  const change = data.daily?.at(-1)?.matched_change;
  const known = data.rows.filter((r) => r.status === "available" || r.status === "unavailable");
  const available = known.filter((r) => r.status === "available").length;
  const cards = [
    {
      label: tr("Average price"),
      value: data.mean,
      icon: ChartLine,
      note:
        change == null ? (
          tr("No earlier day to compare")
        ) : (
          <>
            <span className="badge blue">
              {change > 0 ? <ArrowUp /> : change < 0 ? <ArrowDown /> : null}
              {formatChange(change, "%")}
            </span>
            {tr("vs. previous observed day")}
          </>
        ),
    },
    {
      label: tr("Lowest offer"),
      value: data.minimum,
      icon: ArrowDown,
      note: <strong>{suppliers(data, data.minimum)}</strong>,
    },
    {
      label: tr("Highest offer"),
      value: data.maximum,
      icon: ArrowUp,
      note: <strong>{suppliers(data, data.maximum)}</strong>,
    },
    {
      label: tr("Availability"),
      value: data.availability,
      icon: Car,
      note: `${available} ${tr("of")} ${known.length} ${tr("with a car available")}`,
    },
  ];
  return (
    <div className="kpi-grid">
      {cards.map(({ label, value, icon: Icon, note }) => (
        <div className="kpi" key={label}>
          <div className="kpi-top">
            {label}
            <Icon />
          </div>
          <div className="kpi-value flex-wrap">
            {formatNumber(value)}
            {value !== null && <small>{label === tr("Availability") ? "%" : data.currency}</small>}
          </div>
          <div className="kpi-bottom flex-wrap">{note}</div>
        </div>
      ))}
    </div>
  );
}
export function ProductFilters({ data }: { data: Overview }) {
  const tr = useTranslation();

  const { filters, update } = useMarket();
  const products = describeProducts(data.products);
  const value = shown(
    filters.product,
    products.map((p) => p.id),
    data.product,
  );
  const terms = products.find((p) => p.id === value)?.terms ?? [];
  return (
    <>
      <GlobalFilters data={data} />
      <div className="rental-period">
        <label>
          {tr("Rental period")}
          <select
            className="native-select"
            value={value}
            onChange={(e) => update({ product: e.target.value, competitor: "" })}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {terms.length > 0 && (
          <ul aria-label={tr("Rental terms")}>
            {terms.map((term, index) => (
              <li key={index} className="badge">
                {term}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function Monitor({ intelligence = false }: { intelligence?: boolean }) {
  const tr = useTranslation();

  const account = useAccount();
  const { filters } = useMarket();
  const { data, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ["overview", account.id, marketParams(filters).toString()],
    queryFn: ({ signal }) => fetchOverview(filters, signal, account.id),
    placeholderData: keepPreviousData,
    retry: false,
  });
  return (
    <>
      <PageHeading
        title={intelligence ? tr("Market Intelligence") : tr("Overview")}
        description={
          intelligence
            ? tr(
                "See how many people are travelling, what is coming up and where rental prices stand.",
              )
            : tr("Imported rental totals for matching dates and terms. Dates in UTC.")
        }
      />
      {intelligence && (
        <>
          <Briefing prices={data} pricesPending={!data && !isError} />
          <SectionTitle title={tr("Travel demand")}>
            {tr(
              "More travellers usually means more potential renters. These figures cover everyone, not only people who rent a car.",
            )}
          </SectionTitle>
          <AirportTrends />
          <TourismTrends />
          <SectionTitle title={tr("Coming up")}>
            {tr("Weather and long weekends to plan around.")}
          </SectionTitle>
          <Upcoming />
          <SectionTitle title={tr("Rental prices")}>
            {tr("Offers with the same dates and terms. The filters apply to this section only.")}
          </SectionTitle>
        </>
      )}
      {isError ? (
        <div role="alert" className="panel empty-state">
          <h2>{tr("Could not load market data")}</h2>
          <p>{tr("Check your connection, or reset the filters if you followed an old link.")}</p>
          <div className="flex gap-2">
            <button className="button primary" onClick={() => refetch()}>
              {tr("Retry")}
            </button>
            <a className="button" href="?">
              {tr("Reset filters")}
            </a>
          </div>
        </div>
      ) : !data ? (
        <DashboardSkeleton />
      ) : !data.locations.length ? (
        <div className="panel empty-state">
          <span className="insight-icon">
            <FileSpreadsheet size={16} />
          </span>
          <h2>{tr("No price observations yet")}</h2>
          <p>
            {tr(
              "Import your first rental offers to compare competitor prices and follow changes over time.",
            )}
          </p>
          <Link className="button primary" to="/data-sources">
            {account.role === "admin" ? tr("Import prices from CSV") : tr("View data sources")}
          </Link>
        </div>
      ) : (
        <>
          <ProductFilters data={data} />
          {!data.series.length ? (
            <div role="status" className="panel empty-state">
              <h2>{tr("No matching observations")}</h2>
              <p>{tr("Try another product, competitor or date range.")}</p>
            </div>
          ) : (
            <div className={isPlaceholderData ? "refreshing" : ""} aria-busy={isPlaceholderData}>
              {intelligence ? (
                <PriceSpread data={data} />
              ) : (
                <>
                  <Metrics data={data} />
                  <PriceChart data={data} />
                  <PriceTable data={data} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
