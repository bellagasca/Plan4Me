/**
 * Reads an iCalendar (.ics) feed, such as Google Calendar's "secret address"
 * or an iCloud shared calendar, and returns concrete events within a window.
 * Handles time zones, all-day events, repeating events, skipped dates (EXDATE),
 * moved or cancelled single occurrences (RECURRENCE-ID) and "free" events.
 */
import { expandRRule, parseRRule } from "./rrule";
import { resolveTimeZone, utcToWall, wallToUtc } from "./timezone";

const DAY = 86_400_000;

export interface IcsEvent {
  /** Unique per occurrence. */
  id: string;
  title: string;
  location?: string;
  /** UTC milliseconds. For all-day events, midnight UTC of the first day. */
  start: number;
  end: number;
  allDay: boolean;
  /** False for events marked "free" (TRANSP:TRANSPARENT). */
  busy: boolean;
}

export interface ParsedCalendar {
  name?: string;
  timeZone?: string;
  events: IcsEvent[];
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

interface DateValue {
  /** Naive wall-clock ms. */
  naive: number;
  /** IANA zone, "UTC", or null for floating times. */
  tz: string | null;
  allDay: boolean;
}

interface RawEvent {
  props: Map<string, Prop[]>;
}

function unfold(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]/g, "")
    .split("\n")
    .filter((l) => l.length > 0);
}

