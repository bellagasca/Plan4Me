/**
 * The scheduling engine: finds and ranks real open times for a task.
 *
 * Deterministic, no AI. Every suggestion is built from free blocks computed
 * from the user's actual calendar (plus already-approved Plan4Me blocks), so it
 * can never land on an existing commitment. It respects breaks, working hours,
 * workout time, study days, the daily workload limit and the free time the user
 * wants to keep, and it explains each choice in plain language.
 */
import { busyRanges, freeBlocks, nextQuarterHour, totalMinutes } from "../availability";
import { addDays, addMinutes, formatRange, fromISODate, isSameDay, minutesBetween, parseHM, startOfDay } from "../dates";
import type { CalendarEvent, Category, Preferences, Task, TimeRange } from "../types";

export interface Session {
  start: Date;
  end: Date;
}

export interface Suggestion {
  id: string;
  sessions: Session[];
  score: number;
  /** e.g. "Thursday, Dec 17 · 12:00 – 2:00 PM" */
  headline: string;
  /** Why this time is good, most important first. */
  reasons: string[];
  /** Trade-offs worth knowing. */
  cautions: string[];
}

export interface ScheduleResult {
  suggestions: Suggestion[];
  /** Set when nothing fits, explaining why in plain language. */
  problem?: string;
}

export interface ScheduleInput {
  task: Pick<Task, "id" | "title" | "durationMinutes" | "deadline" | "preferredDays" | "priority" | "category">;
  /** Calendar events plus approved Plan4Me blocks (source "plan4me"). */
  events: CalendarEvent[];
  prefs: Preferences;
  now: Date;
  /** Times the user said no to for this task. */
  rejected?: Session[];
  maxSuggestions?: number;
}

const FOCUS: Category[] = ["study", "work", "class"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STEP_MINUTES = 30;

function dayLabel(d: Date, now: Date): string {
  if (isSameDay(d, now)) return "Today";
  if (isSameDay(d, addDays(now, 1))) return "Tomorrow";
  return `${DAY_NAMES[d.getDay()]}, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

function hoursText(minutes: number): string {
  const h = minutes / 60;
  if (minutes < 60) return `${minutes} min`;
  return Number.isInteger(h) ? `${h} hr` : `${h.toFixed(1).replace(/\.0$/, "")} hr`;
}

const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Preferred workout window, in minutes after midnight. */
function workoutWindow(prefs: Preferences): [number, number] | null {
  switch (prefs.workoutTime) {
    case "morning":
      return [parseHM(prefs.wakeTime), 11 * 60];
    case "midday":
      return [11 * 60, 14 * 60];
    case "evening":
      return [16 * 60, 21 * 60];
    default:
      return null;
  }
}

/** Minutes of focused Plan4Me work already planned on a day. */
function plannedFocusMinutes(events: CalendarEvent[], day: Date): number {
  return events
    .filter((e) => e.source === "plan4me" && FOCUS.includes(e.category as Category) && isSameDay(e.start, day))
    .reduce((s, e) => s + minutesBetween(e.start, e.end), 0);
}

const overlaps = (a: Session, b: Session) => a.start < b.end && b.start < a.end;

interface Candidate {
  start: Date;
  end: Date;
  score: number;
  reasons: [number, string][];
  cautions: string[];
}

/** Score one possible time. Positive factors become reasons; negative ones cautions. */
function scoreSlot(
  start: Date,
  end: Date,
  block: TimeRange,
  day: Date,
  ctx: {
    input: ScheduleInput;
    deadline: Date | null;
    dayFreeMinutes: number;
    dayBusyMinutes: number;
    isLongestBeforeDeadline: boolean;
  },
): Candidate {
  const { task, prefs, now } = ctx.input;
  let score = 50;
  const reasons: [number, string][] = [];
  const cautions: string[] = [];
  const add = (points: number, why?: string) => {
    score += points;
    if (why && points > 0) reasons.push([points, why]);
    if (why && points < 0) cautions.push(why);
  };

  const s = minutesOfDay(start);
  const e = minutesOfDay(end) || 24 * 60;
  const daysOut = Math.round((startOfDay(day).getTime() - startOfDay(now).getTime()) / 86_400_000);

  // Deadline buffer.
  if (ctx.deadline) {
    const daysBefore = Math.round((startOfDay(ctx.deadline).getTime() - startOfDay(day).getTime()) / 86_400_000);
    if (daysBefore >= 1) add(10, daysBefore === 1 ? "Done a day before it's due" : `Done ${daysBefore} days before it's due`);
    else add(-10, "On the day it's due, so there's no buffer if something comes up");
  }

  // Urgency: important things sooner.
  if (task.priority === "high") add(-3 * daysOut);
  else if (task.priority === "medium") add(-daysOut);
  if (task.priority === "high" && daysOut <= 1) reasons.push([8, "Gets a high-priority task done soon"]);

  // Time of day that suits the kind of task.
  const workStart = parseHM(prefs.workStart);
  const workEnd = parseHM(prefs.workEnd);
  if (FOCUS.includes(task.category)) {
    if (s >= workStart && e <= workEnd) add(15, "Within your working hours");
    else add(-10, "Outside your usual working hours");
    if (s >= 21 * 60) add(-15, "Late in the evening for focused work");
    if (prefs.studyDays.includes(day.getDay() as Preferences["studyDays"][number])) add(8, `${DAY_NAMES[day.getDay()]} is one of your study days`);
    else add(-8, `${DAY_NAMES[day.getDay()]} isn't one of your usual study days`);
  } else if (task.category === "fitness") {
    const w = workoutWindow(prefs);
    if (w) {
      if (s >= w[0] && e <= w[1] + 30) add(20, `Matches your preferred ${prefs.workoutTime} workout time`);
      else add(-8, `Not your usual ${prefs.workoutTime} workout time`);
    }
  } else if (task.category === "personal") {
    if (s >= workEnd || day.getDay() === 0 || day.getDay() === 6) add(5, "Outside work hours, when personal things fit best");
  }

  // Preferred days (already filtered to them when set).
  if (task.preferredDays.length) reasons.push([12, `On ${DAY_NAMES[day.getDay()]}, as you asked`]);

  // Lighter days are kinder.
  const busyHours = ctx.dayBusyMinutes / 60;
  if (busyHours <= 2) add(6, "A light day on your calendar");
  else if (busyHours >= 6) add(-6, "Already a full day");

  // Keep free time.
  const freeAfter = ctx.dayFreeMinutes - minutesBetween(start, end);
  if (freeAfter >= prefs.freeTimeGoalMinutes + 60) add(6, `Still leaves ${hoursText(freeAfter)} free that day`);
  else if (freeAfter < prefs.freeTimeGoalMinutes) add(-15, `Leaves less than your ${hoursText(prefs.freeTimeGoalMinutes)} of daily free time`);

  // Avoid awkward slivers of free time on both sides.
  const before = minutesBetween(block.start, start);
  const after = minutesBetween(end, block.end);
  if (before === 0) add(3);
  if (before > 0 && before < 30 && after > 0 && after < 30) add(-5);
  if (ctx.isLongestBeforeDeadline && before === 0) reasons.push([7, "Your longest open stretch before it's due"]);

  // Not right this minute.
  if (minutesBetween(now, start) < 30) add(-5, "Starts very soon");

  // Edges of the day.
  if (s < parseHM(prefs.wakeTime) + 45 && task.category !== "fitness") add(-4, "Right after you wake up");
  if (e > parseHM(prefs.bedTime) - 45) add(-6, "Close to bedtime");

  return { start, end, score, reasons, cautions };
}

