/**
 * Re-planning: notices when the plan no longer fits reality and proposes fixes.
 *
 * It only ever *proposes*. Nothing is moved until the user approves, and it
 * never changes events in the user's own calendar, only Plan4Me sessions.
 * New times always come from the scheduling engine, so they can't clash.
 */
import { isCopyOf } from "../calendar-export";
import { atTime } from "../dates";
import type { CalendarEvent, PlannedBlock, Preferences, Priority, Task } from "../types";
import { suggestTimes, type Session, type Suggestion } from "./schedule";

export interface PlannedItem {
  block: PlannedBlock & { outcome?: "done" | "missed" | null; addedToCalendarAt?: string | null };
  task: Task;
}

export type Attention =
  | { kind: "conflict"; item: PlannedItem; clashesWith: string[] }
  | { kind: "review"; item: PlannedItem };

const RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2 };
const REVIEW_WINDOW_DAYS = 14;

const overlaps = (a: { start: Date; end: Date }, b: { start: Date; end: Date }) => a.start < b.end && b.start < a.end;

/** As a scheduler event, so other sessions can treat it as busy. */
export function asEvent(item: PlannedItem, at?: { start: Date; end: Date }): CalendarEvent {
  return {
    id: `plan-${item.block.id}`,
    title: item.task.title,
    start: at?.start ?? item.block.start,
    end: at?.end ?? item.block.end,
    category: item.task.category,
    source: "plan4me",
    busy: true,
  };
}

/** Sessions that clash with something new, and finished sessions waiting for a check-in. */
export function findAttention(opts: {
  items: PlannedItem[];
  calendarEvents: CalendarEvent[];
  prefs: Preferences;
  now: Date;
}): Attention[] {
  const { items, calendarEvents, prefs, now } = opts;
  const out: Attention[] = [];
  const reviewFrom = new Date(now.getTime() - REVIEW_WINDOW_DAYS * 86_400_000);

  for (const item of items) {
    const { block, task } = item;
    if (block.outcome) continue;

    if (block.end <= now) {
      if (block.end >= reviewFrom) out.push({ kind: "review", item });
      continue;
    }

    const planned = { title: task.title, start: block.start, end: block.end };
    const clashes = calendarEvents
      .filter((e) => !e.allDay && e.busy !== false && e.source !== "plan4me" && overlaps(e, block) && !isCopyOf(e, planned))
      .map((e) => e.title);
    for (const pb of prefs.protectedBlocks) {
      if (pb.day !== block.start.getDay()) continue;
      const range = { start: atTime(block.start, pb.start), end: atTime(block.start, pb.end) };
      if (overlaps(range, block)) clashes.push(`${pb.label} (protected time)`);
    }
    if (clashes.length) out.push({ kind: "conflict", item, clashesWith: [...new Set(clashes)] });
  }

  // Clashes first, then oldest check-ins first.
  return out.sort((a, b) =>
    a.kind !== b.kind ? (a.kind === "conflict" ? -1 : 1) : a.item.block.start.getTime() - b.item.block.start.getTime(),
  );
}

/**
 * New times for a session (moved because of a clash, missed, or extra time needed).
 * `minutes` defaults to the session's own length.
 */
export function proposeNewTime(opts: {
  item: PlannedItem;
  minutes?: number;
  calendarEvents: CalendarEvent[];
  otherItems: PlannedItem[];
  prefs: Preferences;
  now: Date;
  rejected?: Session[];
}) {
  const { item, calendarEvents, otherItems, prefs, now } = opts;
  const length = opts.minutes ?? Math.round((item.block.end.getTime() - item.block.start.getTime()) / 60_000);
  const deadlineStillAhead = item.task.deadline && item.task.deadline >= isoToday(now);
  const events = [
    ...calendarEvents,
    ...otherItems.filter((o) => o.block.id !== item.block.id && !o.block.outcome && o.block.end > now).map((o) => asEvent(o)),
  ];
  const result = suggestTimes({
    task: {
      ...item.task,
      durationMinutes: length,
      deadline: deadlineStillAhead ? item.task.deadline : undefined,
    },
    events,
    prefs,
    now,
    rejected: [...(opts.rejected ?? []), { start: item.block.start, end: item.block.end }],
  });
  return { ...result, pastDeadline: Boolean(item.task.deadline && !deadlineStillAhead) };
}

export interface MakeRoomPlan {
  /** The lower-priority session that would move. */
  bump: PlannedItem;
  /** Where the urgent task would go. */
  forTask: Suggestion;
  /** Where the moved session would go instead. */
  forBumped: Suggestion;
}

/**
 * For a task that doesn't fit anywhere: see whether moving one lower-priority
 * Plan4Me session makes room, with a new home found for that session too.
 */
export function makeRoom(opts: {
  task: Task;
  calendarEvents: CalendarEvent[];
  items: PlannedItem[];
  prefs: Preferences;
  now: Date;
}): MakeRoomPlan | null {
  const { task, calendarEvents, items, prefs, now } = opts;
  // Only for tasks that genuinely don't fit as things stand.
  const active = items.filter((i) => !i.block.outcome && i.block.end > now);
  if (suggestTimes({ task, events: [...calendarEvents, ...active.map((o) => asEvent(o))], prefs, now }).suggestions.length) return null;

  const movable = items
    .filter(
      (i) =>
        i.task.id !== task.id &&
        !i.block.outcome &&
        i.block.start > now &&
        RANK[i.task.priority] < RANK[task.priority],
    )
    // Least important first; among equals, the one with the most slack.
    .sort(
      (a, b) =>
        RANK[a.task.priority] - RANK[b.task.priority] ||
        (b.task.deadline ?? "9999").localeCompare(a.task.deadline ?? "9999") ||
        a.block.start.getTime() - b.block.start.getTime(),
    );

  for (const bump of movable) {
    const others = items.filter((i) => i.block.id !== bump.block.id && !i.block.outcome && i.block.end > now);
    const withoutBump = [...calendarEvents, ...others.map((o) => asEvent(o))];
    const placed = suggestTimes({ task, events: withoutBump, prefs, now });
    const forTask = placed.suggestions[0];
    if (!forTask) continue;

    const withTask = [
      ...withoutBump,
      ...forTask.sessions.map((s, n) => ({ ...asEvent({ ...bump, task }, s), id: `new-${n}` })),
    ];
    const moved = proposeNewTime({ item: bump, calendarEvents: withTask, otherItems: [], prefs, now });
    const forBumped = moved.suggestions[0];
    if (!forBumped) continue;
    return { bump, forTask, forBumped };
  }
  return null;
}

function isoToday(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
