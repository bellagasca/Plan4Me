/**
 * Expands RFC 5545 repeat rules (RRULE) into occurrence start times.
 * Works on naive wall-clock milliseconds (see timezone.ts), so a 9:00 class
 * stays at 9:00 across daylight-saving changes.
 *
 * Supported: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, COUNT, UNTIL,
 * BYDAY (with ordinals like 2TU or -1FR), BYMONTHDAY, BYMONTH, BYSETPOS, WKST.
 * Not supported (rare in personal calendars): HOURLY/MINUTELY/SECONDLY, BYHOUR,
 * BYMINUTE, BYWEEKNO, BYYEARDAY. Rules using them are skipped, not guessed.
 */

const DAY = 86_400_000;
const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export interface RRule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  count?: number;
  /** Naive ms in the event's zone, or a UTC instant when untilIsUtc. */
  until?: number;
  untilIsUtc?: boolean;
  untilIsDate?: boolean;
  byDay?: { n: number; wd: number }[];
  byMonthDay?: number[];
  byMonth?: number[];
  bySetPos?: number[];
  wkst: number;
}

export function parseRRule(value: string): RRule | null {
  const parts: Record<string, string> = {};
  for (const kv of value.split(";")) {
    const [k, v] = kv.split("=");
    if (k && v !== undefined) parts[k.toUpperCase()] = v.toUpperCase();
  }
  const freq = parts.FREQ as RRule["freq"];
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;
  if (parts.BYHOUR || parts.BYMINUTE || parts.BYSECOND || parts.BYWEEKNO || parts.BYYEARDAY) return null;

  const rule: RRule = { freq, interval: Math.max(1, Number(parts.INTERVAL) || 1), wkst: 1 };
  if (parts.COUNT) rule.count = Math.max(0, Number(parts.COUNT));
  if (parts.UNTIL) {
    const m = parts.UNTIL.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
    if (m) {
      const [, y, mo, d, h, mi, s, z] = m;
      rule.until = Date.UTC(+y, +mo - 1, +d, h ? +h : 23, mi ? +mi : 59, s ? +s : 59);
      rule.untilIsUtc = Boolean(z);
      rule.untilIsDate = !h;
    }
  }
  if (parts.WKST && WEEKDAYS.includes(parts.WKST)) rule.wkst = WEEKDAYS.indexOf(parts.WKST);
  if (parts.BYDAY) {
    rule.byDay = parts.BYDAY.split(",")
      .map((t) => t.match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/))
      .filter((m): m is RegExpMatchArray => Boolean(m))
      .map((m) => ({ n: m[1] ? Number(m[1]) : 0, wd: WEEKDAYS.indexOf(m[2]) }));
  }
  const nums = (s?: string) => (s ? s.split(",").map(Number).filter((n) => Number.isInteger(n) && n !== 0) : undefined);
  rule.byMonthDay = nums(parts.BYMONTHDAY);
  rule.byMonth = nums(parts.BYMONTH);
  rule.bySetPos = nums(parts.BYSETPOS);
  return rule;
}

// Naive-date helpers (UTC methods on naive ms never see DST).
const ymd = (t: number) => {
  const d = new Date(t);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() };
};
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** Days (as naive midnight ms) in month y/m matching the rule's BY* parts. */
function monthDays(y: number, m: number, rule: RRule, defaultDay: number): number[] {
  const dim = daysInMonth(y, m);
  let days: number[] | null = null;

  if (rule.byMonthDay) {
    days = rule.byMonthDay.map((n) => (n > 0 ? n : dim + 1 + n)).filter((n) => n >= 1 && n <= dim);
  }
  if (rule.byDay) {
    const fromByDay: number[] = [];
    for (const { n, wd } of rule.byDay) {
      const matches: number[] = [];
      for (let day = 1; day <= dim; day++) if (new Date(Date.UTC(y, m, day)).getUTCDay() === wd) matches.push(day);
      if (n === 0) fromByDay.push(...matches);
      else {
        const pick = n > 0 ? matches[n - 1] : matches[matches.length + n];
        if (pick) fromByDay.push(pick);
      }
    }
    days = days ? days.filter((d) => fromByDay.includes(d)) : fromByDay;
  }
  if (!days) days = defaultDay <= dim ? [defaultDay] : [];

  let sorted = [...new Set(days)].sort((a, b) => a - b);
  if (rule.bySetPos && sorted.length) {
    sorted = rule.bySetPos
      .map((p) => (p > 0 ? sorted[p - 1] : sorted[sorted.length + p]))
      .filter((d): d is number => d !== undefined)
      .sort((a, b) => a - b);
  }
  return sorted.map((d) => Date.UTC(y, m, d));
}

