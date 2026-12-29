import { LanguagePicker } from "./language-picker";
import { useTranslation } from "@/lib/language";
import { Link } from "@tanstack/react-router";
import { Building2, Check, LogOut, Settings } from "lucide-react";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { signOut } from "@/services/auth";
import { useAccount, useMarket } from "./context";
import { ThemePicker } from "./theme";

function initials(name: string) {
  const words = name
    .split("@")[0]!
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words.at(-1)![0]! : (words[0] ?? "?");
  return letters.slice(0, 2).toUpperCase();
}

export function Avatar({ large = false }: { large?: boolean }) {
  const { user } = useAccount();
  return (
    <span className={`profile-avatar ${large ? "large" : ""}`} aria-hidden="true">
      {initials(user.name || user.email)}
    </span>
  );
}

export function ProfileMenu() {
  const tr = useTranslation();

  const { id, user, organizations, selectOrganization } = useAccount();
  const { filters } = useMarket();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="profile-trigger" aria-label={tr("Open profile menu")}>
        <Avatar />
      </PopoverTrigger>
      <PopoverContent align="end" className="profile-menu" aria-label={tr("Profile")}>
        <div className="flex items-center gap-3 p-4">
          <Avatar large />
          <div className="min-w-0">
            <div className="truncate font-semibold">{user.name || user.email}</div>
            {user.name && user.email && (
              <div className="truncate text-xs text-muted-foreground">{user.email}</div>
            )}
          </div>
        </div>
        <div className="menu-section" role="group" aria-label={tr("Organization")}>
          {organizations.map((org) => (
            <button
              key={org.id}
              type="button"
              className="menu-item"
              aria-pressed={org.id === id}
              disabled={organizations.length === 1}
              onClick={() => {
                setOpen(false);
                if (org.id !== id) selectOrganization(org.id);
              }}
            >
              <Building2 />
              <span className="min-w-0 flex-1 truncate">{org.name}</span>
              {organizations.length > 1 && org.id === id && <Check className="text-primary" />}
              <span className="badge capitalize">{tr(org.role)}</span>
            </button>
          ))}
        </div>
        <div className="menu-section flex items-center justify-between px-4 py-3">
          <span>{tr("Theme")}</span>
          <ThemePicker iconOnly />
        </div>
        <div className="menu-section flex items-center justify-between px-4 py-3">
          <span>{tr("Language")}</span>
          <LanguagePicker />
        </div>
        <div className="menu-section">
          <Link
            to="/settings"
            search={filters}
            className="menu-item"
            onClick={() => setOpen(false)}
          >
            <Settings />
            {tr("Settings")}
          </Link>
          {signOut && (
            <button type="button" className="menu-item" onClick={() => void signOut?.("local")}>
              <LogOut />
              {tr("Sign out")}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
