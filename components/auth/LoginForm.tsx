"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, FormMessage, authInput, authLabel, friendlyAuthError } from "./AuthForm";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("error") === "link" ? "That link has expired or was already used. Sign in, or request a new link." : null,
  );
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [resent, setResent] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNeedsConfirm(false);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      setNeedsConfirm(error.message.toLowerCase().includes("email not confirmed"));
      setError(friendlyAuthError(error.message));
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function resend() {
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
    });
    if (error) setError(friendlyAuthError(error.message));
    else setResent(true);
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle={
        <>
          New to Plan4Me?{" "}
          <Link href="/signup" className="font-medium text-lilac-700 underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {params.get("signedout") && !error && <FormMessage kind="info">You&apos;ve signed out.</FormMessage>}
        {params.get("deleted") && !error && <FormMessage kind="info">Your account and all of its data have been deleted.</FormMessage>}
        {error && <FormMessage kind="error">{error}</FormMessage>}
        {needsConfirm && !resent && (
          <button type="button" onClick={resend} className="text-sm font-medium text-lilac-700 underline underline-offset-4">
            Send the confirmation email again
          </button>
        )}
        {resent && <FormMessage kind="success">Sent. Check your inbox (and spam folder).</FormMessage>}

        <div>
          <label htmlFor="email" className={authLabel}>
            Email
          </label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={authInput} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className={authLabel}>
              Password
            </label>
            <Link href="/forgot-password" className="mb-1.5 text-xs text-muted hover:text-ink">
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInput}
          />
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthCard>
  );
}
