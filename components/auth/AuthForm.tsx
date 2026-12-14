"use client";

import { cx } from "@/components/ui/primitives";

export const authInput =
  "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors focus:border-lilac-300 focus:outline-none";
export const authLabel = "mb-1.5 block text-sm font-medium text-ink";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="animate-fade-up rounded-[var(--radius-card)] border border-line bg-paper p-6 shadow-[var(--shadow-soft)] sm:p-8">
      <h1 className="font-display text-3xl tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function FormMessage({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cx(
        "rounded-xl px-3.5 py-3 text-sm",
        kind === "error" && "bg-rose-100 text-rose-600",
        kind === "success" && "bg-sage-100 text-sage-600",
        kind === "info" && "bg-mist-100 text-mist-700",
      )}
    >
      {children}
    </div>
  );
}

/** Turns Supabase auth errors into plain language. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Check them and try again.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox for the link.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Try signing in.";
  if (m.includes("password should be") || m.includes("weak password")) return "Choose a stronger password: at least 8 characters.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Your new password must be different from your current one.";
  if (m.includes("fetch") || m.includes("network")) return "Couldn't reach the server. Check your connection and try again.";
  return message;
}
