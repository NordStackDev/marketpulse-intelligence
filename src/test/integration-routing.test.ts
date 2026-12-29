import { afterEach, expect, it, vi } from "vitest";
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: "test-only" } } }) },
  }),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});
it.each([true, false])(
  "routes only development integrations locally with override %s",
  async (local) => {
    vi.stubEnv("VITE_LOCAL_INTEGRATIONS", String(local));
    vi.stubEnv("VITE_API_URL", "https://api.example.invalid");
    vi.stubEnv("VITE_SUPABASE_URL", "https://auth.example.invalid");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test");
    const request = vi.fn(async (_url: string, _options: RequestInit) => Response.json({}));
    vi.stubGlobal("fetch", request);
    const { api } = await import("@/services/auth");
    for (const path of [
      "integrations/airports",
      "integrations/travel",
      "integrations",
      "dashboard/overview",
      "data-sources/runs",
    ]) {
      await api(path, new AbortController().signal, "org");
      const [url, options] = request.mock.calls.at(-1)!;
      const expected =
        local && path.startsWith("integrations")
          ? "http://127.0.0.1:8185"
          : "https://api.example.invalid";
      expect(url).toBe(expected + "/api/v1/" + path);
      expect(new Headers(options.headers).get("Authorization")).toBe("Bearer test-only");
      expect(new Headers(options.headers).get("X-Organization-ID")).toBe("org");
    }
  },
);
