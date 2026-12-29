import { createClient } from "@supabase/supabase-js";

const url = import.meta.env["VITE_SUPABASE_URL"]?.trim();
const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
export const standalone =
  import.meta.env.DEV && import.meta.env["VITE_LOCAL_AUTH"] === "true" && !url;
export const auth =
  typeof window !== "undefined" && url && key ? createClient(url, key).auth : null;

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
  const response = await fetch(
    (import.meta.env["VITE_API_URL"] ?? "http://127.0.0.1:8000") + "/api/v1/" + path,
    {
      headers,
      signal,
      ...(payload ? { method: "POST", body: csv ? payload : JSON.stringify(payload) } : {}),
    },
  );
  if (!response.ok) {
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
