import { LanguagePicker } from "./language-picker";
import { useTranslation } from "@/lib/language";
import { Account, type User } from "./context";
import { DevelopmentNotice } from "./development-notice";
import { WorkspaceSkeleton } from "./loading";
import { NewPassword, openedRecoveryLink, SignIn } from "./sign-in";
import { ThemePicker } from "./theme";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, auth, signOut, standalone } from "@/services/auth";
import { readStored, store } from "@/lib/storage";
import { Activity } from "lucide-react";

const organizations = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    role: z.enum(["admin", "viewer"]).default("viewer"),
  }),
);
export function AccountGate({ children }: { children: ReactNode }) {
  const tr = useTranslation();

  const navigate = useNavigate();
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>();
  const [selected, setSelected] = useState(() => readStored("organization"));
  const [recovering, setRecovering] = useState(openedRecoveryLink);
  useEffect(() => {
    if (!auth) {
      setUser(standalone ? { id: "local", email: "", name: "Local user" } : null);
      return;
    }
    let previous: string | undefined;
    const { data } = auth.onAuthStateChange((_event, session) => {
      if (previous && previous !== session?.user.id) {
        client.clear();
        setSelected(readStored("organization"));
      }
      previous = session?.user.id;
      setUser(
        session && {
          id: session.user.id,
          email: session.user.email ?? "",
          name: String(session.user.user_metadata["full_name"] ?? ""),
        },
      );
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  const orgs = useQuery({
    queryKey: ["organizations", user?.id],
    enabled: Boolean(user),
    retry: false,
    queryFn: async ({ signal }) => organizations.parse(await api("organizations", signal)),
  });
  const active = orgs.data?.find((o) => o.id === selected) ?? orgs.data?.[0];
  const loginTitle = tr(recovering ? "Choose a new password" : "Sign in");
  useEffect(() => {
    if (user === null || recovering) document.title = loginTitle + " · MarketPulse AI";
  }, [user, recovering, loginTitle]);
  if (user && active && !orgs.isError && !recovering) {
    return (
      <Account.Provider
        key={user.id + active.id}
        value={{
          ...active,
          user: standalone ? { ...user, name: tr("Local user") } : user,
          organizations: orgs.data!,
          selectOrganization: (id) => {
            setSelected(id);
            store("organization", id);
            void navigate({ to: "/", search: {} });
          },
        }}
      >
        {children}
      </Account.Provider>
    );
  }
  if (user === undefined || (user && orgs.isPending && !recovering)) return <WorkspaceSkeleton />;
  return (
    <main className="grid min-h-screen place-items-center p-5 pt-20">
      <div className="absolute right-5 top-5 flex items-center gap-3">
        <LanguagePicker />
        <ThemePicker iconOnly />
      </div>
      <section className="panel w-full max-w-sm space-y-5 p-7">
        <h1 className="flex items-center gap-3">
          <span className="brand-mark">
            <Activity size={21} />
          </span>
          <span>
            MarketPulse <span className="text-primary">AI</span>
          </span>
        </h1>
        <DevelopmentNotice />
        {!user ? (
          auth ? (
            <SignIn onSignedIn={() => setRecovering(false)} />
          ) : (
            <p>
              {tr(
                "Connect Supabase to open your workspace. See the project README for configuration.",
              )}
            </p>
          )
        ) : recovering ? (
          <NewPassword email={user.email} onSaved={() => setRecovering(false)} />
        ) : orgs.isError ? (
          <div role="alert">
            {tr("Could not load organizations.")}{" "}
            <button className="text-link" onClick={() => orgs.refetch()}>
              {tr("Retry")}
            </button>
          </div>
        ) : (
          <p>{tr("No organization membership. Contact your administrator.")}</p>
        )}
        {user && signOut && (
          <button className="text-link" onClick={() => void signOut?.("local")}>
            {tr("Sign out")}
          </button>
        )}
      </section>
    </main>
  );
}
