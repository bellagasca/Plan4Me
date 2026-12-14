import "server-only";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user for an API route, or null. Uses the user's own session, so row level security applies. */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  return id ? { supabase, userId: id } : null;
}

export const NO_STORE = { "Cache-Control": "private, no-store" };
