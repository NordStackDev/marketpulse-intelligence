import { useTranslation } from "@/lib/language";
import { useAccount, Context, defaults, useMarket } from "./context";
import { type Overview } from "@/services/market";
import { DevelopmentNotice } from "./development-notice";
import { ProfileMenu } from "./profile-menu";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  LayoutDashboard,
  ChartNoAxesCombined,
  Users,
  TrendingUp,
  SlidersHorizontal,
  Sparkles,
  Bell,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MapPin,
  Car,
  CalendarDays,
  ArrowUpRight,
  X,
  Building2,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDay } from "@/lib/format";
import { filterSearch, type Filters } from "@/lib/market-data";
import { readStored, store } from "@/lib/storage";
const workspace = [
  { title: "Overview", path: "/" as const, icon: LayoutDashboard },
  {
    title: "Market Intelligence",
    path: "/market-intelligence" as const,
    icon: ChartNoAxesCombined,
  },
  { title: "Competitors", path: "/competitors" as const, icon: Users },
  { title: "Forecasting", path: "/forecasting" as const, icon: TrendingUp },
  { title: "Fleet Planner", path: "/scenario-simulator" as const, icon: SlidersHorizontal },
  { title: "Data Sources", path: "/data-sources" as const, icon: Database },
];
const planned = [
  { title: "AI Analyst", path: "/ai-analyst" as const, icon: Sparkles },
  { title: "Alerts", path: "/alerts" as const, icon: Bell },
];
const navigation = [...workspace, ...planned];
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  icon?: ReactNode;
}) {
  const tr = useTranslation();

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="filter-select">
        <span className="flex items-center gap-2">
          {icon}
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {options.map((v) => (
          <SelectItem value={v} key={v}>
            {tr(v)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const tr = useTranslation();

  const account = useAccount();
  const location = useRouterState({ select: (s) => s.location });
  const filters = filterSearch(location.search);
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => readStored("sidebar") === "collapsed");
  const [mobile, setMobile] = useState(false);
  const [ready, setReady] = useState(false);
  const [preferences, setPreferences] = useState(defaults);
  const [read, setRead] = useState<number[]>([]);
  useEffect(() => {
    setReady(true);
    setPreferences((p) => ({ ...p, compact: readStored("compact") === "true" }));
  }, []);
  const savePreferences = (next: typeof defaults) => {
    setPreferences(next);
    store("compact", String(next.compact));
  };
  const update = (patch: Filters, { keepPosition = false } = {}) =>
    navigate({
      to: location.pathname,
      search: filterSearch({ ...filters, ...patch }),
      resetScroll: !keepPosition,
    });
  const labels = !collapsed || mobile;
  const current =
    navigation.find((n) => n.path === location.pathname)?.title ??
    (location.pathname === "/settings" ? tr("Settings") : tr("Overview"));
  const pageTitle = tr(current);
  useEffect(() => {
    document.title = pageTitle + " \u00b7 MarketPulse AI";
  }, [pageTitle, location.pathname]);
  return (
    <Context.Provider
      value={{
        filters,
        update,
        preferences,
        savePreferences,
        read,
        markRead: (id) => setRead((r) => (r.includes(id) ? r : [...r, id])),
      }}
    >
      <div className={`app-shell ${preferences.compact ? "compact" : ""}`}>
        {mobile && <div className="sidebar-overlay" onClick={() => setMobile(false)} />}
        <aside
          className={`sidebar ${collapsed && !mobile ? "collapsed" : ""} ${mobile ? "mobile-open" : ""}`}
        >
          <div className="brand">
            <div className="brand-mark">
              <Activity size={21} />
            </div>
            {(!collapsed || mobile) && (
              <div className="brand-name">
                MarketPulse <span className="text-primary">AI</span>
                <small>{tr("MARKET INTELLIGENCE")}</small>
              </div>
            )}
          </div>
          <button
            className="icon-button mobile-close"
            aria-label={tr("Close navigation")}
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
          <nav aria-label={tr("Main navigation")}>
            {[
              { label: tr("Workspace"), items: workspace },
              { label: tr("More"), items: planned },
            ].map((group) => (
              <div key={group.label} className={group.items === planned ? "nav-planned" : ""}>
                {labels && <div className="nav-label">{group.label}</div>}
                {group.items.map((n) => (
                  <Link
                    key={n.path}
                    to={n.path}
                    search={filters}
                    onClick={() => setMobile(false)}
                    className={`nav-item ${current === n.title ? "active" : ""}`}
                    title={
                      group.items === planned
                        ? `${tr(n.title)} \u00b7 ${tr("Coming soon")}`
                        : tr(n.title)
                    }
                  >
                    <n.icon />
                    {labels && <span>{tr(n.title)}</span>}
                    {labels && group.items === planned && (
                      <span className="nav-soon">{tr("Soon")}</span>
                    )}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            {(!collapsed || mobile) && (
              <div className="rounded-md border border-border bg-background p-3 mb-5">
                <div className="flex gap-2 items-center text-[11px] font-medium">
                  <span className="dot text-positive" />
                  {tr("Price monitoring")}
                </div>
                <p className="muted-note mt-2">
                  {tr("Explore the market.")}
                  <br />
                  {tr("Make your next move.")}
                </p>
                <Link to="/data-sources" search={filters} className="text-link mt-3">
                  {tr("View sources")} <ArrowUpRight />
                </Link>
              </div>
            )}
            <div className="org-box">
              <div className="avatar">
                <Building2 size={15} />
              </div>
              {(!collapsed || mobile) && (
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold truncate">{account.name}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{tr("Organization")}</div>
                </div>
              )}
            </div>
          </div>
        </aside>
        <div className={`workspace ${collapsed ? "collapsed" : ""}`}>
          <header className="topbar">
            <div className="breadcrumb">
              {ready && (
                <button
                  className="icon-button"
                  aria-label={collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")}
                  onClick={() => {
                    if (window.innerWidth <= 800) setMobile(!mobile);
                    else {
                      setCollapsed(!collapsed);
                      store("sidebar", collapsed ? "expanded" : "collapsed");
                    }
                  }}
                >
                  {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                </button>
              )}
              <span>{tr("Workspace")}</span>
              <ChevronRight size={12} />
              <span className="text-foreground font-medium">{tr(current)}</span>
            </div>
            <div className="top-actions">
              <ProfileMenu />
            </div>
          </header>
          <main className="content">
            <div className="mb-5">
              <DevelopmentNotice />
            </div>
            {children}
            <footer className="footer">
              <span>{tr("MarketPulse AI · Intelligence that moves you forward.")}</span>
              <span>{tr("Imported rental totals")}</span>
            </footer>
          </main>
        </div>
      </div>
    </Context.Provider>
  );
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{title}</h1>
          <p className="subtitle">{description}</p>
        </div>
        {children}
      </div>
    </>
  );
}
/** Shows a new choice at once, while the previous results are still on screen. */
export const shown = (chosen: string | undefined, options: string[], current: string) =>
  chosen && options.includes(chosen) ? chosen : current;

export function GlobalFilters({ data }: { data: Overview }) {
  const tr = useTranslation();

  const { filters, update } = useMarket();
  return (
    <div className="filters">
      <div className="filter-group flex-wrap">
        <FilterSelect
          label={tr("Location")}
          value={shown(filters.location, data.locations, data.location)}
          options={data.locations}
          onChange={(v) =>
            update({ location: v, category: "", product: "", competitor: "", tab: "" })
          }
          icon={<MapPin />}
        />
        <FilterSelect
          label={tr("Vehicle category")}
          value={shown(filters.category, data.categories, data.category)}
          options={data.categories}
          onChange={(v) => update({ category: v, product: "", competitor: "" })}
          icon={<Car />}
        />
        <FilterSelect
          label={tr("Competitor")}
          value={filters.competitor || "All competitors"}
          options={["All competitors", ...data.brands]}
          onChange={(v) => update({ competitor: v === "All competitors" ? "" : v })}
        />
        <Select value={filters.range ?? "30"} onValueChange={(v) => update({ range: v })}>
          <SelectTrigger aria-label={tr("Date range")} className="filter-select">
            <span className="flex items-center gap-2">
              <CalendarDays />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            {["7", "14", "30", "90"].map((v) => (
              <SelectItem key={v} value={v}>
                {tr("Last")} {v} {tr("days")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <span className="filter-info text-[11px] text-muted-foreground flex items-center gap-1.5">
        <span className="dot text-positive" />
        {tr("As of")} {formatDay(data.as_of)}
      </span>
    </div>
  );
}