export function suggestTimes(input: ScheduleInput): ScheduleResult {
  const { task, events, prefs, now } = input;
  const maxSuggestions = input.maxSuggestions ?? 3;
  const duration = task.durationMinutes;
  const deadline = task.deadline ? fromISODate(task.deadline) : null;

  if (deadline && startOfDay(deadline) < startOfDay(now)) {
    return { suggestions: [], problem: "The deadline has already passed. Change the deadline, then try again." };
  }

  const horizonDays = deadline
    ? Math.round((startOfDay(deadline).getTime() - startOfDay(now).getTime()) / 86_400_000)
    : task.priority === "high"
      ? 6
      : 13;
  const rejected = input.rejected ?? [];
  const isFocus = FOCUS.includes(task.category);
  const focusLimit = prefs.maxFocusHours * 60;

  // Gather free blocks per eligible day.
  type DayInfo = { day: Date; blocks: TimeRange[]; free: number; busy: number };
  const days: DayInfo[] = [];
  const skipped = { notPreferred: 0, overLimit: 0, noTime: 0 };
  for (let i = 0; i <= horizonDays; i++) {
    const day = addDays(startOfDay(now), i);
    if (task.preferredDays.length && !task.preferredDays.includes(day.getDay() as Task["preferredDays"][number])) {
      skipped.notPreferred++;
      continue;
    }
    if (isFocus && plannedFocusMinutes(events, day) + Math.min(duration, 120) > focusLimit) {
      skipped.overLimit++;
      continue;
    }
    const blocks = freeBlocks(events, day, prefs, now).map((b) => ({ start: nextQuarterHour(b.start), end: b.end }));
    const free = totalMinutes(blocks);
    if (!blocks.length) {
      skipped.noTime++;
      continue;
    }
    days.push({ day, blocks, free, busy: totalMinutes(busyRanges(events, day, prefs)) });
  }

  const longest = Math.max(0, ...days.flatMap((d) => d.blocks.map((b) => minutesBetween(b.start, b.end))));

  // Single-session candidates.
  const candidates: Candidate[] = [];
  for (const d of days) {
    for (const block of d.blocks) {
      const room = minutesBetween(block.start, block.end);
      if (room < duration) continue;
      for (let offset = 0; offset + duration <= room && offset <= 6 * 60; offset += STEP_MINUTES) {
        const start = addMinutes(block.start, offset);
        const end = addMinutes(start, duration);
        if (rejected.some((r) => overlaps(r, { start, end }))) continue;
        candidates.push(
          scoreSlot(start, end, block, d.day, {
            input,
            deadline,
            dayFreeMinutes: d.free,
            dayBusyMinutes: d.busy,
            isLongestBeforeDeadline: Boolean(deadline) && room === longest,
          }),
        );
      }
    }
  }

  const toSuggestion = (sessions: Candidate[], extraReason?: string): Suggestion => {
    const reasons = sessions
      .flatMap((c) => c.reasons)
      .sort((a, b) => b[0] - a[0])
      .map(([, r]) => r);
    const cautions = [...new Set(sessions.flatMap((c) => c.cautions))];
    const headline =
      sessions.length === 1
        ? `${dayLabel(sessions[0].start, now)} · ${formatRange(sessions[0].start, sessions[0].end)}`
        : `${sessions.length} sessions of ${hoursText(minutesBetween(sessions[0].start, sessions[0].end))}`;
    return {
      id: sessions.map((c) => c.start.toISOString()).join("+"),
      sessions: sessions.map(({ start, end }) => ({ start, end })),
      score: Math.round(sessions.reduce((s, c) => s + c.score, 0) / sessions.length),
      headline,
      reasons: [...(extraReason ? [extraReason] : []), ...new Set(reasons)].slice(0, 3),
      cautions: cautions.slice(0, 2),
    };
  };

  if (candidates.length) {
    // Best time per day, then the best days.
    const bestPerDay = new Map<string, Candidate>();
    for (const c of candidates) {
      const key = startOfDay(c.start).toDateString();
      const cur = bestPerDay.get(key);
      if (!cur || c.score > cur.score || (c.score === cur.score && c.start < cur.start)) bestPerDay.set(key, c);
    }
    const ranked = [...bestPerDay.values()].sort((a, b) => b.score - a.score || a.start.getTime() - b.start.getTime());
    return { suggestions: ranked.slice(0, maxSuggestions).map((c) => toSuggestion([c])) };
  }

  // No single opening is long enough: split into sessions on different days.
  if (duration >= 60) {
    for (let parts = 2; parts <= 4; parts++) {
      const chunk = Math.ceil(duration / parts / 15) * 15;
      if (chunk < 30) break;
      const perDay: Candidate[] = [];
      for (const d of days) {
        let best: Candidate | null = null;
        for (const block of d.blocks) {
          const room = minutesBetween(block.start, block.end);
          for (let offset = 0; offset + chunk <= room && offset <= 6 * 60; offset += STEP_MINUTES) {
            const start = addMinutes(block.start, offset);
            const end = addMinutes(start, chunk);
            if (rejected.some((r) => overlaps(r, { start, end }))) continue;
            const c = scoreSlot(start, end, block, d.day, {
              input,
              deadline,
              dayFreeMinutes: d.free,
              dayBusyMinutes: d.busy,
              isLongestBeforeDeadline: false,
            });
            if (!best || c.score > best.score) best = c;
          }
        }
        if (best) perDay.push(best);
      }
      if (perDay.length >= parts) {
        const chosen = [...perDay]
          .sort((a, b) => b.score - a.score)
          .slice(0, parts)
          .sort((a, b) => a.start.getTime() - b.start.getTime());
        return {
          suggestions: [
            toSuggestion(
              chosen,
              `No single opening is ${hoursText(duration)} long${deadline ? " before it's due" : ""}, so it's split into ${parts} sessions`,
            ),
          ],
        };
      }
    }
  }

  // Nothing fits: explain why.
  const reasons: string[] = [];
  if (task.preferredDays.length && skipped.notPreferred) reasons.push("only the days you picked were considered");
  if (skipped.overLimit) reasons.push(`some days already reach your ${prefs.maxFocusHours}-hour daily limit`);
  if (!days.length && skipped.noTime) reasons.push("those days are fully booked");
  const window = deadline ? `before ${dayLabel(deadline, now).toLowerCase()}` : "in the next two weeks";
  return {
    suggestions: [],
    problem:
      `There's no open time for ${hoursText(duration)} ${window}` +
      (reasons.length ? ` (${reasons.join("; ")})` : "") +
      ". Try a later deadline, a shorter length, more days, or adjust your preferences in Settings.",
  };
}

/** For display: when the suggestion's sessions are on one day vs several. */
export function describeSessions(s: Suggestion, now: Date): string[] {
  return s.sessions.map((x) => `${dayLabel(x.start, now)} · ${formatRange(x.start, x.end)}`);
}
