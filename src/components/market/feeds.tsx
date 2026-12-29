import { useTranslation } from "@/lib/language";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "./context";
import { TableSkeleton } from "./loading";
import { fetchFeeds, saveSchedule, type Feed } from "@/services/market";

const request = `We are evaluating a personal, non-commercial Danish car rental analytics pilot. Can you provide a free sandbox, API documentation and a sample of actual historical quotes for Copenhagen (CPH) and Billund (BLL)?

We need one daily snapshot covering pickups 1–30 days ahead, 72-hour same-station rentals, Danish point of sale, driver aged 35, DKK totals, Economy, Compact and SUV for Hertz, Sixt, Avis, Europcar and Budget. Please include observation, pickup and return timestamps with time zones, supplier, sales channel, ACRISS, availability, taxes, fees, insurance, mileage, fuel and cancellation terms.

Please confirm coverage, retention limits, permission for historical storage, internal comparisons and forecast training, usage limits and monthly pricing. Can you deliver scheduled CSV or JSON snapshots? Please do not activate any paid service.`;

function Schedule({ feed }: { feed: Feed }) {
  const tr = useTranslation();

  const { id, role } = useAccount();
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (next: Feed) => saveSchedule(id, next),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["feeds", id] }),
  });
  return (
    <form
      className="flex flex-wrap items-center gap-3 border-t border-border py-3"
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        save.mutate({
          ...feed,
          hour_utc: Number(values.get("hour")),
          enabled: values.has("enabled"),
        });
      }}
    >
      <strong className="mr-auto">{feed.name}</strong>
      <span className="badge">{feed.enabled ? tr("Scheduled") : tr("Paused")}</span>
      {role === "admin" ? (
        <>
          <label>
            {tr("Daily at")}{" "}
            <select name="hour" className="native-select" defaultValue={feed.hour_utc}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00 UTC
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input name="enabled" type="checkbox" defaultChecked={feed.enabled} />
            {tr("Enabled")}
          </label>
          <button className="button" disabled={save.isPending}>
            {tr("Save schedule")}
          </button>
          {save.isError && <span role="alert">{tr("Schedule could not be saved.")}</span>}
          {save.isSuccess && <span role="status">{tr("Saved")}</span>}
        </>
      ) : (
        <span>{feed.hour_utc}:00 UTC</span>
      )}
    </form>
  );
}

export function Feeds() {
  const tr = useTranslation();

  const { id, role } = useAccount();
  const feeds = useQuery({
    queryKey: ["feeds", id],
    queryFn: ({ signal }) => fetchFeeds(id, signal),
    retry: false,
  });
  return (
    <section className="panel mb-5">
      <div className="panel-header">
        <div>
          <h2>{tr("Scheduled feeds")}</h2>
          <p className="panel-subtitle">{tr("Daily snapshots from approved providers · UTC")}</p>
        </div>
      </div>
      <div className="panel-body text-sm">
        {feeds.isError ? (
          <p role="status">
            {tr("Feed schedules are unavailable on this API. Check the service and migration.")}
          </p>
        ) : !feeds.data ? (
          <TableSkeleton rows={1} />
        ) : feeds.data.length ? (
          feeds.data.map((f) => (
            <Schedule key={[id, f.name, f.enabled, f.hour_utc].join("-")} feed={f} />
          ))
        ) : (
          <p>
            {tr(
              "No feeds registered. Connect an approved source on the server to schedule collection.",
            )}
          </p>
        )}
        {role === "admin" && (
          <details className="mt-4">
            <summary className="cursor-pointer font-semibold text-primary">
              {tr("Find a provider and request sample data")}
            </summary>
            <p className="mt-3 text-muted-foreground">
              {tr(
                "Confirm Danish coverage, fees and storage rights before connecting. These providers are candidates only.",
              )}
            </p>
            <div className="my-3 flex flex-wrap gap-2">
              {[
                ["Price Seeker", "https://www.dataseekers.com/en/rentacar/"],
                ["RentalCarDataAPI", "https://cars.aggregateintelligence.com/demo.html"],
                ["QL2", "https://ql2.com/car-rental/"],
              ].map(([label, url]) => (
                <a
                  key={url}
                  className="button"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={url}
                >
                  {label} ↗
                </a>
              ))}
            </div>
            <label>
              {tr("Sample access request")}
              <textarea
                className="mt-2 block w-full rounded-md border border-border bg-background p-3 leading-relaxed"
                readOnly
                rows={8}
                onFocus={(e) => e.target.select()}
                value={request}
              />
            </label>
          </details>
        )}
      </div>
    </section>
  );
}
