import { useTranslation } from "@/lib/language";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "./context";
import { importDays } from "@/services/rentals";
import { formatDay, formatNumber } from "@/lib/format";

const header = "as_of,service_day,location,category,pickups,peak_in_use,fleet";
export function RentalImport() {
  const tr = useTranslation();

  const { id } = useAccount();
  const cache = useQueryClient();
  const [file, setFile] = useState<File>();
  const upload = useMutation({
    mutationFn: ({ file, commit }: { file: File; commit: boolean }) => importDays(id, file, commit),
    onSuccess: (_, vars) => {
      if (vars.commit) void cache.invalidateQueries({ queryKey: ["rentals", id] });
    },
  });
  const data = upload.data;
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("Bookings & fleet")}</h2>
          <p className="panel-subtitle">{tr("Daily totals from your rental system · Denmark")}</p>
        </div>
        <a
          className="button"
          download="rental-days.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(header + "\r\n")}
        >
          {tr("Download template")}
        </a>
      </div>
      <div className="panel-body space-y-4 text-sm">
        <p>
          {tr(
            "Upload one row per station, class, service date and snapshot. Exclude customer details and booking IDs.",
          )}
        </p>
        <details>
          <summary className="cursor-pointer font-semibold text-primary">
            {tr("Export guide and API access")}
          </summary>
          <div className="mt-3 space-y-2 leading-relaxed text-muted-foreground">
            <p>
              {tr(
                "Use YYYY-MM-DD and Danish local dates. Set as_of to the snapshot date. For service_day before that date, supply actual pickups. For today and later, supply confirmed pickups after cancellations. Include explicit zeros for quiet days.",
              )}
            </p>
            <p>
              {tr(
                "peak_in_use is the maximum simultaneous rentals including carryovers. fleet is total serviceable capacity including occupied cars. Use Copenhagen Airport or Billund Airport and Economy, Compact or SUV.",
              )}
            </p>
            <p>
              {tr(
                "For a seven-day baseline include 56 completed days, each with its original next-day snapshot date. Never backdate a new export. Include today and six more days for capacity checks.",
              )}
            </p>
            <p>
              {tr("For internal records, request read access through your")}{" "}
              <a
                className="text-primary underline"
                href="https://api-docs.hqrentalsoftware.com/"
                target="_blank"
                rel="noreferrer"
              >
                {tr("rental management system")}
              </a>
              {tr(". The")}{" "}
              <a
                className="text-primary underline"
                href="https://developer.avis.com/getting-started"
                target="_blank"
                rel="noreferrer"
              >
                {tr("Avis sandbox")}
              </a>{" "}
              {tr("is for connection testing only.")}
            </p>
          </div>
        </details>
        <input
          className="block w-full text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-2 file:text-foreground"
          aria-label={tr("Rental days CSV")}
          type="file"
          accept=".csv,text/csv"
          disabled={upload.isPending}
          onChange={(event) => {
            const selected = event.target.files?.[0];
            upload.reset();
            setFile(selected);
            if (selected) upload.mutate({ file: selected, commit: false });
          }}
        />
        {upload.isPending && <p role="status">{tr("Checking rental days…")}</p>}
        {upload.isError && <p role="alert">{tr(upload.error.message)}</p>}
        {data && (
          <div className="space-y-3">
            <p role="status">
              {formatNumber(data.new)} {upload.variables?.commit ? tr("saved") : tr("new")} ·{" "}
              {formatNumber(data.duplicates)} {tr("duplicates")}
            </p>
            {!upload.variables?.commit && (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      {[
                        tr("As of"),
                        tr("Day"),
                        tr("Station"),
                        tr("Class"),
                        tr("Pickups"),
                        tr("Peak"),
                        tr("Fleet"),
                      ].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.sample.map((r, i) => (
                      <tr key={i}>
                        <td>{formatDay(r.as_of)}</td>
                        <td>{formatDay(r.service_day)}</td>
                        <td>{tr(r.location)}</td>
                        <td>{tr(r.category)}</td>
                        <td>{formatNumber(r.pickups)}</td>
                        <td>{formatNumber(r.peak_in_use)}</td>
                        <td>{formatNumber(r.fleet)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!upload.variables?.commit && file && data.new > 0 ? (
              <button
                className="button primary"
                onClick={() => upload.mutate({ file, commit: true })}
              >
                {tr("Import rental days")}
              </button>
            ) : (
              <Link className="button" to="/forecasting">
                {tr("View fleet outlook")}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
