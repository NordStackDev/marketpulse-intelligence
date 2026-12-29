import { createContext, useContext } from "react";
import type { Filters } from "@/lib/market-data";
type Organization = { id: string; name: string; role: "admin" | "viewer" };
export type User = { id: string; email: string; name: string };
/** The active organization, plus the signed-in user and their other organizations. */
export const Account = createContext<
  Organization & {
    user: User;
    organizations: Organization[];
    selectOrganization: (id: string) => void;
  }
>({
  id: "",
  name: "",
  role: "viewer",
  user: { id: "", email: "", name: "" },
  organizations: [],
  selectOrganization: () => {},
});
/** Supabase accepts 6. Every password form here asks for more. */
export const MIN_PASSWORD = 8;
export const useAccount = () => useContext(Account);

type Preferences = {
  compact: boolean;
  currency: string;
  notifications: boolean;
};
export const defaults: Preferences = {
  compact: false,
  currency: "DKK",
  notifications: true,
};
export const Context = createContext<{
  filters: Filters;
  /** keepPosition leaves the page scrolled where it is, for changes made inside a table. */
  update: (patch: Filters, options?: { keepPosition?: boolean }) => void;
  preferences: Preferences;
  savePreferences: (p: Preferences) => void;
  read: number[];
  markRead: (id: number) => void;
}>({
  filters: {},
  update: () => {},
  preferences: defaults,
  savePreferences: () => {},
  read: [],
  markRead: () => {},
});
export const useMarket = () => useContext(Context);
