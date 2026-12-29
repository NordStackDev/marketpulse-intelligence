import { useAccount, Context, defaults, useMarket } from "./context";
import { type Overview } from "@/services/market";
import { DevelopmentNotice } from "./development-notice";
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
  Settings,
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
import { filterSearch, type Filters } from "@/lib/market-data";
const navigation = [
  { title: "Overview", path: "/" as const, icon: LayoutDashboard },
  {
    title: "Market Intelligence",
    path: "/market-intelligence" as const,
    icon: ChartNoAxesCombined,
  },
  { title: "Competitors", path: "/competitors" as const, icon: Users },
  { title: "Forecasting", path: "/forecasting" as const, icon: TrendingUp },
  { title: "Scenario Simulator", path: "/scenario-simulator" as const, icon: SlidersHorizontal },
  { title: "AI Analyst", path: "/ai-analyst" as const, icon: Sparkles },
  { title: "Alerts", path: "/alerts" as const, icon: Bell },
  { title: "Data Sources", path: "/data-sources" as const, icon: Database },
  { title: "Settings", path: "/settings" as const, icon: Settings },
];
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
            {v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const account = useAccount();
  const location = useRouterState({ select: (s) => s.location });
  const filters = filterSearch(location.search);
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [ready, setReady] = useState(false);
  const [preferences, savePreferences] = useState(defaults);
  const [read, setRead] = useState<number[]>([]);
  useEffect(() => setReady(true), []);
  const update = (patch: Filters) =>
    navigate({ to: location.pathname, search: filterSearch({ ...filters, ...patch }) });
  const current = navigation.find((n) => n.path === location.pathname)?.title ?? "Overview";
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
                <small>MARKET INTELLIGENCE</small>
              </div>
            )}
          </div>
          <button
            className="icon-button mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
          {(!collapsed || mobile) && <div className="nav-label">Workspace</div>}
          <nav aria-label="Main navigation">
            {navigation.map((n, i) => (
              <div key={n.path}>
                {i === 6 && (!collapsed || mobile) && <div className="nav-label">Manage</div>}
                <Link
                  to={n.path}
                  search={filters}
                  onClick={() => setMobile(false)}
                  className={`nav-item ${current === n.title ? "active" : ""}`}
                  title={n.title}
                >
                  <n.icon />
                  {(!collapsed || mobile) && (
                    <>
                      <span>{n.title}</span>
                    </>
                  )}
                </Link>
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            {(!collapsed || mobile) && (
              <div className="rounded-md border border-border bg-background p-3 mb-5">
                <div className="flex gap-2 items-center text-[10px] font-medium">
                  <span className="dot text-positive" />
                  Price monitoring
                </div>
                <p className="muted-note mt-2">
                  Explore the market.
                  <br />
                  Make your next move.
                </p>
                <Link to="/data-sources" search={filters} className="text-link mt-3">
                  View sources <ArrowUpRight />
                </Link>
              </div>
            )}
            <div className="org-box">
              <div className="avatar">
                <Building2 size={15} />
              </div>
              {(!collapsed || mobile) && (
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold truncate">{account.name}</div>
                  <div className="text-[9px] text-muted-foreground mt-1">Organization</div>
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
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  onClick={() => {
                    if (window.innerWidth <= 800) setMobile(!mobile);
                    else setCollapsed(!collapsed);
                  }}
                >
                  {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                </button>
              )}
              <span>Workspace</span>
              <ChevronRight size={12} />
              <span className="text-foreground font-medium">{current}</span>
            </div>
            <div className="top-actions">
              {account.controls}{" "}
              <Link
                to="/alerts"
                search={filters}
                className="icon-button relative"
                aria-label="View alerts"
              >
                <Bell />
              </Link>
              <div className="h-5 border-l border-border" />
              <Link
                to="/settings"
                search={filters}
                aria-label="User preferences"
                className="avatar"
              >
                <Settings size={14} />
              </Link>
            </div>
          </header>
          <main className="content">
            <div className="mb-5">
              <DevelopmentNotice />
            </div>
            {children}
            <footer className="footer">
              <span>MarketPulse AI · Intelligence that moves you forward.</span>
              <span>Imported rental totals</span>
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
export function GlobalFilters({ data }: { data: Overview }) {
  const { filters, update } = useMarket();
  return (
    <div className="filters">
      <div className="filter-group flex-wrap">
        <FilterSelect
          label="Location"
          value={data.location}
          options={data.locations}
          onChange={(v) => update({ location: v, category: "", product: "", competitor: "" })}
          icon={<MapPin />}
        />
        <FilterSelect
          label="Vehicle category"
          value={data.category}
          options={data.categories}
          onChange={(v) => update({ category: v, product: "", competitor: "" })}
          icon={<Car />}
        />
        <FilterSelect
          label="Competitor"
          value={filters.competitor || "All competitors"}
          options={["All competitors", ...data.brands]}
          onChange={(v) => update({ competitor: v === "All competitors" ? "" : v })}
        />
        <Select value={filters.range ?? "30"} onValueChange={(v) => update({ range: v })}>
          <SelectTrigger aria-label="Date range" className="filter-select">
            <span className="flex items-center gap-2">
              <CalendarDays />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            {["7", "14", "30", "90"].map((v) => (
              <SelectItem key={v} value={v}>
                Last {v} days
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <span className="filter-info text-[9px] text-muted-foreground flex items-center gap-1.5">
        <span className="dot text-positive" />
        As of {data.as_of}
      </span>
    </div>
  );
}
