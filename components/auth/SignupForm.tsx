"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { AuthCard, FormMessage, authInput, authLabel, friendlyAuthError } from "./AuthForm";

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Choose a password with at least 8 characters.");
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        data: { display_name: name.trim() },
      },
    });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error.message));
    if (data.session) {
      // Email confirmation is turned off in Supabase: signed in right away.
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <AuthCard title="Check your email" subtitle={<>We sent a confirmation link to <span className="font-medium text-ink">{sentTo}</span>.</>}>
        <p className="text-sm leading-relaxed text-muted">
          Open it on this device to finish creating your account. If it doesn&apos;t arrive in a few minutes, check your spam folder.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-lilac-700 underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle={
        <>
          Already have one?{" "}
          <Link href="/login" className="font-medium text-lilac-700 underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <FormMessage kind="error">{error}</FormMessage>}
        <div>
          <label htmlFor="name" className={authLabel}>
            Your first name
          </label>
          <input id="name" autoComplete="given-name" required value={name} onChange={(e) => setName(e.target.value)} className={authInput} />
        </div>
        <div>
          <label htmlFor="email" className={authLabel}>
            Email
          </label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={authInput} />
        </div>
        <div>
          <label htmlFor="password" className={authLabel}>
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInput}
          />
          <p className="mt-1.5 text-xs text-muted">At least 8 characters.</p>
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-center text-xs text-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
            Privacy
          </Link>{" "}
          pages.
        </p>
      </form>
    </AuthCard>
  );
}
