/**
 * Gets approved Plan4Me times into the user's own calendar.
 * Plan4Me only has read access to calendars (private feed links), so instead of
 * writing silently it prepares the event and the user saves it with one click:
 *  - Google Calendar: a pre-filled "new event" page.
 *  - Apple Calendar / Outlook / others: a standard .ics file that opens in Calendar.
 */

export interface ExportEvent {
  /** Stable id, so re-importing the same .ics updates instead of duplicating. */
  uid: string;
  title: string;
  start: Date;
  end: Date;
  details?: string;
}

/** UTC timestamp in iCalendar basic format: 20261216T190000Z */
export function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function googleCalendarUrl(e: ExportEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${icsStamp(e.start)}/${icsStamp(e.end)}`,
    details: e.details ?? "Planned with Plan4Me",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines longer than 75 octets, as the iCalendar format requires. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function buildIcs(events: ExportEvent[], now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Plan4Me//Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@plan4me`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART:${icsStamp(e.start)}`,
      `DTEND:${icsStamp(e.end)}`,
      `SUMMARY:${escapeText(e.title)}`,
      `DESCRIPTION:${escapeText(e.details ?? "Planned with Plan4Me")}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Starts a download of an .ics file in the browser. */
export function downloadIcs(filename: string, events: ExportEvent[]): void {
  const blob = new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[^\w\- ]+/g, "").trim().slice(0, 60) + ".ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * True when a calendar event is the user's own saved copy of a Plan4Me time
 * (same title, same start and end within a minute), so it isn't treated as a clash.
 */
export function isCopyOf(event: { title: string; start: Date; end: Date }, planned: { title: string; start: Date; end: Date }): boolean {
  const close = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) < 60_000;
  return event.title.trim().toLowerCase() === planned.title.trim().toLowerCase() && close(event.start, planned.start) && close(event.end, planned.end);
}
