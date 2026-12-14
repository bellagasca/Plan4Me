"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, FormMessage, authInput, authLabel, friendlyAuthError } from "./AuthForm";

export function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Choose a password with at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error.message));
    setDone(true);
    setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 1200);
  }

  return (
    <AuthCard title="Choose a new password">
      {done ? (
        <FormMessage kind="success">Password updated. Taking you to your dashboard…</FormMessage>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <FormMessage kind="error">{error}</FormMessage>}
          <div>
            <label htmlFor="password" className={authLabel}>
              New password
            </label>
            <input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={authInput} />
          </div>
          <div>
            <label htmlFor="confirm" className={authLabel}>
              Confirm new password
            </label>
            <input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={authInput} />
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
      <Link href="/settings" className="mt-6 inline-block text-sm text-muted hover:text-ink">
        Back to settings
      </Link>
    </AuthCard>
  );
}
