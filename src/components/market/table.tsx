import { useTranslation } from "@/lib/language";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { useMarket } from "./context";

const colors: Record<string, string> = {
  available: "green",
  completed: "green",
  running: "blue",
  unavailable: "amber",
  failed: "red",
};

export function StatusBadge({ status }: { status: string }) {
  const tr = useTranslation();

  return <span className={`badge capitalize ${colors[status] ?? ""}`}>{tr(status)}</span>;
}

type Value = string | number | null | undefined;

/** Sorts rows by the `sort` URL filter, such as "price" or "-price". Missing values stay last. */
export function useSort<T>(rows: T[], columns: Record<string, (row: T) => Value>, initial: string) {
  const { filters, update } = useMarket();
  const requested = filters.sort ?? initial;
  const active = Object.hasOwn(columns, requested.replace(/^-/, "")) ? requested : initial;
  const descending = active.startsWith("-");
  const column = active.replace(/^-/, "");
  const value = columns[column]!;
  const sorted = [...rows].sort((left, right) => {
    const a = value(left);
    const b = value(right);
    if (a == null || b == null) return Number(a == null) - Number(b == null);
    const order =
      typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));
    return descending ? -order : order;
  });
  return {
    sorted,
    sort: {
      column,
      descending,
      toggle: (next: string) =>
        update(
          { sort: next === column && !descending ? "-" + next : next },
          { keepPosition: true },
        ),
    },
  };
}

export function SortHeader({
  column,
  label,
  sort,
  numeric = false,
}: {
  column: string;
  label: string;
  sort: ReturnType<typeof useSort>["sort"];
  numeric?: boolean;
}) {
  const active = sort.column === column;
  const Icon = !active ? ChevronsUpDown : sort.descending ? ArrowDown : ArrowUp;
  return (
    <th
      className={numeric ? "numeric" : undefined}
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}
    >
      <button
        type="button"
        className={`sort-button ${active ? "active" : ""}`}
        onClick={() => sort.toggle(column)}
      >
        {label}
        <Icon aria-hidden="true" />
      </button>
    </th>
  );
}
