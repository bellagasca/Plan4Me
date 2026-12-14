/**
 * Availability math: which parts of a day are actually open.
 * This is plain, deterministic logic (no AI). Stage 4's scheduling engine
 * builds on it, so a suggested time can never land on a real commitment.
 */
import { addMinutes, atTime, isSameDay, minutesBetween } from "./dates";
import type { CalendarEvent, Preferences, TimeRange } from "./types";

export function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events
    .filter((e) => isSameDay(e.start, day))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Busy ranges for a day: calendar events plus the user's protected personal time. */
export function busyRanges(events: CalendarEvent[], day: Date, prefs: Preferences): TimeRange[] {
  const ranges: TimeRange[] = eventsOnDay(events, day).map((e) => ({ start: e.start, end: e.end }));
  for (const b of prefs.protectedBlocks) {
    if (b.day === day.getDay()) ranges.push({ start: atTime(day, b.start), end: atTime(day, b.end) });
  }
  return mergeRanges(ranges);
}

export function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  const sorted = [...ranges].sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: TimeRange[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start.getTime() <= last.end.getTime()) {
      if (r.end > last.end) last.end = r.end;
    } else {
      out.push({ start: new Date(r.start), end: new Date(r.end) });
    }
  }
  return out;
}

/**
 * Open time between wake-up and bedtime, keeping the user's preferred break
 * before and after every commitment. Gaps shorter than `minMinutes` are dropped
 * because they are not realistically usable. If `now` falls on this day, time
 * that has already passed is not counted.
 */
export function freeBlocks(
  events: CalendarEvent[],
  day: Date,
  prefs: Preferences,
  now?: Date,
  minMinutes = 30,
): TimeRange[] {
  let windowStart = atTime(day, prefs.wakeTime);
  const windowEnd = atTime(day, prefs.bedTime);
  if (now && isSameDay(now, day) && now > windowStart) windowStart = nextQuarterHour(now);
  if (windowEnd <= windowStart) return [];

  const busy = busyRanges(events, day, prefs).map((r) => ({
    start: addMinutes(r.start, -prefs.breakMinutes),
    end: addMinutes(r.end, prefs.breakMinutes),
  }));

  const free: TimeRange[] = [];
  let cursor = windowStart;
  for (const b of mergeRanges(busy)) {
    if (b.end <= cursor) continue;
    if (b.start >= windowEnd) break;
    if (b.start > cursor) free.push({ start: cursor, end: b.start });
    if (b.end > cursor) cursor = b.end;
  }
  if (cursor < windowEnd) free.push({ start: cursor, end: windowEnd });

  return free.filter((r) => minutesBetween(r.start, r.end) >= minMinutes);
}

/** Round up to :00, :15, :30 or :45 so open time starts on a sensible minute. */
export function nextQuarterHour(d: Date): Date {
  const x = new Date(d);
  x.setSeconds(0, 0);
  const m = x.getMinutes();
  if (m % 15) x.setMinutes(m + (15 - (m % 15)));
  return x;
}

export function totalMinutes(ranges: TimeRange[]): number {
  return ranges.reduce((sum, r) => sum + minutesBetween(r.start, r.end), 0);
}
