import { useTranslation } from "@/lib/language";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatChange, formatDay, formatNumber, formatPercent, formatShortDay } from "@/lib/format";
import type { Overview } from "@/services/market";
import { ChartTooltip } from "./trend";

type Day = NonNullable<Overview["daily"]>[number];

function SpreadChart({ daily, currency }: { daily: Day[]; currency: string }) {
  const tr = useTranslation();

  return (
    <section className="panel mb-5">
      <div className="panel-header flex-wrap">
        <div>
          <h2>{tr("How prices have moved")}</h2>
          <p className="panel-subtitle">
            {tr("Available offers each day ·")} {currency}
          </p>
        </div>
        <ul className="chart-key">
          <li>
            <span className="key-line" /> {tr("Median")}
          </li>
          <li>
            <span className="key-band" /> {tr("Lowest to highest")}
          </li>
        </ul>
      </div>
      <div className="chart large pr-5">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={daily}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDay}
              tickLine={false}
              axisLine={false}
              minTickGap={26}
              padding={{ left: 15, right: 25 }}
            />
            <YAxis
              domain={["auto", "auto"]}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => formatNumber(Number(v))}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)" }}
              content={({ active, payload }) => {
                const day = payload?.[0]?.payload as Day | undefined;
                return active && day ? (
                  <ChartTooltip
                    title={formatDay(day.date)}
                    rows={[
                      [tr("Highest"), formatNumber(day.maximum)],
                      [tr("Median"), formatNumber(day.median)],
                      [tr("Lowest"), formatNumber(day.minimum)],
                      [tr("Available"), `${day.available} ${tr("of")} ${day.observed}`],
                    ]}
                  />
                ) : null;
              }}
            />
            <Area
              dataKey={(day: Day) => (day.minimum === null ? null : [day.minimum, day.maximum])}
              name={tr("Lowest to highest")}
              stroke="none"
              fill="var(--primary)"
              fillOpacity={0.14}
              activeDot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="median"
              name={tr("Median")}
              stroke="var(--primary)"
              strokeWidth={2}
              dot={daily.length === 1 ? { r: 4 } : false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="figures">
        <summary>{tr("Show daily figures")}</summary>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{tr("Date (UTC)")}</th>
                <th>{tr("Available offers")}</th>
                <th className="numeric">{tr("Lowest")}</th>
                <th className="numeric">{tr("Median")}</th>
                <th className="numeric">{tr("Highest")}</th>
                <th className="numeric">{tr("Change")}</th>
              </tr>
            </thead>
            <tbody>
              {daily
                .map((day) => (
                  <tr key={day.date}>
                    <td>{formatDay(day.date)}</td>
                    <td>
                      {day.available} {tr("of")} {day.observed}
                      {day.incomplete > 0 && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {day.incomplete} {tr("unknown")}
                        </span>
                      )}
                    </td>
                    <td className="numeric">{formatNumber(day.minimum)}</td>
                    <td className="numeric font-semibold">{formatNumber(day.median)}</td>
                    <td className="numeric">{formatNumber(day.maximum)}</td>
                    <td className="numeric">{formatPercent(day.matched_change)}</td>
                  </tr>
                ))
                .reverse()}
            </tbody>
          </table>
        </div>
        <p className="panel-body pt-3 text-xs text-muted-foreground">
          {tr("Change compares only competitors with an available offer on both days.")}
        </p>
      </details>
    </section>
  );
}

export function PriceSpread({ data }: { data: Overview }) {
  const tr = useTranslation();

  const last = data.daily?.at(-1);
  const previous = data.daily?.at(-2);
  const range = data.minimum === null || data.maximum === null ? null : data.maximum - data.minimum;
  const cards = [
    {
      label: tr("Typical price"),
      value: formatNumber(data.median),
      unit: data.median !== null && data.currency,
      note: tr("Median. Half of the offers cost less."),
    },
    {
      label: tr("Cheapest to most expensive"),
      value: formatNumber(range),
      unit: range !== null && data.currency,
      note:
        range === null
          ? tr("No available offers")
          : `${tr("From")} ${formatNumber(data.minimum)} ${tr("to")} ${formatNumber(data.maximum)}`,
    },
    {
      label: tr("Spread around the average"),
      value: data.volatility === null ? "—" : "±" + formatPercent(data.volatility).slice(1),
      unit: false,
      note:
        data.deviation === null
          ? tr("No available offers")
          : `${tr("Standard deviation")}, ${formatNumber(Math.round(data.deviation))} ${data.currency}`,
    },
    {
      label: previous ? `${tr("Change since")} ${formatShortDay(previous.date)}` : tr("Change"),
      value:
        last?.matched_change == null
          ? "—"
          : formatChange(Math.round(last.matched_change * 10) / 10, "%"),
      unit: false,
      note: last?.matched
        ? tr("Average for the {count} competitors seen both days", last.matched)
        : tr("Needs the same competitor on two days"),
    },
  ];
  return (
    <>
      <div className="kpi-grid">
        {cards.map((card) => (
          <div key={card.label} className="kpi">
            <div className="kpi-top">{card.label}</div>
            <div className="kpi-value flex-wrap">
              {card.value}
              {card.unit && <small>{card.unit}</small>}
            </div>
            <div className="kpi-bottom">{card.note}</div>
          </div>
        ))}
      </div>
      {data.daily && last && <SpreadChart daily={data.daily} currency={data.currency} />}
    </>
  );
}
