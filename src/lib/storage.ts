/** Per-browser choices. Storage can be blocked, so reads and writes never throw. */
export function readStored(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice still applies until the page is reloaded.
  }
}
