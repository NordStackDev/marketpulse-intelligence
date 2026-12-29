import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  commitCsv,
  fetchOptions,
  previewCsv,
  type Options,
  type Preview,
} from "@/services/imports";
import { useAccount } from "./context";

const stamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function Review({ data }: { data: Preview }) {
  return (
    <>
      <div
        role="status"
        className="flex flex-wrap gap-x-6 gap-y-2 rounded-md bg-background px-4 py-3 text-xs"
      >
        <span>{data.rows} rows</span>
        <strong className="text-primary">{data.new} new</strong>
        <span>{data.duplicates} duplicates</span>
        <span className={data.invalid ? "font-semibold text-destructive" : ""}>
          {data.invalid} invalid
        </span>
      </div>
      {data.invalid > 0 ? (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-destructive/25 p-4 text-xs leading-5"
        >
          <strong>Correct the file and upload it again. Nothing has been saved.</strong>
          <ul>
            {data.issues.map((issue) => (
              <li key={issue.line}>
                Line {issue.line} · {issue.message}
              </li>
            ))}
          </ul>
          {data.invalid > data.issues.length && (
            <p>Showing the first {data.issues.length} errors.</p>
          )}
        </div>
      ) : data.new === 0 ? (
        <p>All observations are already in your price history.</p>
      ) : null}
      {data.sample.length > 0 && (
        <div className="overflow-x-auto">
          <table className="data-table">
            <caption className="pb-2 text-left text-xs text-muted-foreground">
              First {data.sample.length} new observations · UTC
            </caption>
            <thead>
              <tr>
                {["Competitor", "Observed", "Pickup", "Return", "Category", "Total", "Status"].map(
                  (t) => (
                    <th key={t}>{t}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {data.sample.map((row, index) => (
                <tr key={index}>
                  <td className="font-semibold">{row.competitor}</td>
                  <td>{stamp.format(new Date(row.observed_at))}</td>
                  <td>
                    {row.location}
                    <br />
                    {stamp.format(new Date(row.pickup))}
                  </td>
                  <td>
                    {row.return_location}
                    <br />
                    {stamp.format(new Date(row.dropoff))}
                  </td>
                  <td>{row.category}</td>
                  <td>{row.total === null ? "—" : row.total + " " + row.currency}</td>
                  <td>{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function FileReview({ file, reset }: { file: File; reset: () => void }) {
  const { id, name } = useAccount();
  const client = useQueryClient();
  const preview = useQuery({
    queryKey: ["csv-preview", id, file.name, file.lastModified, file.size],
    queryFn: ({ signal }) => previewCsv(id, file, signal),
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const commit = useMutation({
    mutationFn: (expected: number) => commitCsv(id, file, expected),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["runs", id] });
      void client.invalidateQueries({ queryKey: ["competitors", id] });
      void client.invalidateQueries({ queryKey: ["history", id] });
      void client.invalidateQueries({ queryKey: ["overview", id] });
    },
  });
  const data = preview.data;
  if (commit.data)
    return (
      <div className="space-y-3">
        <p role="status" className="flex items-center gap-2">
          <CheckCircle2 className="text-positive" size={18} />
          {commit.data.inserted} new observations saved to {name}. Skipped {commit.data.duplicates}{" "}
          duplicates.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link className="text-link" to="/">
            View dashboard
          </Link>
          <button className="text-link" onClick={reset}>
            Import another file
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="break-all font-medium">{file.name}</span>
        <button className="text-link" disabled={commit.isPending} onClick={reset}>
          Remove file
        </button>
      </div>
      {preview.isFetching ? (
        <p role="status">Checking prices and rental conditions…</p>
      ) : preview.error ? (
        <p role="alert">{preview.error.message}</p>
      ) : (
        data && <Review data={data} />
      )}
      {commit.error && (
        <p role="alert">{commit.error.message} Check the import history before retrying.</p>
      )}
      {preview.error || commit.error ? (
        <Button
          variant="outline"
          disabled={preview.isFetching}
          onClick={() => {
            commit.reset();
            void preview.refetch();
          }}
        >
          Review again
        </Button>
      ) : (
        data &&
        !data.invalid &&
        data.new > 0 &&
        !preview.isFetching && (
          <div className="flex flex-wrap items-center gap-4">
            <Button disabled={commit.isPending} onClick={() => commit.mutate(data.new)}>
              <Upload />
              {commit.isPending
                ? "Importing…"
                : "Import " +
                  data.new +
                  " new " +
                  (data.new === 1 ? "observation" : "observations")}
            </Button>
            <span className="text-xs text-muted-foreground">
              Save to {name}. Price history is permanent.
            </span>
          </div>
        )
      )}
    </>
  );
}

function UploadForm({ options }: { options: Options }) {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const template =
    "data:text/csv;charset=utf-8," + encodeURIComponent(options.columns.join(",") + "\r\n");
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary" size={16} /> Import rental prices
          </h2>
          <p className="panel-subtitle">
            Review your offers before saving. Existing prices are never overwritten.
          </p>
        </div>
        <a className="text-link" href={template} download="marketpulse-prices.csv">
          <Download /> Download CSV template
        </a>
      </div>
      <details className="rounded-md border p-3 text-xs leading-6">
        <summary className="cursor-pointer font-medium">File format and accepted values</summary>
        <p>
          Use comma-separated UTF-8 with the template headers. Use ISO dates with a time and UTC
          offset, such as 2027-01-08T10:00:00+01:00.
        </p>
        <p>Locations · {options.locations.join(", ")}</p>
        <p>Competitors · {options.competitors.join(", ")}</p>
        <p>Categories · {options.categories.join(", ")}</p>
        <p>
          Rental length · {options.rental_days} days (24 hours each). Pickup must follow observation
          by at most {options.pickup_horizon} days.
        </p>
        <p>
          Use available with a total in {options.currency} (decimal point), or unavailable, unknown
          or failed with a blank total.
        </p>
        <p>
          Use true or false for taxes and fees. Specify insurance, mileage and cancellation terms.
        </p>
      </details>
      {file ? (
        <FileReview file={file} reset={() => setFile(undefined)} />
      ) : (
        <div className="rounded-md border border-dashed bg-background p-4">
          <label className="block font-medium" htmlFor="prices-file">
            Choose a price file
          </label>
          <input
            id="prices-file"
            type="file"
            accept=".csv,text/csv"
            className="my-3 block w-full min-w-0 text-xs file:mr-3 file:cursor-pointer file:rounded-md file:border file:bg-card file:px-3 file:py-2"
            onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              if (!selected) return;
              event.currentTarget.value = "";
              if (!selected.name.toLowerCase().endsWith(".csv"))
                return setError("Choose a .csv file.");
              if (!selected.size || selected.size > options.max_bytes)
                return setError("Choose a non-empty CSV within the file size limit.");
              setError("");
              setFile(selected);
            }}
          />
          <p className="text-xs text-muted-foreground">
            Up to {options.max_rows} rows · {options.max_bytes / 1048576} MiB. Selecting a file
            sends it for validation only.
          </p>
          {error && (
            <p role="alert" className="mt-2 text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function CsvImport() {
  const { id } = useAccount();
  const options = useQuery({
    queryKey: ["csv-options", id],
    queryFn: ({ signal }) => fetchOptions(id, signal),
    retry: false,
  });
  return (
    <section className="panel mb-5 space-y-4 p-5 text-sm">
      {options.error ? (
        <p role="alert">
          {options.error.message}{" "}
          <button className="text-link" onClick={() => options.refetch()}>
            Retry
          </button>
        </p>
      ) : options.data ? (
        <UploadForm options={options.data} />
      ) : (
        <p role="status">Loading import settings…</p>
      )}
    </section>
  );
}
