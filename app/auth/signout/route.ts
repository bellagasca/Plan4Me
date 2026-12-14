import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) await supabase.auth.signOut();

  revalidatePath("/", "layout");
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "?signedout=1";
  return NextResponse.redirect(url, { status: 303 });
}
