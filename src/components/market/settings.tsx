import { LanguagePicker } from "./language-picker";
import { useTranslation } from "@/lib/language";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { auth, signOut } from "@/services/auth";
import { MIN_PASSWORD, useAccount, useMarket } from "./context";
import { Avatar } from "./profile-menu";
import { PageHeading } from "./shell";
import { ThemePicker } from "./theme";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-section">
      <div>
        <h2>{title}</h2>
        <p className="panel-subtitle">{description}</p>
      </div>
      <div className="panel p-5">{children}</div>
    </section>
  );
}

/** Runs one account change at a time and reports the outcome. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<string | undefined>, success: string) {
    setBusy(true);
    setError("");
    try {
      const failure = await action();
      if (failure) setError(failure);
      else toast.success(success);
      return !failure;
    } catch {
      setError("Could not reach the server. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

function ErrorText({ children }: { children: string }) {
  const tr = useTranslation();

  return children ? (
    <p role="alert" className="text-sm text-destructive">
      {tr(children)}
    </p>
  ) : null;
}

function ProfileForm() {
  const tr = useTranslation();

  const { user } = useAccount();
  const [name, setName] = useState(user.name);
  const { busy, error, run } = useAction();
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const result = await auth!.updateUser({ data: { full_name: name.trim() } });
      return result.error?.message;
    }, tr("Profile saved"));
  }
  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="flex items-center gap-3">
        <Avatar large />
        <div className="min-w-0">
          <div className="truncate font-semibold">{user.name || tr("No name yet")}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="full-name">{tr("Name")}</Label>
        <Input
          id="full-name"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="account-email">{tr("Email")}</Label>
        <Input id="account-email" value={user.email} readOnly disabled />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button disabled={busy || name.trim() === user.name}>
        {busy ? tr("Saving…") : tr("Save")}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const tr = useTranslation();

  const { user } = useAccount();
  const { busy, error, setError, run } = useAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const current = String(values.get("current"));
    const next = String(values.get("next"));
    if (next !== String(values.get("confirm"))) return setError("The new passwords do not match.");
    const saved = await run(async () => {
      // Confirms the person at the keyboard, not only the open session.
      const check = await auth!.signInWithPassword({ email: user.email, password: current });
      if (check.error)
        return check.error.code === "invalid_credentials"
          ? "The current password is incorrect."
          : check.error.message;
      return (await auth!.updateUser({ password: next })).error?.message;
    }, tr("Password changed"));
    if (saved) form.reset();
  }
  return (
    <form method="post" className="space-y-5" onSubmit={submit}>
      <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
      <div className="grid gap-2">
        <Label htmlFor="current">{tr("Current password")}</Label>
        <Input
          required
          id="current"
          name="current"
          type="password"
          autoComplete="current-password"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="next">{tr("New password")}</Label>
          <Input
            required
            id="next"
            name="next"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="confirm">{tr("Repeat new password")}</Label>
          <Input
            required
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
          />
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button disabled={busy}>{busy ? tr("Changing…") : tr("Change password")}</Button>
    </form>
  );
}

function Sessions() {
  const tr = useTranslation();

  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>{tr("Sign out in every browser and on every device, including this one.")}</p>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void run(
              async () => (await signOut!("global")).error?.message,
              tr("Signed out on all devices"),
            )
          }
        >
          {tr("Sign out everywhere")}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function SettingsPage() {
  const tr = useTranslation();

  const { name, role } = useAccount();
  const { preferences, savePreferences } = useMarket();
  return (
    <>
      <PageHeading
        title={tr("Settings")}
        description={tr("Your profile, security and appearance.")}
      />
      {auth ? (
        <>
          <Section title={tr("Profile")} description={tr("How you appear in MarketPulse AI.")}>
            <ProfileForm />
          </Section>
          <Section
            title={tr("Password")}
            description={tr("Use at least {count} characters.", MIN_PASSWORD)}
          >
            <PasswordForm />
          </Section>
        </>
      ) : (
        <Section title={tr("Profile")} description={tr("How you appear in MarketPulse AI.")}>
          <p>
            {tr(
              "You are using the local development identity. Connect Supabase to manage a profile.",
            )}
          </p>
        </Section>
      )}
      <Section title={tr("Appearance")} description={tr("Saved in this browser.")}>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-medium">{tr("Theme")}</span>
            <ThemePicker />
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">{tr("Language")}</span>
            <LanguagePicker />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-5">
            <Label htmlFor="compact" className="grid gap-1.5">
              {tr("Compact layout")}
              <span className="font-normal text-muted-foreground">
                {tr("Show more rows by reducing the spacing in tables and cards.")}
              </span>
            </Label>
            <Switch
              id="compact"
              checked={preferences.compact}
              onCheckedChange={(compact) => savePreferences({ ...preferences, compact })}
            />
          </div>
        </div>
      </Section>
      <Section title={tr("Organization")} description={tr("Managed by your administrator.")}>
        <div className="flex items-center justify-between gap-4">
          <span className="min-w-0 truncate font-medium">{name}</span>
          <span className="badge capitalize">{tr(role)}</span>
        </div>
        <p className="mt-2 text-muted-foreground">
          {role === "admin"
            ? tr("You can view prices, import files and add offers.")
            : tr("You can view prices. Ask an administrator to import files or add offers.")}
        </p>
      </Section>
      {signOut && (
        <Section title={tr("Sessions")} description={tr("Use this if you lose a device.")}>
          <Sessions />
        </Section>
      )}
    </>
  );
}
