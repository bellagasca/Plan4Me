import { NextResponse, type NextRequest } from "next/server";
import { parseIcs } from "@/lib/ical/parse";
import { NO_STORE, requireUser } from "@/lib/server/auth";
import { FeedError, fetchFeed, normalizeFeedUrl } from "@/lib/server/calendar-feed";
import { encrypt } from "@/lib/server/crypto";

export const dynamic = "force-dynamic";

/** Columns safe to send to the browser. The encrypted link is never included. */
const STATUS_COLUMNS = "source,calendar_name,calendar_time_zone,last_synced_at,last_error,created_at";

type StatusRow = {
  source: string;
  calendar_name: string | null;
  calendar_time_zone: string | null;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
};

function toStatus(row: StatusRow | null) {
  if (!row) return { connected: false as const };
  return {
    connected: true as const,
    source: row.source,
    calendarName: row.calendar_name,
    timeZone: row.calendar_time_zone,
    lastSyncedAt: row.last_synced_at,
    lastError: row.last_error,
    connectedAt: row.created_at,
  };
}

const unauthorized = () => NextResponse.json({ error: "Please sign in again." }, { status: 401, headers: NO_STORE });

/** Is a calendar connected? */
export async function GET() {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const { data, error } = await auth.supabase.from("calendar_connections").select(STATUS_COLUMNS).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE });
  return NextResponse.json(toStatus(data as StatusRow | null), { headers: NO_STORE });
}

/** Connect (or replace) the user's calendar with a private feed link. */
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth) return unauthorized();

  let body: { url?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Missing calendar link." }, { status: 400, headers: NO_STORE });
  }
  if (typeof body.url !== "string" || body.url.length > 4000) {
    return NextResponse.json({ error: "Paste your calendar's private link." }, { status: 400, headers: NO_STORE });
  }

  try {
    const { url, source } = normalizeFeedUrl(body.url);
    const text = await fetchFeed(url);
    const now = Date.now();
    const parsed = parseIcs(text, { rangeStart: now - 7 * 86_400_000, rangeEnd: now + 60 * 86_400_000 });

    const { data, error } = await auth.supabase
      .from("calendar_connections")
      .upsert(
        {
          user_id: auth.userId,
          source,
          encrypted_url: encrypt(url),
          calendar_name: parsed.name?.slice(0, 200) ?? null,
          calendar_time_zone: parsed.timeZone ?? null,
          last_synced_at: new Date().toISOString(),
          last_error: null,
        },
        { onConflict: "user_id" },
      )
      .select(STATUS_COLUMNS)
      .single();
    if (error) throw new Error(error.message);

    return NextResponse.json(
      { ...toStatus(data as StatusRow), upcomingCount: parsed.events.filter((e) => e.end > now).length },
      { headers: NO_STORE },
    );
  } catch (e) {
    const known = e instanceof FeedError || (e as Error).message === "This doesn't look like a calendar feed.";
    return NextResponse.json(
      { error: known ? (e as Error).message : "Something went wrong while connecting. Try again." },
      { status: known ? 400 : 500, headers: NO_STORE },
    );
  }
}

/** Disconnect: deletes the stored (encrypted) link. */
export async function DELETE() {
  const auth = await requireUser();
  if (!auth) return unauthorized();
  const { error } = await auth.supabase.from("calendar_connections").delete().eq("user_id", auth.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ connected: false }, { headers: NO_STORE });
}
