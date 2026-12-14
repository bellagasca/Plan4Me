import { NextResponse, type NextRequest } from "next/server";
import { parseIcs } from "@/lib/ical/parse";
import { isValidTimeZone } from "@/lib/ical/timezone";
import { NO_STORE, requireUser } from "@/lib/server/auth";
import { FeedError, fetchFeed } from "@/lib/server/calendar-feed";
import { decrypt } from "@/lib/server/crypto";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;
const MAX_RANGE = 400 * DAY;

const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Events from the user's connected calendar between ?from and ?to (ISO dates). */
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: "Please sign in again." }, { status: 401, headers: NO_STORE });

  const params = request.nextUrl.searchParams;
  const from = Date.parse(params.get("from") ?? "");
  const to = Date.parse(params.get("to") ?? "");
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > MAX_RANGE) {
    return NextResponse.json({ error: "Invalid date range." }, { status: 400, headers: NO_STORE });
  }
  const tzParam = params.get("tz") ?? "";
  const viewerTz = tzParam && isValidTimeZone(tzParam) ? tzParam : "UTC";

  const { data: row, error } = await auth.supabase
    .from("calendar_connections")
    .select("encrypted_url")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE });
  if (!row) return NextResponse.json({ connected: false, events: [] }, { headers: NO_STORE });

  try {
    const text = await fetchFeed(decrypt((row as { encrypted_url: string }).encrypted_url));
    const parsed = parseIcs(text, { rangeStart: from, rangeEnd: to, fallbackTimeZone: viewerTz });
    const syncedAt = new Date().toISOString();
    await auth.supabase
      .from("calendar_connections")
      .update({ last_synced_at: syncedAt, last_error: null, calendar_name: parsed.name?.slice(0, 200) ?? null })
      .eq("user_id", auth.userId);

    return NextResponse.json(
      {
        connected: true,
        syncedAt,
        calendarName: parsed.name ?? null,
        events: parsed.events.map((e) =>
          e.allDay
            ? { id: e.id, title: e.title, location: e.location, allDay: true, busy: false, startDate: isoDate(e.start), endDate: isoDate(Math.max(e.end, e.start + DAY)) }
            : { id: e.id, title: e.title, location: e.location, allDay: false, busy: e.busy, start: new Date(e.start).toISOString(), end: new Date(e.end).toISOString() },
        ),
      },
      { headers: NO_STORE },
    );
  } catch (e) {
    const message =
      e instanceof FeedError || (e as Error).message === "This doesn't look like a calendar feed."
        ? (e as Error).message
        : "Couldn't read your calendar right now.";
    await auth.supabase.from("calendar_connections").update({ last_error: message.slice(0, 500) }).eq("user_id", auth.userId);
    return NextResponse.json({ connected: true, error: message, events: [] }, { status: 502, headers: NO_STORE });
  }
}
