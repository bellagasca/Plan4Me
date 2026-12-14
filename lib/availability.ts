/**
 * Availability math: which parts of a day are actually open.
 * Plain, deterministic logic (no AI). Stage 4's scheduling engine builds on it,
 * so a suggested time can never land on a real commitment.
 */
import { addDays, addMinutes, atTime, isSameDay, minutesBetween, startOfDay } from "./dates";
import type { CalendarEvent, Preferences, TimeRange } from "./types";

/** Timed events that overlap `day` (including ones that cross midnight). */
export function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const start = startOfDay(day);
  const end = addDays(start, 1);
  return events
    .filter((e) => !e.allDay && e.start < end && e.end > start && e.end > e.start)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
}

/** All-day events covering `day`. */
export function allDayEventsOn(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const start = startOfDay(day);
  const end = addDays(start, 1);
  return events.filter((e) => e.allDay && e.start < end && e.end > start);
}

/** Busy ranges for a day: timed events not marked "free", plus protected personal time. */
export function busyRanges(events: CalendarEvent[], day: Date, prefs: Preferences): TimeRange[] {
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  const ranges: TimeRange[] = eventsOnDay(events, day)
    .filter((e) => e.busy !== false)
    .map((e) => ({ start: e.start < dayStart ? dayStart : e.start, end: e.end > dayEnd ? dayEnd : e.end }));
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

/** Round up to :00, :15, :30 or :45 so open time starts on a sensible minute. */
export function nextQuarterHour(d: Date): Date {
  const x = new Date(d);
  x.setSeconds(0, 0);
  const m = x.getMinutes();
  if (m % 15) x.setMinutes(m + (15 - (m % 15)));
  return x;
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

export function totalMinutes(ranges: TimeRange[]): number {
  return ranges.reduce((sum, r) => sum + minutesBetween(r.start, r.end), 0);
}

/**
 * Side-by-side layout for overlapping events in a day column.
 * Returns each event's column and how many columns its overlap group uses.
 */
export function layoutColumns(events: CalendarEvent[]): Map<string, { col: number; cols: number }> {
  const result = new Map<string, { col: number; cols: number }>();
  let group: CalendarEvent[] = [];
  let groupEnd = 0;
  let colEnds: number[] = [];

  const flush = () => {
    const cols = colEnds.length || 1;
    for (const e of group) result.set(e.id, { ...result.get(e.id)!, cols });
    group = [];
    colEnds = [];
  };

  for (const e of events) {
    const s = e.start.getTime();
    if (group.length && s >= groupEnd) flush();
    let col = colEnds.findIndex((end) => end <= s);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(e.end.getTime());
    } else {
      colEnds[col] = e.end.getTime();
    }
    result.set(e.id, { col, cols: 1 });
    group.push(e);
    groupEnd = Math.max(groupEnd, e.end.getTime());
  }
  if (group.length) flush();
  return result;
}
