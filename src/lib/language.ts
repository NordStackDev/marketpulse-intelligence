import { useSyncExternalStore } from "react";
import da from "./da.json";
import { readStored, store } from "./storage";

export const languages = { en: "English", da: "Dansk" } as const;
export type Language = keyof typeof languages;
const key = "mpai-language";
const listeners = new Set<() => void>();
let active: Language = "en";
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const language = () => active;
export const locale = () => (active === "da" ? "da-DK" : "en-GB");
export const useLanguage = () => useSyncExternalStore(subscribe, language, () => "en" as const);

function apply(next: Language) {
  active = next;
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn());
}
export function selectLanguage(next: Language) {
  store(key, next);
  apply(next);
}
export function initializeLanguage() {
  const sync = () => {
    const pref = readStored(key);
    apply(
      pref === "da" || pref === "en" ? pref : /^da(-|$)/i.test(navigator.language) ? "da" : "en",
    );
  };
  sync();
  function onStorage(e: StorageEvent) {
    if (e.key === key || e.key === null) sync();
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function translate(message: string, count?: number) {
  if (active === "en" && count === undefined) return message;
  const id = message.trim();
  if (active === "da" && count === undefined && /[0-9]/.test(id)) {
    const template = id.replace(/\d+/, "{count}");
    if (Object.hasOwn(da, template)) return translate(template, Number(id.match(/\d+/)![0]));
  }
  const text =
    active === "da" && Object.hasOwn(da, id)
      ? message.replace(id, () => da[id as keyof typeof da])
      : message;
  return count == null ? text : text.replaceAll("{count}", count.toLocaleString(locale()));
}
export function useTranslation() {
  useLanguage();
  return translate;
}
