import { useTranslation } from "@/lib/language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  commitCsv,
  fetchOptions,
  previewCsv,
  type Options,
  type Preview,
} from "@/services/imports";
import { formatTime, formatNumber } from "@/lib/format";
import { useAccount } from "./context";
import { StatusBadge } from "./table";

function Review({ data }: { data: Preview }) {
  const tr = useTranslation();

  return (
    <>
      <div
        role="status"
        className="flex flex-wrap gap-x-6 gap-y-2 rounded-md bg-background px-4 py-3 text-xs"
      >
        <span>
          {data.rows} {tr("rows")}
        </span>
        <strong className="text-primary">
          {data.new} {tr("new")}
        </strong>
        <span>
          {data.duplicates} {tr("duplicates")}
        </span>
        <span className={data.invalid ? "font-semibold text-destructive" : ""}>
          {data.invalid} {tr("invalid")}
        </span>
      </div>
      {data.invalid > 0 ? (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-destructive/25 p-4 text-xs leading-5"
        >
          <strong>{tr("Correct the file and upload it again. Nothing has been saved.")}</strong>
          <ul>
            {data.issues.map((issue) => (
              <li key={issue.line}>
                {tr("Line")} {issue.line} · {tr(issue.message)}
              </li>
            ))}
          </ul>
          {data.invalid > data.issues.length && (
            <p>
              {tr("Showing the first")} {data.issues.length} {tr("errors.")}
            </p>
          )}
        </div>
      ) : data.new === 0 ? (
        <p>{tr("All observations are already in your price history.")}</p>
      ) : null}
      {data.sample.length > 0 && (
        <div className="overflow-x-auto">
          <table className="data-table">
            <caption className="pb-2 text-left text-xs text-muted-foreground">
              {tr("First")} {data.sample.length} {tr("new observations · UTC")}
            </caption>
            <thead>
              <tr>
                {[
                  tr("Competitor"),
                  tr("Observed"),
                  tr("Pickup"),
                  tr("Return"),
                  tr("Category"),
                  tr("Total"),
                  tr("Status"),
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.sample.map((row, index) => (
                <tr key={index}>
                  <td className="font-semibold">{row.competitor}</td>
                  <td>{formatTime(row.observed_at)}</td>
                  <td>
                    {tr(row.location)}
                    <br />
                    {formatTime(row.pickup)}
                  </td>
                  <td>
                    {tr(row.return_location)}
                    <br />
                    {formatTime(row.dropoff)}
                  </td>
                  <td>{tr(row.category)}</td>
                  <td>
                    {row.total === null ? "—" : formatNumber(Number(row.total), " " + row.currency)}
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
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
  const tr = useTranslation();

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
          {commit.data.inserted} {tr("new observations saved to")} {name}
          {tr(". Skipped")} {commit.data.duplicates} {tr("duplicates.")}
        </p>
        <div className="flex flex-wrap gap-4">
          <Link className="text-link" to="/">
            {tr("View dashboard")}
          </Link>
          <button className="text-link" onClick={reset}>
            {tr("Import another file")}
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="break-all font-medium">{file.name}</span>
        <button className="text-link" disabled={commit.isPending} onClick={reset}>
          {tr("Remove file")}
        </button>
      </div>
      {preview.isFetching ? (
        <p role="status">{tr("Checking prices and rental conditions…")}</p>
      ) : preview.error ? (
        <p role="alert">{tr(preview.error.message)}</p>
      ) : (
        data && <Review data={data} />
      )}
      {commit.error && (
        <p role="alert">
          {tr(commit.error.message)} {tr("Check the import history before retrying.")}
        </p>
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
          {tr("Review again")}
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
                ? tr("Importing…")
                : tr("Import ") +
                  data.new +
                  " new " +
                  (data.new === 1 ? "observation" : "observations")}
            </Button>
            <span className="text-xs text-muted-foreground">
              {tr("Save to")} {name}
              {tr(". Price history is permanent.")}
            </span>
          </div>
        )
      )}
    </>
  );
}

function UploadForm({ options }: { options: Options }) {
  const tr = useTranslation();

  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const template =
    "data:text/csv;charset=utf-8," + encodeURIComponent(options.columns.join(",") + "\r\n");
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary" size={16} /> {tr("Import rental prices")}
          </h2>
          <p className="panel-subtitle">
            {tr("Review your offers before saving. Existing prices are never overwritten.")}
          </p>
        </div>
        <a className="text-link" href={template} download="marketpulse-prices.csv">
          <Download /> {tr("Download CSV template")}
        </a>
      </div>
      <details className="rounded-md border p-3 text-xs leading-6">
        <summary className="cursor-pointer font-medium">
          {tr("File format and accepted values")}
        </summary>
        <p>
          {tr(
            "Use comma-separated UTF-8 with the template headers. Use ISO dates with a time and UTC offset, such as 2027-01-08T10:00:00+01:00.",
          )}
        </p>
        <p>
          {tr("Locations ·")} {options.locations.join(", ")}
        </p>
        <p>
          {tr("Competitors ·")} {options.competitors.join(", ")}
        </p>
        <p>
          {tr("Categories ·")} {options.categories.join(", ")}
        </p>
        <p>
          {tr("Rental length ·")} {options.rental_days}{" "}
          {tr("days (24 hours each). Pickup must follow observation by at most")}{" "}
          {options.pickup_horizon} {tr("days.")}
        </p>
        <p>
          {tr("Use available with a total in")} {options.currency}{" "}
          {tr("(decimal point), or unavailable, unknown or failed with a blank total.")}
        </p>
        <p>
          {tr(
            "Use true or false for taxes and fees. Specify insurance, mileage and cancellation terms.",
          )}
        </p>
      </details>
      {file ? (
        <FileReview file={file} reset={() => setFile(undefined)} />
      ) : (
        <div className="rounded-md border border-dashed bg-background p-4">
          <label className="block font-medium" htmlFor="prices-file">
            {tr("Choose a price file")}
          </label>
          <input
            id="prices-file"
            type="file"
            accept=".csv,text/csv"
            className="my-3 block w-full min-w-0 text-xs file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-card file:px-3 file:py-2"
            onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              if (!selected) return;
              event.currentTarget.value = "";
              if (!selected.name.toLowerCase().endsWith(".csv"))
                return setError(tr("Choose a .csv file."));
              if (!selected.size || selected.size > options.max_bytes)
                return setError(tr("Choose a non-empty CSV within the file size limit."));
              setError("");
              setFile(selected);
            }}
          />
          <p className="text-xs text-muted-foreground">
            {tr("Up to")} {options.max_rows} {tr("rows ·")} {options.max_bytes / 1048576}{" "}
            {tr("MiB. Selecting a file sends it for validation only.")}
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
  const tr = useTranslation();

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
          {tr(options.error.message)}{" "}
          <button className="text-link" onClick={() => options.refetch()}>
            {tr("Retry")}
          </button>
        </p>
      ) : options.data ? (
        <UploadForm options={options.data} />
      ) : (
        <div role="status" className="space-y-4">
          <span className="sr-only">{tr("Loading import settings…")}</span>
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
          <Skeleton className="h-28 w-full border border-border" />
        </div>
      )}
    </section>
  );
}
