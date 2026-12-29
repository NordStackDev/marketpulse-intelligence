import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PasswordForm } from "@/components/market/settings";

const auth = vi.hoisted(() => ({ signInWithPassword: vi.fn(), updateUser: vi.fn() }));
vi.mock("@/services/auth", () => ({ auth, signOut: vi.fn(), api: vi.fn(), standalone: false }));

function change(current: string, next: string, confirm = next) {
  render(<PasswordForm />);
  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: current } });
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: next } });
  fireEvent.change(screen.getByLabelText("Repeat new password"), { target: { value: confirm } });
  fireEvent.submit(screen.getByRole("button", { name: "Change password" }).closest("form")!);
}

describe("Password change", () => {
  beforeEach(() => {
    auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
    auth.updateUser.mockReset().mockResolvedValue({ error: null });
  });
  afterEach(cleanup);

  it("rejects mismatched passwords without contacting the server", async () => {
    change("old-password", "new-password", "other-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("keeps the password when the current one is wrong", async () => {
    auth.signInWithPassword.mockResolvedValue({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    change("wrong", "new-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("current password is incorrect");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("changes the password and clears the form", async () => {
    change("old-password", "new-password");
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-password" }));
    await waitFor(() => expect(screen.getByLabelText("New password")).toHaveValue(""));
  });
});
