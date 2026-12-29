import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "@/components/market/context";
import { PageHeading } from "@/components/market/shell";
import { filterSearch, pageHead } from "@/lib/market-data";
import { fetchRuns } from "@/services/market";
import { CsvImport } from "@/components/market/csv-import";

export const Route = createFileRoute("/data-sources")({
  validateSearch: filterSearch,
  head: () => pageHead("Data Sources"),
  component: Sources,
});
const timestamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});
function Sources() {
  const { id, role } = useAccount();
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ["runs", id],
    queryFn: ({ signal }) => fetchRuns(id, signal),
    retry: false,
  });
  return (
    <>
      <PageHeading
        title="Data Sources"
        description="Collect rental prices and review the latest 25 imports."
      >
        <button className="text-link" disabled={isFetching} onClick={() => refetch()}>
          Refresh
        </button>
      </PageHeading>
      {role === "admin" ? (
        <CsvImport />
      ) : (
        <p className="mb-5 text-sm text-muted-foreground">
          Only organization administrators can import prices.
        </p>
      )}
      <section className="panel">
        <div className="panel-header">
          <h2>Import history</h2>
        </div>
        {isError ? (
          <p role="alert" className="panel-body">
            Could not load imports. Refresh to retry.
          </p>
        ) : !data ? (
          <p className="panel-body" role="status">
            Loading imports…
          </p>
        ) : !data.length ? (
          <p className="panel-body">No imports yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Started (UTC)</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>New observations</th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td>{timestamp.format(new Date(r.started_at))}</td>
                    <td>{r.source}</td>
                    <td>
                      <span className="badge">{r.status}</span>
                    </td>
                    <td>{r.inserted ?? "—"}</td>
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
