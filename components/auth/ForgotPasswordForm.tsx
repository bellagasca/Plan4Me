"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, FormMessage, authInput, authLabel, friendlyAuthError } from "./AuthForm";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/update-password`,
    });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error.message));
    setSent(true);
  }

  return (
    <AuthCard title="Reset your password" subtitle="We'll email you a link to choose a new one.">
      {sent ? (
        <FormMessage kind="success">If an account exists for {email.trim()}, a reset link is on its way. Open it on this device.</FormMessage>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <FormMessage kind="error">{error}</FormMessage>}
          <div>
            <label htmlFor="email" className={authLabel}>
              Email
            </label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={authInput} />
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
      <Link href="/login" className="mt-6 inline-block text-sm text-muted hover:text-ink">
        Back to sign in
      </Link>
    </AuthCard>
  );
}
