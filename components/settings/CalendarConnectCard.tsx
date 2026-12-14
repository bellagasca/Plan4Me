"use client";

import { useState } from "react";
import { IconCalendar, IconCheck, IconLock } from "@/components/icons";
import { Button, Card, CardHeader, cx } from "@/components/ui/primitives";
import { useAppData, type CalendarSource } from "@/lib/store";

const SOURCE_LABEL: Record<CalendarSource, string> = {
  google: "Google Calendar",
  apple: "Apple Calendar (iCloud)",
  outlook: "Outlook calendar",
};

const inputCls =
  "w-full rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors focus:border-lilac-300 focus:bg-paper focus:outline-none";

function timeAgo(iso: string | null): string {
  if (!iso) return "not yet";
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

function GoogleSteps() {
  return (
    <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
      <li>
        On a computer, open{" "}
        <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noreferrer" className="font-medium text-lilac-700 underline underline-offset-4">
          Google Calendar settings
        </a>
        .
      </li>
      <li>On the left, under “Settings for my calendars”, click your calendar’s name.</li>
      <li>Click <span className="font-medium text-ink">Integrate calendar</span>.</li>
      <li>
        Under <span className="font-medium text-ink">Secret address in iCal format</span>, click the eye or copy icon and copy the link. It ends in{" "}
        <code className="rounded bg-stone-100 px-1">.ics</code>.
      </li>
      <li>Paste it below.</li>
    </ol>
  );
}

function AppleSteps() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted">
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>On iPhone: open Calendar, tap <span className="font-medium text-ink">Calendars</span>, then the ⓘ next to your calendar. On a Mac: right-click the calendar in Calendar and choose <span className="font-medium text-ink">Share Calendar</span>.</li>
        <li>Turn on <span className="font-medium text-ink">Public Calendar</span>, then copy or share the link (it starts with webcal://).</li>
        <li>Paste it below.</li>
      </ol>
      <p className="rounded-xl bg-peach-100/70 p-3 text-xs text-peach-600">
        Apple’s only option is a “public” link: anyone who has the exact link can view that calendar. It isn’t listed anywhere, and you can turn it off at any time, which also disconnects Plan4Me.
      </p>
    </div>
  );
}

export function CalendarConnectCard() {
  const { calendar, calendarSyncing, calendarError, connectCalendar, disconnectCalendar, refreshCalendar, events } = useAppData();
  const [tab, setTab] = useState<"google" | "apple">("google");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  async function onConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim()) return setError("Paste your calendar link first.");
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const { upcomingCount } = await connectCalendar(link);
      setLink("");
      setReplacing(false);
      setSuccess(
        upcomingCount
          ? `Connected. Found ${upcomingCount} upcoming event${upcomingCount === 1 ? "" : "s"} in the next two months.`
          : "Connected. No events found in the next two months. If that's wrong, check you copied the right calendar.",
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onDisconnect() {
    setBusy(true);
    setError(null);
    try {
      await disconnectCalendar();
      setSuccess("Disconnected. Your calendar link was deleted from Plan4Me.");
      setConfirmDisconnect(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const showForm = !calendar.connected || replacing;

  return (
    <Card className="animate-fade-up [animation-delay:60ms]">
      <div id="calendar" className="scroll-mt-24" />
      <CardHeader title="Your calendar" icon={<IconCalendar size={18} />} />

      {calendar.connected && (
        <div className="mb-4 rounded-2xl bg-sage-100/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-sage-600">
            <IconCheck size={16} /> Connected to {SOURCE_LABEL[calendar.source]}
          </p>
          {calendar.calendarName && <p className="mt-1 text-sm text-ink">{calendar.calendarName}</p>}
          <p className="mt-1 text-xs text-muted">
            {calendarSyncing ? "Updating…" : `Updated ${timeAgo(calendar.lastSyncedAt)}`} · {events.length} event
            {events.length === 1 ? "" : "s"} loaded
          </p>
          {calendarError && <p className="mt-2 text-xs text-rose-600">{calendarError}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={calendarSyncing} onClick={() => refreshCalendar()}>
              Refresh now
            </Button>
            {!replacing && (
              <Button variant="ghost" size="sm" onClick={() => setReplacing(true)}>
                Use a different link
              </Button>
            )}
            {confirmDisconnect ? (
              <span className="flex items-center gap-2">
                <Button size="sm" disabled={busy} onClick={onDisconnect} className="bg-rose-600 hover:bg-rose-600/90">
                  Yes, disconnect
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDisconnect(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDisconnect(true)}>
                Disconnect
              </Button>
            )}
          </div>
        </div>
      )}

      {success && !error && (
        <p role="status" className="mb-4 rounded-xl bg-sage-100 px-3.5 py-3 text-sm text-sage-600">
          {success}
        </p>
      )}

      {showForm && (
        <>
          {!calendar.connected && (
            <p className="mb-4 text-sm leading-relaxed text-muted">
              Paste your calendar’s private link. Plan4Me reads your events to find free time. It can’t change or delete anything in your calendar.
            </p>
          )}
          <div role="tablist" aria-label="Calendar type" className="mb-4 inline-flex rounded-full border border-line bg-paper p-1">
            {(["google", "apple"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cx(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                  tab === t ? "bg-ink text-cream" : "text-muted hover:text-ink",
                )}
              >
                {t === "google" ? "Google" : "Apple"}
              </button>
            ))}
          </div>
          {tab === "google" ? <GoogleSteps /> : <AppleSteps />}

          <form onSubmit={onConnect} className="mt-4 space-y-3">
            <label htmlFor="calendar-link" className="sr-only">
              Calendar link
            </label>
            <input
              id="calendar-link"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder={tab === "google" ? "https://calendar.google.com/calendar/ical/…/basic.ics" : "webcal://p00-caldav.icloud.com/published/…"}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className={inputCls}
            />
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Checking link…" : calendar.connected ? "Switch calendar" : "Connect calendar"}
              </Button>
              {replacing && (
                <Button variant="ghost" size="sm" onClick={() => setReplacing(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </>
      )}

      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <IconLock size={14} className="mt-0.5 shrink-0" />
        <span>
          Your link is encrypted before it’s saved and is only ever used by Plan4Me’s server. It’s never shown again, even to you. To cut off access completely, disconnect here or reset the link in your calendar’s settings.
        </span>
      </p>
    </Card>
  );
}
