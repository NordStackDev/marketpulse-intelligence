import { afterEach, expect, it, vi } from "vitest";
import { filterSearch } from "@/lib/market-data";
const getSession = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { getSession } }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("preserves numeric route filters and ignores invalid windows", () => {
  expect(filterSearch({ range: 14, product: 17, competitor: "Avis", unknown: 1 })).toEqual({
    range: "14",
    product: "17",
    competitor: "Avis",
  });
  expect(filterSearch({ range: "400" })).toEqual({});
});

it("requires a session and scopes requests to the selected organization", async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test");
  const { fetchOverview } = await import("@/services/market");
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", request);
  const signal = new AbortController().signal;
  getSession.mockResolvedValue({ data: { session: null } });
  await expect(fetchOverview({}, signal, "org")).rejects.toThrow("Sign in");
  expect(request).not.toHaveBeenCalled();
  getSession.mockResolvedValue({ data: { session: { access_token: "test-token" } } });
  await expect(
    fetchOverview({ location: "Billund Airport", q: "ignore" }, signal, "org"),
  ).rejects.toThrow("503");
  const [url, options] = request.mock.calls[0]!;
  expect(url).toMatch(/overview\?location=Billund\+Airport$/);
  expect(options.headers.get("Authorization")).toBe("Bearer test-token");
  expect(options.headers.get("X-Organization-ID")).toBe("org");
});
