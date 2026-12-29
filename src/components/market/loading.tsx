import { useTranslation } from "@/lib/language";
import { Activity } from "lucide-react";
import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="border-t border-border">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-6 border-b border-border px-5 py-4 last:border-b-0"
        >
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-3.5 w-20" />
        </div>
      ))}
    </div>
  );
}

/** Same frames as the loaded dashboard, so nothing jumps when data arrives. */
export function DashboardSkeleton({ label = "Loading prices…" }: { label?: string }) {
  const tr = useTranslation();
  return (
    <div role="status">
      <span className="sr-only">{tr(label)}</span>
      <div aria-hidden="true">
        <div className="mb-6 flex flex-wrap gap-2.5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-40 border border-border" />
          ))}
        </div>
        <div className="kpi-grid">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="kpi">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="my-4 h-7 w-28" />
              <Skeleton className="h-3 w-32 max-w-full" />
            </div>
          ))}
        </div>
        <div className="panel mb-5">
          <div className="panel-header">
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="panel-body">
            <Skeleton className="chart" />
          </div>
        </div>
        <div className="panel">
          <div className="panel-header">
            <Skeleton className="h-4 w-40" />
          </div>
          <TableSkeleton />
        </div>
      </div>
    </div>
  );
}

/** The app frame while the session and organization load. */
export function WorkspaceSkeleton() {
  const tr = useTranslation();

  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="app-shell">
      <aside className="sidebar" aria-hidden="true">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={21} />
          </div>
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="mt-6 space-y-6 px-6">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </aside>
      <div className="workspace">
        <div className="topbar" />
        <main className="content">
          <p role="status" className={slow ? "notice mb-5" : "sr-only"}>
            {slow
              ? tr("Still connecting. The server may need up to a minute to start.")
              : tr("Loading workspace…")}
          </p>
          <Skeleton className="mb-7 h-8 w-48" />
          <DashboardSkeleton />
        </main>
      </div>
    </div>
  );
}
