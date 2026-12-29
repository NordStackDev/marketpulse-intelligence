import { useTranslation } from "@/lib/language";
import { createFileRoute } from "@tanstack/react-router";
import { IntegrationCenter } from "@/components/market/integrations";
import { RentalImport } from "@/components/market/rental-import";
import { Feeds } from "@/components/market/feeds";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "@/components/market/context";
import { PageHeading } from "@/components/market/shell";
import { filterSearch, pageHead } from "@/lib/market-data";
import { fetchRuns } from "@/services/market";
import { TableSkeleton } from "@/components/market/loading";
import { StatusBadge } from "@/components/market/table";
import { formatTime } from "@/lib/format";
import { CsvImport } from "@/components/market/csv-import";

export const Route = createFileRoute("/data-sources")({
  validateSearch: filterSearch,
  head: () => pageHead("Data Sources"),
  component: Sources,
});
function Sources() {
  const tr = useTranslation();

  const cache = useQueryClient();
  const { id, role } = useAccount();
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ["runs", id],
    queryFn: ({ signal }) => fetchRuns(id, signal),
    retry: false,
  });
  return (
    <>
      <PageHeading
        title={tr("Data Sources")}
        description={tr("Import booking and fleet totals or monitor external prices.")}
      >
        <button
          className="button"
          disabled={isFetching}
          onClick={() => {
            void refetch();
            void cache.invalidateQueries({ queryKey: ["travel", id] });
            void cache.invalidateQueries({ queryKey: ["airports", id] });
            void cache.invalidateQueries({ queryKey: ["providers", id] });
            void cache.invalidateQueries({ queryKey: ["feeds", id] });
          }}
        >
          {tr("Refresh")}
        </button>
      </PageHeading>
      <IntegrationCenter key={id} />
      {role === "admin" && <RentalImport key={id} />}
      <Feeds />
      {role === "admin" ? (
        <CsvImport />
      ) : (
        <p className="mb-5 text-sm text-muted-foreground">
          {tr("Only organization administrators can import prices.")}
        </p>
      )}
      <section className="panel">
        <div className="panel-header">
          <h2>{tr("Price import history")}</h2>
        </div>
        {isError ? (
          <p role="alert" className="panel-body">
            {tr("Could not load imports. Refresh to retry.")}
          </p>
        ) : !data ? (
          <div role="status">
            <span className="sr-only">{tr("Loading imports…")}</span>
            <TableSkeleton rows={3} />
          </div>
        ) : !data.length ? (
          <p className="panel-body">{tr("No imports yet.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr("Started (UTC)")}</th>
                  <th>{tr("Source")}</th>
                  <th>{tr("Status")}</th>
                  <th>{tr("New observations")}</th>
                  <th>{tr("Duplicates")}</th>
                  <th>{tr("Issue")}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td>{formatTime(r.started_at)}</td>
                    <td>{tr(r.source)}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>{r.inserted ?? "—"}</td>
                    <td>{r.duplicates ?? "—"}</td>
                    <td>{r.issue ? tr(r.issue) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