/**
 * Occurrence starts (naive ms) for an event starting at `dtstart`, between
 * `windowStart` and `windowEnd` (naive ms). Earlier occurrences still count
 * toward COUNT. `untilToNaive` converts a UTC UNTIL into the event's wall time.
 */
export function expandRRule(
  dtstart: number,
  rule: RRule,
  windowStart: number,
  windowEnd: number,
  untilToNaive: (utc: number) => number,
  maxOccurrences = 3000,
): number[] {
  const out: number[] = [];
  const start = ymd(dtstart);
  const timeOfDay = dtstart - Date.UTC(start.y, start.m, start.d);
  const until = rule.until === undefined ? undefined : rule.untilIsUtc ? untilToNaive(rule.until) : rule.until;
  let emitted = 0;

  const emit = (dayMs: number): boolean => {
    const t = dayMs + timeOfDay;
    if (t < dtstart) return true;
    if (until !== undefined && t > until) return false;
    if (rule.count !== undefined && emitted >= rule.count) return false;
    if (t > windowEnd) return false;
    emitted++;
    if (t < windowStart) return true;
    out.push(t);
    return out.length < maxOccurrences;
  };

  const inMonth = (dayMs: number) => !rule.byMonth || rule.byMonth.includes(ymd(dayMs).m + 1);
  const MAX_PERIODS = 20000;

  if (rule.freq === "DAILY") {
    const base = Date.UTC(start.y, start.m, start.d);
    for (let k = 0; k < MAX_PERIODS * 5; k++) {
      const day = base + k * rule.interval * DAY;
      const p = ymd(day);
      if (!inMonth(day)) continue;
      if (rule.byMonthDay && !rule.byMonthDay.some((n) => (n > 0 ? n : daysInMonth(p.y, p.m) + 1 + n) === p.d)) continue;
      if (rule.byDay && !rule.byDay.some((b) => b.wd === p.wd)) continue;
      if (!emit(day)) break;
    }
    return out;
  }

  if (rule.freq === "WEEKLY") {
    const weekdays = rule.byDay?.length ? [...new Set(rule.byDay.map((b) => b.wd))] : [start.wd];
    const startDay = Date.UTC(start.y, start.m, start.d);
    const weekStart = startDay - ((start.wd - rule.wkst + 7) % 7) * DAY;
    // Order days within a week starting at WKST.
    const offsets = weekdays.map((wd) => (wd - rule.wkst + 7) % 7).sort((a, b) => a - b);
    outer: for (let k = 0; k < MAX_PERIODS; k++) {
      const ws = weekStart + k * rule.interval * 7 * DAY;
      if (ws > windowEnd + DAY && (rule.count === undefined || emitted >= rule.count)) break;
      for (const off of offsets) {
        const day = ws + off * DAY;
        if (!inMonth(day)) continue;
        if (!emit(day)) break outer;
      }
      if (ws > windowEnd + 7 * DAY) break;
    }
    return out;
  }

  if (rule.freq === "MONTHLY") {
    outer: for (let k = 0; k < MAX_PERIODS; k++) {
      const total = start.m + k * rule.interval;
      const y = start.y + Math.floor(total / 12);
      const m = total % 12;
      if (Date.UTC(y, m, 1) > windowEnd) break;
      if (rule.byMonth && !rule.byMonth.includes(m + 1)) continue;
      for (const day of monthDays(y, m, rule, start.d)) if (!emit(day)) break outer;
    }
    return out;
  }

  // YEARLY
  outer: for (let k = 0; k < MAX_PERIODS; k++) {
    const y = start.y + k * rule.interval;
    if (Date.UTC(y, 0, 1) > windowEnd) break;
    const months = rule.byMonth ?? [start.m + 1];
    const yearRule = rule.byMonth || rule.byDay || rule.byMonthDay ? rule : { ...rule, byMonthDay: [start.d] };
    const days: number[] = [];
    for (const mo of months) days.push(...monthDays(y, mo - 1, yearRule, start.d));
    for (const day of days.sort((a, b) => a - b)) if (!emit(day)) break outer;
  }
  return out;
}
