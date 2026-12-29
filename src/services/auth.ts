import { createClient } from "@supabase/supabase-js";

const url = import.meta.env["VITE_SUPABASE_URL"]?.trim();
const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
export const standalone =
  import.meta.env.DEV && import.meta.env["VITE_LOCAL_AUTH"] === "true" && !url;
export const auth =
  typeof window !== "undefined" && url && key ? createClient(url, key).auth : null;
/** Null for the local development identity, which has no session to end. */
export const signOut = auth && ((scope: "local" | "global") => auth.signOut({ scope }));

export async function api(
  path: string,
  signal: AbortSignal,
  organization?: string,
  payload?: File | Record<string, unknown>,
): Promise<unknown> {
  const headers = new Headers();
  if (!standalone) {
    const session = (await auth?.getSession())?.data.session;
    if (!session) throw new Error("Sign in required");
    headers.set("Authorization", "Bearer " + session.access_token);
  }
  if (organization) headers.set("X-Organization-ID", organization);
  const csv = payload && payload instanceof File;
  if (payload) headers.set("Content-Type", csv ? "text/csv" : "application/json");
  const localIntegrations =
    import.meta.env.DEV &&
    import.meta.env["VITE_LOCAL_INTEGRATIONS"] === "true" &&
    !standalone &&
    (path === "integrations" || path.startsWith("integrations/"));
  const origin = localIntegrations
    ? "http://127.0.0.1:8185"
    : (import.meta.env["VITE_API_URL"] ?? "http://127.0.0.1:8000");
  const response = await fetch(origin + "/api/v1/" + path, {
    headers,
    signal,
    ...(payload ? { method: "POST", body: csv ? payload : JSON.stringify(payload) } : {}),
  });
  if (!response.ok) {
    if (response.status === 404 && path.startsWith("integrations/")) {
      throw new Error("The selected API does not include this integration.");
    }
    const body = await response.json().catch(() => null);
    if (response.status === 422 && Array.isArray(body?.detail)) {
      const issue = body.detail[0];
      const field = issue?.loc?.slice(1).join(" ");
      throw new Error(
        [field, issue?.msg].filter(Boolean).join(" · ") || "Check the observation fields.",
      );
    }
    if (response.status < 500 && typeof body?.detail === "string") throw new Error(body.detail);
    throw new Error("Market API returned " + response.status);
  }
  return response.json();
}
