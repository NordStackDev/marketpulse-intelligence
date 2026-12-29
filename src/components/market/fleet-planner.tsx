import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fleetCopy } from "@/lib/fleet-copy";
import {
  classes,
  fleetPlan,
  marketGrowth,
  parsePlan,
  season,
  yearCurve,
  type Growth,
  type PlanInputs,
  type SeasonMonth,
} from "@/lib/fleet-plan";
import { formatNumber, formatPercent, formatPeriod, yearBefore } from "@/lib/format";
import type { Area } from "@/lib/insights";
import { useTranslation } from "@/lib/language";
import { readStored, store } from "@/lib/storage";
import type { Travel } from "@/services/travel";
import { useAccount, useMarket } from "./context";
import { useAirports } from "./integrations";
import { PageHeading } from "./shell";
import { useTravel } from "./travel";
import { ChartTooltip, Segmented } from "./trend";

const share = (value: number) => `${formatNumber(Math.round(value))}%`;

/** An empty or invalid field counts as unknown and never as zero. */
function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: number | null;
  min: number;
  max: number;
  step?: number;
  placeholder?: string;
  onChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const read = (raw: string) => {
    const parsed = raw.trim() === "" ? NaN : Number(raw);
    const whole = step === 1 ? Number.isInteger(parsed) : Number.isFinite(parsed);
    return whole && parsed >= min && parsed <= max ? parsed : null;
  };
  return (
    <Input
      id={id}
      aria-label={label}
      aria-invalid={text !== "" && read(text) === null}
      type="number"
      inputMode={min < 0 ? "text" : "decimal"}
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChange(read(event.target.value));
      }}
    />
  );
}

