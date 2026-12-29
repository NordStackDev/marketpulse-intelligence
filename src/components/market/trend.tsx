import { useTranslation } from "@/lib/language";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatCompact, formatNumber, formatPercent, formatPeriod, yearBefore } from "@/lib/format";

export type Point = { period: string; value: number; change: number | null };

export function SectionTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          className={value === key ? "selected" : ""}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function ChangeBadge({ value }: { value: number | null }) {
  const tr = useTranslation();

  if (value === null) return <span className="badge">{tr("No comparison")}</span>;
  return (
    <span className={`badge ${value > 0 ? "green" : value < 0 ? "red" : ""}`}>
      {value > 0 ? <ArrowUp /> : value < 0 ? <ArrowDown /> : null}
      {formatPercent(value)}
    </span>
  );
}

export function ChartTooltip({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="chart-tooltip">
      <strong>{title}</strong>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** One place on its own scale, so a small airport stays readable beside a large one. */
export function TrendCard({
  title,
  unit,
  span,
  color,
  points,
}: {
  title: string;
  unit: string;
  span: "month" | "quarter" | "year";
  color: string;
  points: Point[];
}) {
  const tr = useTranslation();

  const last = points.at(-1);
  if (!last) return null;
  const compared = yearBefore(last.period);
  const busiest = points.reduce((top, point) => (point.value > top.value ? point : top));
  return (
    <article className="trend-card">
      <div className="flex items-center justify-between gap-2">
        <h3>
          <span className="trend-key" style={{ background: color }} />
          {tr(title)}
        </h3>
        <span className="text-xs text-muted-foreground">{formatPeriod(last.period)}</span>
      </div>
      <div className="trend-value">
        {formatCompact(last.value)} <small>{tr(unit)}</small>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <ChangeBadge value={last.change} /> {tr("vs.")} {formatPeriod(compared)}
      </div>
      <div
        className="trend-chart"
        role="img"
        aria-label={`${tr(title)}, ${tr(unit)} ${tr("per")} ${tr(span)}. ${tr("Busiest")}: ${formatPeriod(busiest.period)}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="period"
              tickFormatter={(v) => formatPeriod(String(v), true)}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={10}
            />
            <YAxis
              width={42}
              tickCount={4}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => formatCompact(Number(v))}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as Point | undefined;
                return active && point ? (
                  <ChartTooltip
                    title={formatPeriod(point.period)}
                    rows={[
                      [tr(unit), formatNumber(point.value)],
                      [tr("vs. year before"), formatPercent(point.change)],
                    ]}
                  />
                ) : null;
              }}
            />
            <Bar dataKey="value" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {points.map((point) => (
                <Cell
                  key={point.period}
                  fill={color}
                  fillOpacity={point === last ? 1 : point.period === compared ? 0.65 : 0.32}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="trend-note">
        {tr("Busiest")} {tr(span)} {tr("shown:")} <strong>{formatPeriod(busiest.period)}</strong> ·{" "}
        {formatCompact(busiest.value)}
      </p>
    </article>
  );
}

/** The exact figures behind a pair of trend cards. */
export function TrendTable({ columns }: { columns: { title: string; points: Point[] }[] }) {
  const tr = useTranslation();

  return (
    <details className="figures">
      <summary>{tr("Show all figures")}</summary>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>{tr("Period")}</th>
              {columns.map((c) => [
                <th key={c.title} className="numeric">
                  {tr(c.title)}
                </th>,
                <th key={c.title + "change"} className="numeric">
                  {tr("vs. year before")}
                </th>,
              ])}
            </tr>
          </thead>
          <tbody>
            {columns[0]!.points
              .map((point, index) => (
                <tr key={point.period}>
                  <td>{formatPeriod(point.period)}</td>
                  {columns.map((c) => [
                    <td key={c.title} className="numeric">
                      {formatNumber(c.points[index]!.value)}
                    </td>,
                    <td key={c.title + "change"} className="numeric">
                      {formatPercent(c.points[index]!.change)}
                    </td>,
                  ])}
                </tr>
              ))
              .reverse()}
          </tbody>
        </table>
      </div>
    </details>
  );
}
