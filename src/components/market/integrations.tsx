import { useTranslation } from "@/lib/language";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMarket, useAccount } from "./context";
import { TravelStatus } from "./travel";
import { TableSkeleton } from "./loading";
import { Segmented, TrendCard, TrendTable } from "./trend";
import { formatTime } from "@/lib/format";
import { check, providers, fetchAirports } from "@/services/integrations";

export function useAirports() {
  const { id } = useAccount();
  return useQuery({
    queryKey: ["airports", id],
    queryFn: ({ signal }) => fetchAirports(id, signal),
    retry: false,
    staleTime: 60000,
    refetchInterval: 300000,
  });
}
const airports = [
  { code: "CPH", title: "Copenhagen (CPH)", color: "var(--chart-1)" },
  { code: "BLL", title: "Billund (BLL)", color: "var(--chart-3)" },
] as const;

export function AirportTrends() {
  const tr = useTranslation();

  const { filters, update } = useMarket();
  const { data, isError, error, refetch } = useAirports();
  const annual = filters.metric === "arrivals";
  const values = (annual ? data?.arrivals : data?.departures)?.slice(annual ? -10 : -12);
  const columns = airports.map(({ code, ...airport }) => ({
    ...airport,
    points: (values ?? []).map((row) => ({
      period: row.period,
      value: row[code],
      change: row[`${code}_change`],
    })),
  }));
  return (
    <section className="panel mb-5">
      <div className="panel-header flex-wrap">
        <div>
          <h2>{tr("Airport passengers")}</h2>
          <p className="panel-subtitle">
            {annual ? tr("Arriving passengers per year") : tr("Departing passengers per quarter")}{" "}
            {tr("· Each chart has its own scale")}
          </p>
        </div>
        <Segmented
          label={tr("Airport figures")}
          options={[
            ["departures", tr("By quarter")],
            ["arrivals", tr("By year")],
          ]}
          value={annual ? "arrivals" : "departures"}
          onChange={(metric) => update({ metric }, { keepPosition: true })}
        />
      </div>
      {!data || !values ? (
        isError ? (
          <div className="panel-body text-sm" role="alert">
            {error?.message === "The selected API does not include this integration."
              ? tr(error.message)
              : tr("Airport statistics unavailable.")}{" "}
            <button className="text-primary" onClick={() => refetch()}>
              {tr("Retry")}
            </button>
          </div>
        ) : (
          <TableSkeleton rows={5} />
        )
      ) : (
        <>
          {(data.stale || isError) && (
            <p className="panel-body text-sm" role="alert">
              {tr("Refresh failed. Showing the last successful update.")}
            </p>
          )}
          <div className="trend-grid">
            {columns.map((column) => (
              <TrendCard
                key={column.title}
                {...column}
                unit="passengers"
                span={annual ? "year" : "quarter"}
              />
            ))}
          </div>
          <TrendTable columns={columns} />
          <p className="source-note">
            {tr(
              "Quarters count everyone departing. Years count arrivals without transfer passengers, so the two do not add up. Source:",
            )}{" "}
            <a
              href={"https://www.statistikbanken.dk/" + (annual ? "FLYV31" : "FLYV91")}
              target="_blank"
              rel="noreferrer"
            >
              {tr("Statistics Denmark,")} {annual ? "FLYV31" : "FLYV91"}
            </a>
            {tr(", rounded to thousands. Updated")} {formatTime(data.synced_at)} {tr("UTC.")}
          </p>
        </>
      )}
    </section>
  );
}

function Provider({ name, enabled }: { name: "avis" | "hq"; enabled: boolean }) {
  const tr = useTranslation();

  const { id } = useAccount();
  const test = useMutation({ mutationFn: () => check(id, name), retry: false });
  const hq = name === "hq";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
      <div>
        <h3 className="font-semibold">{hq ? "HQ Rental Software" : "Avis Budget Group"}</h3>
        <p className="text-xs text-muted-foreground">
          {hq
            ? tr("Read-only location check · PRO or Enterprise account")
            : tr("Sandbox location check · Requires approved developer access")}
        </p>
        {test.isSuccess && <p role="status">{tr(test.data.message)}</p>}
        {test.isError && (
          <p role="alert">{tr("Connection failed. Verify access and server configuration.")}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge">
          {!enabled
            ? tr("Not configured")
            : test.isSuccess
              ? tr("Verified")
              : test.isError
                ? tr("Failed")
                : tr("Configured")}
        </span>
        {enabled ? (
          <button className="button" disabled={test.isPending} onClick={() => test.mutate()}>
            {test.isPending ? tr("Checking…") : tr("Test connection")}
          </button>
        ) : (
          <a
            className="button"
            href={
              hq
                ? "https://api-docs.hqrentalsoftware.com/"
                : "https://developer.avis.com/getting-started"
            }
            target="_blank"
            rel="noreferrer"
          >
            {tr("Access guide ↗")}
          </a>
        )}
      </div>
    </div>
  );
}

export function IntegrationCenter() {
  const tr = useTranslation();

  const { id, role } = useAccount();
  const airports = useAirports();
  const access = useQuery({
    queryKey: ["providers", id],
    queryFn: ({ signal }) => providers(id, signal),
    enabled: role === "admin",
    retry: false,
  });
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("API connections")}</h2>
          <p className="panel-subtitle">
            {tr("Automatic public statistics and private provider access")}
          </p>
        </div>
      </div>
      <div className="panel-body text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h3 className="font-semibold">{tr("Statistics Denmark")}</h3>
            <p className="text-xs text-muted-foreground">
              {tr("Airport traffic · Every six hours while the API runs")}
              {airports.data
                ? tr(" · Last sync ") + formatTime(airports.data.synced_at) + " UTC"
                : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge">
              {airports.isError
                ? tr("Unavailable")
                : airports.data?.stale
                  ? tr("Stale")
                  : airports.data
                    ? tr("Connected")
                    : tr("Checking…")}
            </span>
            <Link className="button" to="/market-intelligence">
              {tr("View trends")}
            </Link>
          </div>
        </div>
        <TravelStatus />
        {role === "admin" &&
          (access.isError ? (
            <p role="alert">{tr("Provider status unavailable. Check the API version.")}</p>
          ) : !access.data ? (
            <TableSkeleton rows={2} />
          ) : (
            <>
              <Provider name="hq" enabled={access.data.hq} />
              <Provider name="avis" enabled={access.data.avis} />
              <p className="text-xs text-muted-foreground">
                {tr(
                  "Credentials stay on the server. Connection tests do not import bookings or prices.",
                )}
              </p>
            </>
          ))}
      </div>
    </section>
  );
}