function Fleet({
  inputs,
  month,
  market,
  save,
}: {
  inputs: PlanInputs;
  month: string;
  market: Growth | null;
  save: (next: PlanInputs) => void;
}) {
  const tr = useTranslation();
  const copy = fleetCopy();
  const [resets, setResets] = useState(0);
  const lastYear = formatPeriod(yearBefore(month));
  const official = market?.expected ?? 0;
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{copy.input}</h2>
          <p className="panel-subtitle">{copy.inputHelp}</p>
        </div>
      </div>
      <table className="fleet-inputs">
        <thead>
          <tr>
            <th>{copy.type}</th>
            <th>{copy.now}</th>
            <th>{copy.rented(lastYear)}</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((name) => (
            <tr key={name}>
              <th scope="row">{tr(name)}</th>
              {(["cars", "rented"] as const).map((field) => (
                <td key={field}>
                  <NumberField
                    id={`${name}-${field}`}
                    label={`${tr(name)} · ${field === "cars" ? copy.now : copy.rented(lastYear)}`}
                    min={0}
                    max={100000}
                    value={inputs.classes[name][field]}
                    onChange={(value) =>
                      save({
                        ...inputs,
                        classes: {
                          ...inputs.classes,
                          [name]: { ...inputs.classes[name], [field]: value },
                        },
                      })
                    }
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fleet-options">
        <label htmlFor="target">
          {copy.target}
          <span className="flex items-center gap-3">
            <input
              id="target"
              type="range"
              min={50}
              max={100}
              step={5}
              value={inputs.target}
              onChange={(event) => save({ ...inputs, target: Number(event.target.value) })}
            />
            <strong>{share(inputs.target)}</strong>
          </span>
        </label>
        <div>
          <label htmlFor="growth">{copy.growth} (%)</label>
          <NumberField
            // Remounts when the official figure changes or the user resets, never while typing.
            key={`${resets}-${official}`}
            id="growth"
            label={copy.growth}
            min={-50}
            max={100}
            step={0.1}
            value={inputs.growth ?? official}
            placeholder={String(official)}
            onChange={(growth) => save({ ...inputs, growth })}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {copy.growthHelp}{" "}
            {inputs.growth !== null && (
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setResets(resets + 1);
                  save({ ...inputs, growth: null });
                }}
              >
                {copy.reset}
              </button>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

function Difference({ cars, need }: { cars: number | null; need: number }) {
  const copy = fleetCopy();
  if (cars === null) return <>—</>;
  const gap = Math.abs(need - cars);
  return (
    <span className={`badge ${need > cars ? "blue" : need < cars ? "amber" : ""}`}>
      {need === cars
        ? copy.same
        : need > cars
          ? copy.more(formatNumber(gap), gap === 1)
          : copy.fewer(formatNumber(gap), gap === 1)}
    </span>
  );
}

function Result({
  inputs,
  growth,
  month,
  market,
}: {
  inputs: PlanInputs;
  growth: Growth;
  month: string;
  market: Growth | null;
}) {
  const tr = useTranslation();
  const copy = fleetCopy();
  const { rows, total } = fleetPlan(inputs, growth);
  const full = rows.filter((r) => r.cars !== null && r.cars > 0 && r.rented >= r.cars);
  const range = (r: { low: number; high: number }) =>
    r.low === r.high ? formatNumber(r.low) : `${formatNumber(r.low)}–${formatNumber(r.high)}`;
  return (
    <section className="panel" aria-live="polite">
      <div className="panel-header">
        <div>
          <h2>{copy.result}</h2>
          <p className="panel-subtitle">
            {copy.resultHelp(formatPeriod(month), share(inputs.target))}
          </p>
        </div>
      </div>
      {!rows.length ? (
        <p className="fleet-empty">{copy.empty}</p>
      ) : (
        <>
          <div className="fleet-total">
            <strong>{formatNumber(total.expected)}</strong>
            <Difference cars={total.cars} need={total.expected} />
          </div>
          <div className="overflow-x-auto">
            <table className="data-table fleet-result">
              <thead>
                <tr>
                  <th>{copy.type}</th>
                  <th className="numeric">{copy.need}</th>
                  <th className="numeric">{copy.range}</th>
                  <th>{copy.action}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name}>
                    <td className="font-semibold">{tr(r.name)}</td>
                    <td className="numeric font-semibold">{formatNumber(r.expected)}</td>
                    <td className="numeric">{range(r)}</td>
                    <td>
                      <Difference cars={r.cars} need={r.expected} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {full.length > 0 && (
            <p className="notice m-4">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>{copy.full(full.map((r) => tr(r.name)).join(", "))}</span>
            </p>
          )}
        </>
      )}
      <p className="source-note">
        {market ? copy.basis(formatPercent(market.low), formatPercent(market.high)) : copy.noBasis}
        {inputs.growth !== null && " " + copy.custom}
      </p>
    </section>
  );
}

function Year({
  inputs,
  growth,
  months,
  month,
}: {
  inputs: PlanInputs;
  growth: Growth;
  months: SeasonMonth[];
  month: string;
}) {
  const copy = fleetCopy();
  const { total } = fleetPlan(inputs, growth);
  const curve = yearCurve(months, month, inputs, growth.expected);
  if (!total.rented || !curve.length) return null;
  const peak = curve.reduce((a, b) => (b.cars > a.cars ? b : a));
  const quiet = curve.reduce((a, b) => (b.cars < a.cars ? b : a));
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{copy.year}</h2>
          <p className="panel-subtitle">{copy.yearHelp}</p>
        </div>
      </div>
      {peak.cars > quiet.cars && (
        <p className="px-5 pb-4 leading-relaxed">
          {copy.gap(
            formatPeriod(peak.month),
            formatNumber(peak.cars),
            formatPeriod(quiet.month),
            formatNumber(quiet.cars),
          )}
        </p>
      )}
      <div className="chart px-4 pb-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={curve} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="month"
              tickFormatter={(v) => formatPeriod(String(v), true)}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
            />
            <YAxis
              width={42}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              domain={[0, "auto"]}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as (typeof curve)[number] | undefined;
                return active && point ? (
                  <ChartTooltip
                    title={formatPeriod(point.month)}
                    rows={[[copy.cars, formatNumber(point.cars)]]}
                  />
                ) : null;
              }}
            />
            <Bar dataKey="cars" maxBarSize={28} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {curve.map((point) => (
                <Cell
                  key={point.month}
                  fill="var(--chart-1)"
                  fillOpacity={point.month === month ? 1 : 0.35}
                />
              ))}
            </Bar>
            {total.cars !== null && (
              <ReferenceLine
                y={total.cars}
                ifOverflow="extendDomain"
                stroke="var(--muted-foreground)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={{
                  value: `${copy.today}: ${formatNumber(total.cars)}`,
                  position: "insideTopLeft",
                  offset: 6,
                  dy: -20,
                  fill: "var(--foreground)",
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function RentalMarket({ data }: { data: Travel }) {
  const copy = fleetCopy();
  const rows = data.BIL11?.rows ?? [];
  const latest = rows.at(-1);
  // 2019 is the last year before the pandemic changed rental fleets.
  const earlier = rows.find((r) => r.year === 2019) ?? rows[0];
  if (!latest || !earlier)
    return data.BIL11?.status === "loading" ? (
      <Skeleton className="panel h-60" />
    ) : (
      <p className="panel p-5 text-muted-foreground">{copy.marketMissing}</p>
    );
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{copy.market}</h2>
          <p className="panel-subtitle">
            {copy.marketHelp(latest.year, formatNumber(latest.total))}
          </p>
        </div>
      </div>
      <ul className="market-mix">
        {(["small", "medium", "large", "heavy"] as const).map((band) => (
          <li key={band}>
            <span>{copy.bands[band]}</span>
            <span className="mix-track" aria-hidden="true">
              <span style={{ width: `${latest[band]}%` }} />
            </span>
            <span>
              <strong>{share(latest[band])}</strong>
              {earlier.year !== latest.year && (
                <small>{copy.was(share(earlier[band]), earlier.year)}</small>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="source-note">
        {copy.marketNote} {copy.source}:{" "}
        <a href="https://www.statistikbanken.dk/BIL11" target="_blank" rel="noreferrer">
          Statistics Denmark, BIL11
        </a>
        .
      </p>
    </section>
  );
}

function Planner({
  area,
  months,
  month,
  market,
}: {
  area: Area;
  months: SeasonMonth[];
  month: string;
  market: Growth | null;
}) {
  const { id } = useAccount();
  const key = `fleet-plan:${id}:${area}`;
  const [inputs, setInputs] = useState(() => parsePlan(readStored(key)));
  const save = (next: PlanInputs) => {
    setInputs(next);
    store(key, JSON.stringify(next));
  };
  const official = market ?? { low: 0, expected: 0, high: 0 };
  const expected = inputs.growth ?? official.expected;
  const growth = {
    low: Math.min(official.low, expected),
    expected,
    high: Math.max(official.high, expected),
  };
  return (
    <>
      <div className="mb-5 grid items-start gap-5 xl:grid-cols-2">
        <Fleet inputs={inputs} month={month} market={market} save={save} />
        <Result inputs={inputs} growth={growth} month={month} market={market} />
      </div>
      <Year inputs={inputs} growth={growth} months={months} month={month} />
    </>
  );
}

export function FleetPlanner() {
  const tr = useTranslation();
  const copy = fleetCopy();
  const { filters, update } = useMarket();
  const travel = useTravel();
  const airports = useAirports();
  const area: Area = filters.tab === "BLL" ? "BLL" : "CPH";
  const months = season(area, new Date(), travel.data);
  const busiest = months.length
    ? months.reduce((top, m) => (m.guests > top.guests ? m : top))
    : undefined;
  const chosen = months.find((m) => m.month === filters.horizon) ?? busiest;
  const waiting =
    travel.isPending || airports.isPending || travel.data?.TURIST2.status === "loading";
  return (
    <>
      <PageHeading title={tr("Fleet Planner")} description={copy.description}>
        <Segmented
          label={copy.airport}
          options={[
            ["CPH", copy.city.CPH],
            ["BLL", copy.city.BLL],
          ]}
          value={area}
          onChange={(tab) => update({ tab }, { keepPosition: true })}
        />
      </PageHeading>
      {waiting ? (
        <div role="status" className="grid gap-5 xl:grid-cols-2">
          <Skeleton className="panel h-96" />
          <Skeleton className="panel h-96" />
        </div>
      ) : !chosen ? (
        <div role="alert" className="panel empty-state">
          <h2>{copy.unavailable}</h2>
          <button className="button" onClick={() => void travel.refetch()}>
            {tr("Retry")}
          </button>
        </div>
      ) : (
        <>
          <label className="fleet-month">
            {copy.month}
            <select
              className="native-select"
              value={chosen.month}
              onChange={(event) => update({ horizon: event.target.value }, { keepPosition: true })}
            >
              {months.map((m) => (
                <option key={m.month} value={m.month}>
                  {formatPeriod(m.month)}
                </option>
              ))}
            </select>
          </label>
          <Planner
            key={area}
            area={area}
            months={months}
            month={chosen.month}
            market={marketGrowth(area, chosen, airports.data)}
          />
          {travel.data && <RentalMarket data={travel.data} />}
        </>
      )}
    </>
  );
}
