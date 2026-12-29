import { useTranslation } from "@/lib/language";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const KEY = "theme";
const options = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;
type Theme = (typeof options)[number]["value"];

/** Runs in <head> before first paint, so dark mode never flashes white. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

const listeners = new Set<() => void>();
// Used only when storage is blocked, so the choice still applies until reload.
let fallback: Theme = "system";

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return fallback;
  }
}

function applyTheme() {
  const theme = readTheme();
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  listeners.forEach((listener) => listener());
}

function setTheme(theme: Theme) {
  fallback = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // See fallback.
  }
  applyTheme();
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
    window.addEventListener("storage", applyTheme);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.matchMedia("(prefers-color-scheme: dark)").removeEventListener("change", applyTheme);
      window.removeEventListener("storage", applyTheme);
    }
  };
}

export function ThemePicker({ iconOnly = false }: { iconOnly?: boolean }) {
  const tr = useTranslation();

  const theme = useSyncExternalStore(subscribe, readTheme, () => "system" as const);
  return (
    <div className="segmented" role="group" aria-label={tr("Theme")}>
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          className={`flex items-center gap-1.5 ${theme === value ? "selected" : ""}`}
          aria-pressed={theme === value}
          aria-label={tr(label)}
          title={tr(label)}
          onClick={() => setTheme(value)}
        >
          <Icon size={14} />
          {!iconOnly && tr(label)}
        </button>
      ))}
    </div>
  );
}
