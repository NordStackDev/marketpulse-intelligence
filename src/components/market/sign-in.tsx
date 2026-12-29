import { useTranslation } from "@/lib/language";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auth } from "@/services/auth";
import { MIN_PASSWORD } from "./context";

/** Read before Supabase consumes the hash that password emails link back with. */
const hash = new URLSearchParams(
  typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, ""),
);
export const openedRecoveryLink = hash.get("type") === "recovery" && hash.has("access_token");
const failedLink = hash.has("error_code") || hash.has("error");

function ErrorText({ children }: { children: string }) {
  const tr = useTranslation();

  return children ? (
    <p role="alert" className="text-destructive">
      {tr(children)}
    </p>
  ) : null;
}

/** Runs the submitted action once at a time. The action returns an error message, if any. */
function useSubmit(action: (values: FormData) => Promise<string | undefined>, initial = "") {
  const [error, setError] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      setError((await action(values)) ?? "");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, onSubmit };
}

function EmailField({ initial, onChange }: { initial: string; onChange: (v: string) => void }) {
  const tr = useTranslation();

  return (
    <div className="grid gap-2">
      <Label htmlFor="email">{tr("Email")}</Label>
      <Input
        required
        id="email"
        type="email"
        name="email"
        autoComplete="email"
        value={initial}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function PasswordRequest({ email, setEmail }: { email: string; setEmail: (v: string) => void }) {
  const tr = useTranslation();

  const [sent, setSent] = useState(false);
  const { busy, error, onSubmit } = useSubmit(async () => {
    const result = await auth!.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/",
    });
    if (result.error) return result.error.message;
    setSent(true);
    return undefined;
  });
  if (sent)
    return (
      <div role="status" className="space-y-2">
        <h2>{tr("Check your email")}</h2>
        <p className="text-muted-foreground">
          {tr("If")} {email} {tr("has an account, a link to choose a new password is on its way.")}
        </p>
      </div>
    );
  return (
    <form method="post" className="space-y-4" onSubmit={onSubmit}>
      <h2>{tr("Reset your password")}</h2>
      <EmailField initial={email} onChange={setEmail} />
      <ErrorText>{error}</ErrorText>
      <Button className="w-full" disabled={busy}>
        {busy ? tr("Sending…") : tr("Send reset link")}
      </Button>
    </form>
  );
}

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const tr = useTranslation();

  const [email, setEmail] = useState("");
  const [forgot, setForgot] = useState(false);
  const { busy, error, onSubmit } = useSubmit(
    async (values) => {
      const result = await auth!.signInWithPassword({
        email,
        password: String(values.get("password")),
      });
      if (result.error) return "Sign-in failed. Check your credentials and connection.";
      onSignedIn();
      return undefined;
    },
    failedLink ? "This link has expired or was already used. Request a new one." : "",
  );
  if (forgot)
    return (
      <div className="space-y-4">
        <PasswordRequest email={email} setEmail={setEmail} />
        <button type="button" className="text-link" onClick={() => setForgot(false)}>
          {tr("Back to sign in")}
        </button>
      </div>
    );
  return (
    <form method="post" className="space-y-4" onSubmit={onSubmit}>
      <h2>{tr("Sign in to your workspace")}</h2>
      <EmailField initial={email} onChange={setEmail} />
      <div className="grid gap-2">
        <Label htmlFor="password">{tr("Password")}</Label>
        <Input
          required
          id="password"
          type="password"
          name="password"
          autoComplete="current-password"
        />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button className="w-full" disabled={busy}>
        {busy ? tr("Signing in…") : tr("Sign in")}
      </Button>
      <button type="button" className="text-link" onClick={() => setForgot(true)}>
        {tr("Forgot password?")}
      </button>
    </form>
  );
}

/** Shown after a reset link, where the email itself proves who the person is. */
export function NewPassword({ email, onSaved }: { email: string; onSaved: () => void }) {
  const tr = useTranslation();

  const { busy, error, onSubmit } = useSubmit(async (values) => {
    const password = String(values.get("next"));
    if (password !== String(values.get("confirm"))) return "The new passwords do not match.";
    const result = await auth!.updateUser({ password });
    if (result.error) return result.error.message;
    toast.success(tr("Password changed"));
    onSaved();
    return undefined;
  });
  return (
    <form method="post" className="space-y-4" onSubmit={onSubmit}>
      <h2>{tr("Choose a new password")}</h2>
      <p className="text-muted-foreground">
        {tr("For")} {email}
      </p>
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      {[
        ["next", tr("New password")],
        ["confirm", tr("Repeat new password")],
      ].map(([id, label]) => (
        <div key={id} className="grid gap-2">
          <Label htmlFor={id}>{label}</Label>
          <Input
            required
            id={id}
            name={id}
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
          />
        </div>
      ))}
      <ErrorText>{error}</ErrorText>
      <Button className="w-full" disabled={busy}>
        {busy ? tr("Saving…") : tr("Save password")}
      </Button>
    </form>
  );
}
