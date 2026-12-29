import { Account } from "./context";
import { DevelopmentNotice } from "./development-notice";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, auth, standalone } from "@/services/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const organizations = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    role: z.enum(["admin", "viewer"]).default("viewer"),
  }),
);
function Login() {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      method="post"
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setBusy(true);
        try {
          const result = await auth!.signInWithPassword({
            email: String(form.get("email")),
            password: String(form.get("password")),
          });
          setError(Boolean(result.error));
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Sign in to your workspace</h2>
      <Input
        required
        type="email"
        name="email"
        aria-label="Email"
        placeholder="Email"
        autoComplete="email"
      />
      <Input
        required
        type="password"
        name="password"
        aria-label="Password"
        placeholder="Password"
        autoComplete="current-password"
      />
      {error && <p role="alert">Sign-in failed. Check your credentials and connection.</p>}
      <Button disabled={busy}>Sign in</Button>
    </form>
  );
}

export function AccountGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [user, setUser] = useState<string | null>();
  const [selected, setSelected] = useState("");
  useEffect(() => {
    if (!auth) {
      setUser(standalone ? "local" : null);
      return;
    }
    let previous: string | undefined;
    const { data } = auth.onAuthStateChange((_event, session) => {
      if (previous && previous !== session?.user.id) {
        client.clear();
        setSelected("");
      }
      previous = session?.user.id;
      setUser(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  const orgs = useQuery({
    queryKey: ["organizations", user],
    enabled: Boolean(user),
    retry: false,
    queryFn: async ({ signal }) => organizations.parse(await api("organizations", signal)),
  });
  const active = orgs.data?.find((o) => o.id === selected) ?? orgs.data?.[0];
  const logout = auth && (
    <button className="text-link" onClick={() => auth?.signOut({ scope: "local" })}>
      Sign out
    </button>
  );
  if (user && active && !orgs.isError) {
    const controls = (
      <>
        {orgs.data!.length > 1 && (
          <select
            className="max-w-32 text-xs"
            aria-label="Organization"
            value={active.id}
            onChange={(event) => {
              setSelected(event.target.value);
              void navigate({ to: "/", search: {} });
            }}
          >
            {orgs.data!.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        )}
        {logout}
      </>
    );
    return (
      <Account.Provider key={user + active.id} value={{ ...active, controls }}>
        {children}
      </Account.Provider>
    );
  }
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <section className="panel w-full max-w-sm space-y-5 p-7">
        <h1>
          MarketPulse <span className="text-primary">AI</span>
        </h1>
        <DevelopmentNotice />
        {user === undefined ? (
          <p>Loading workspace…</p>
        ) : !user ? (
          auth ? (
            <Login />
          ) : (
            <p>
              Connect Supabase to open your workspace. See the project README for configuration.
            </p>
          )
        ) : orgs.isError ? (
          <div role="alert">
            Could not load organizations.{" "}
            <button className="text-link" onClick={() => orgs.refetch()}>
              Retry
            </button>
          </div>
        ) : orgs.isPending ? (
          <p>Loading organizations…</p>
        ) : (
          <p>No organization membership. Contact your administrator.</p>
        )}
        {user && logout}
      </section>
    </main>
  );
}
