import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AppDataProvider } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

// Personal pages: never shown in search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  // proxy.ts already sends signed-out visitors to /login; this is a second guard.
  if (!claims?.sub) redirect("/login");

  const account = { id: claims.sub, email: (claims.email as string | undefined) ?? "" };

  return (
    <AppShell email={account.email}>
      <AppDataProvider account={account}>{children}</AppDataProvider>
    </AppShell>
  );
}