function parseLine(line: string): Prop | null {
  // NAME;PARAM=VALUE;PARAM="quoted:value":VALUE
  let i = 0;
  let inQuotes = false;
  for (; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ":" && !inQuotes) break;
  }
  if (i >= line.length) return null;
  const head = line.slice(0, i);
  const value = line.slice(i + 1);
  const segments = head.match(/(?:[^;"]|"[^"]*")+/g) ?? [];
  const name = (segments.shift() ?? "").toUpperCase();
  const params: Record<string, string> = {};
  for (const seg of segments) {
    const eq = seg.indexOf("=");
    if (eq > 0) params[seg.slice(0, eq).toUpperCase()] = seg.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name, params, value };
}

function unescapeText(v: string): string {
  return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
}

function parseDate(prop: Prop, defaultTz: string | null): DateValue | null {
  const v = prop.value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  const allDay = prop.params.VALUE === "DATE" || !h;
  const naive = Date.UTC(+y, +mo - 1, +d, h ? +h : 0, mi ? +mi : 0, s ? +s : 0);
  if (allDay) return { naive, tz: null, allDay: true };
  if (z) return { naive, tz: "UTC", allDay: false };
  const tz = resolveTimeZone(prop.params.TZID) ?? defaultTz;
  return { naive, tz, allDay: false };
}

function parseDuration(v: string): number | null {
  const m = v.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const [, sign, w, d, h, mi, s] = m;
  const ms = ((+(w ?? 0) * 7 + +(d ?? 0)) * 24 * 3600 + +(h ?? 0) * 3600 + +(mi ?? 0) * 60 + +(s ?? 0)) * 1000;
  return sign === "-" ? -ms : ms;
}

/** Instant for a date value. Floating times use the viewer's fallback zone. */
function toUtc(dv: DateValue, fallbackTz: string): number {
  if (dv.allDay) return dv.naive;
  return wallToUtc(dv.naive, dv.tz ?? fallbackTz);
}

export interface ParseOptions {
  /** Only return events overlapping [rangeStart, rangeEnd) (UTC ms). */
  rangeStart: number;
  rangeEnd: number;
  /** Zone for times without one, if the feed doesn't set X-WR-TIMEZONE. */
  fallbackTimeZone?: string;
}

export function parseIcs(text: string, opts: ParseOptions): ParsedCalendar {
  const lines = unfold(text);
  if (!lines.some((l) => l.toUpperCase().startsWith("BEGIN:VCALENDAR"))) {
    throw new Error("This doesn't look like a calendar feed.");
  }

  const calendar: ParsedCalendar = { events: [] };
  const raw: RawEvent[] = [];
  const stack: string[] = [];
  let current: RawEvent | null = null;

  for (const line of lines) {
    const prop = parseLine(line);
    if (!prop) continue;
    if (prop.name === "BEGIN") {
      stack.push(prop.value.toUpperCase());
      if (prop.value.toUpperCase() === "VEVENT" && stack.length === 2) current = { props: new Map() };
      continue;
    }
    if (prop.name === "END") {
      const ended = stack.pop();
      if (ended === "VEVENT" && current && stack.length === 1) {
        raw.push(current);
        current = null;
      }
      continue;
    }
    if (stack.length === 1 && stack[0] === "VCALENDAR") {
      if (prop.name === "X-WR-CALNAME") calendar.name = unescapeText(prop.value);
      if (prop.name === "X-WR-TIMEZONE") calendar.timeZone = resolveTimeZone(prop.value) ?? undefined;
    } else if (current && stack.length === 2 && stack[1] === "VEVENT") {
      const list = current.props.get(prop.name) ?? [];
      list.push(prop);
      current.props.set(prop.name, list);
    }
  }

  const fallbackTz = calendar.timeZone ?? opts.fallbackTimeZone ?? "UTC";
  const one = (e: RawEvent, name: string) => e.props.get(name)?.[0];

  // Single-occurrence changes, keyed by "uid|instant of the original occurrence".
  const overrides = new Map<string, RawEvent>();
  const masters: RawEvent[] = [];
  for (const e of raw) {
    const rid = one(e, "RECURRENCE-ID");
    const uid = one(e, "UID")?.value ?? "";
    if (rid) {
      const dv = parseDate(rid, fallbackTz);
      if (dv) overrides.set(`${uid}|${toUtc(dv, fallbackTz)}`, e);
    } else {
      masters.push(e);
    }
  }

  const out: IcsEvent[] = [];
  const pushInstance = (e: RawEvent, startUtc: number, endUtc: number, allDay: boolean, idSuffix: string) => {
    if (endUtc <= opts.rangeStart || startUtc >= opts.rangeEnd) return;
    const status = one(e, "STATUS")?.value.toUpperCase();
    if (status === "CANCELLED") return;
    out.push({
      id: `${one(e, "UID")?.value ?? "event"}|${idSuffix}`,
      title: unescapeText(one(e, "SUMMARY")?.value ?? "") || "(No title)",
      location: one(e, "LOCATION") ? unescapeText(one(e, "LOCATION")!.value) || undefined : undefined,
      start: startUtc,
      end: Math.max(endUtc, startUtc),
      allDay,
      busy: !allDay && one(e, "TRANSP")?.value.toUpperCase() !== "TRANSPARENT",
    });
  };

  /** Start, end and length of an event as written. */
  const timing = (e: RawEvent) => {
    const dtstart = one(e, "DTSTART");
    if (!dtstart) return null;
    const start = parseDate(dtstart, fallbackTz);
    if (!start) return null;
    const dtend = one(e, "DTEND");
    const duration = one(e, "DURATION");
    let lengthMs: number;
    if (dtend) {
      const end = parseDate(dtend, fallbackTz);
      lengthMs = end ? (start.allDay ? end.naive - start.naive : toUtc(end, fallbackTz) - toUtc(start, fallbackTz)) : 0;
    } else if (duration) {
      lengthMs = parseDuration(duration.value) ?? 0;
    } else {
      lengthMs = start.allDay ? DAY : 0;
    }
    return { start, lengthMs: Math.max(0, lengthMs) };
  };

  // Overrides that fall in range are emitted as their own events.
  for (const [key, e] of overrides) {
    const t = timing(e);
    if (!t) continue;
    const s = toUtc(t.start, fallbackTz);
    pushInstance(e, s, s + t.lengthMs, t.start.allDay, `o${key.split("|")[1]}`);
  }

  for (const e of masters) {
    const t = timing(e);
    if (!t) continue;
    const uid = one(e, "UID")?.value ?? "";
    const zone = t.start.allDay ? "UTC" : t.start.tz ?? fallbackTz;
    const rruleProp = one(e, "RRULE");
    const rule = rruleProp ? parseRRule(rruleProp.value) : null;

    if (!rule) {
      const s = toUtc(t.start, fallbackTz);
      if (!overrides.has(`${uid}|${s}`)) pushInstance(e, s, s + t.lengthMs, t.start.allDay, String(s));
      continue;
    }

    // Skipped dates.
    const exdates = new Set<number>();
    for (const ex of e.props.get("EXDATE") ?? []) {
      for (const part of ex.value.split(",")) {
        const dv = parseDate({ ...ex, value: part }, fallbackTz);
        if (dv) exdates.add(t.start.allDay ? dv.naive - (dv.naive % DAY) : toUtc(dv, fallbackTz));
      }
    }

    // Expand in wall-clock time with a margin, then filter by real instants.
    const margin = 2 * DAY + t.lengthMs;
    const windowStart = utcToWall(opts.rangeStart, zone) - margin;
    const windowEnd = utcToWall(opts.rangeEnd, zone) + DAY;
    const starts = expandRRule(t.start.naive, rule, windowStart, windowEnd, (utc) => utcToWall(utc, zone));

    // Extra dates added by RDATE.
    for (const rd of e.props.get("RDATE") ?? []) {
      for (const part of rd.value.split(",")) {
        const dv = parseDate({ ...rd, value: part }, fallbackTz);
        if (dv) starts.push(t.start.allDay ? dv.naive : utcToWall(toUtc(dv, fallbackTz), zone));
      }
    }

    for (const naive of starts) {
      const s = t.start.allDay ? naive : wallToUtc(naive, zone);
      if (exdates.has(t.start.allDay ? naive - (naive % DAY) : s)) continue;
      if (overrides.has(`${uid}|${s}`)) continue;
      pushInstance(e, s, s + t.lengthMs, t.start.allDay, String(s));
    }
  }

  calendar.events = out.sort((a, b) => a.start - b.start || a.end - b.end);
  return calendar;
}
