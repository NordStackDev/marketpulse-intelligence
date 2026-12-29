import { createContext, useContext, type ReactNode } from "react";
import type { Filters } from "@/lib/market-data";
export const Account = createContext({
  id: "",
  name: "",
  role: "viewer",
  controls: null as ReactNode,
});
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
  update: (patch: Filters) => void;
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
