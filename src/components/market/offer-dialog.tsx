import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchOfferOptions, saveOffer, type Terms, type Offer } from "@/services/competitors";
import type { Options } from "@/services/imports";
import { useAccount, useMarket } from "./context";

const control = "mt-1 h-9 w-full min-w-0 rounded-md border bg-card px-2 text-sm font-normal";
const field = "min-w-0 text-xs font-medium";
function Choice({
  name,
  label,
  values,
  initial,
}: {
  name: string;
  label: string;
  values: string[];
  initial?: string | undefined;
}) {
  return (
    <label className={field}>
      {label}
      <select className={control} name={name} defaultValue={initial ?? ""} required>
        <option value="" disabled>
          Choose…
        </option>
        {values.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

function localTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const dateLabel = (date: string) =>
  new Date(date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

function OfferForm({
  options,
  terms,
  submit,
  busy,
}: {
  options: Options;
  terms: Terms | null;
  submit: (offer: Offer) => void;
  busy: boolean;
}) {
  const { filters } = useMarket();
  const [existing, setExisting] = useState(Boolean(terms));
  const [status, setStatus] = useState("available");
  const [review, setReview] = useState<Offer>();
  const { name } = useAccount();
  function collect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const timestamp = (key: string) => new Date(read(key)).toISOString();
    const product =
      existing && terms
        ? terms
        : {
            location: read("location"),
            return_location: read("return_location"),
            category: read("category"),
            pickup: timestamp("pickup"),
            dropoff: timestamp("dropoff"),
            currency: options.currency,
            taxes_included: read("taxes_included") === "Yes",
            fees_included: read("fees_included") === "Yes",
            insurance: read("insurance"),
            mileage: read("mileage"),
            cancellation: read("cancellation"),
          };
    setReview({
      ...product,
      competitor: read("competitor"),
      observed_at: timestamp("observed_at"),
      status,
      total: status === "available" ? read("total") : null,
    });
  }
  return (
    <>
      <form hidden={!!review} onSubmit={collect}>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Times in {Intl.DateTimeFormat().resolvedOptions().timeZone}. Rental length ·{" "}
            {options.rental_days} × 24 hours. Pickup within {options.pickup_horizon} days of
            observation.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice
              name="competitor"
              label="Competitor"
              values={options.competitors}
              initial={filters.competitor}
            />
            <label className={field}>
              Observed at
              <Input
                className={control}
                type="datetime-local"
                name="observed_at"
                required
                defaultValue={localTime()}
              />
            </label>
            <label className={field}>
              Availability
              <select
                className={control}
                name="status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {["available", "unavailable", "unknown"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {status === "available" && (
              <label className={field}>
                Rental total ({options.currency})
                <Input
                  name="total"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  required
                  className={control}
                />
              </label>
            )}
          </div>
          {terms && (
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={existing}
                onChange={(e) => setExisting(e.target.checked)}
              />
              Use selected rental dates and terms
            </label>
          )}
          {existing && terms ? (
            <Conditions terms={terms} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice
                name="location"
                label="Pickup location"
                values={options.locations}
                initial={terms?.location}
              />
              <Choice
                name="return_location"
                label="Return location"
                values={options.locations}
                initial={terms?.return_location}
              />
              <label className={field}>
                Pickup time
                <Input name="pickup" type="datetime-local" required className={control} />
              </label>
              <label className={field}>
                Return time
                <Input name="dropoff" type="datetime-local" required className={control} />
              </label>
              <Choice
                name="category"
                label="Vehicle category"
                values={options.categories}
                initial={terms?.category}
              />
              {[
                ["insurance", "Insurance"],
                ["mileage", "Mileage"],
                ["cancellation", "Cancellation"],
              ].map(([key, label]) => (
                <label key={key} className={field}>
                  {label}
                  <Input name={key} className={control} required maxLength={120} />
                </label>
              ))}
              <Choice name="taxes_included" label="Taxes included" values={["Yes", "No"]} />
              <Choice name="fees_included" label="Fees included" values={["Yes", "No"]} />
            </div>
          )}
          <Button type="submit" className="w-full">
            Review offer
          </Button>
        </div>
      </form>
      {review && (
        <div className="space-y-4 text-sm">
          <strong>
            {review.competitor} ·{" "}
            {review.total !== null ? review.total + " " + review.currency : review.status}
          </strong>
          <p>
            Observed {dateLabel(review.observed_at)} ·{" "}
            {Intl.DateTimeFormat().resolvedOptions().timeZone}
          </p>
          <Conditions terms={review} />
          <p>Save permanently to {name}. Existing observations cannot be overwritten.</p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReview(undefined)} disabled={busy}>
              Edit
            </Button>
            <Button disabled={busy} onClick={() => submit(review)}>
              {busy ? "Saving…" : "Save offer"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function Conditions({ terms: t }: { terms: Terms }) {
  return (
    <div className="space-y-1 break-words rounded-md border bg-card p-3 text-xs leading-5">
      <strong>
        {t.category} · {t.currency}
      </strong>
      <p>
        Pickup · {t.location} · {dateLabel(t.pickup)}
      </p>
      <p>
        Return · {t.return_location} · {dateLabel(t.dropoff)}
      </p>
      <p>
        Taxes {t.taxes_included ? "included" : "excluded"} · Fees{" "}
        {t.fees_included ? "included" : "excluded"}
      </p>
      <p>
        Insurance · {t.insurance} · Mileage · {t.mileage} · Cancellation · {t.cancellation}
      </p>
    </div>
  );
}

export function OfferDialog({ terms }: { terms: Terms | null }) {
  const [open, setOpen] = useState(false);
  const { id } = useAccount();
  const { update } = useMarket();
  const client = useQueryClient();
  const options = useQuery({
    queryKey: ["offer-options", id],
    queryFn: ({ signal }) => fetchOfferOptions(id, signal),
    enabled: open,
    retry: false,
  });
  const save = useMutation({
    mutationFn: (offer: Offer) => saveOffer(id, offer),
    retry: false,
    onSuccess: (result) => {
      for (const key of ["overview", "competitors", "history", "runs"])
        void client.invalidateQueries({ queryKey: [key, id] });
      setOpen(false);
      update({ ...result, range: "30" });
      toast.success("Offer saved");
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!save.isPending) {
          save.reset();
          setOpen(v);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus />
          Add offer
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[95vw] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Record a competitor offer</DialogTitle>
          <DialogDescription>Enter the advertised total for the full rental.</DialogDescription>
        </DialogHeader>
        {options.error ? (
          <p role="alert">{options.error.message}</p>
        ) : options.data ? (
          <OfferForm
            terms={terms}
            options={options.data}
            submit={(offer) => save.mutate(offer)}
            busy={save.isPending}
          />
        ) : (
          <p>Loading rental options…</p>
        )}
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {save.error.message}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
