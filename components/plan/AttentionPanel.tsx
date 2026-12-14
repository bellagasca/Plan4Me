"use client";

import { useMemo, useState } from "react";
import { IconArrowRight, IconCheck, IconClock, IconX } from "@/components/icons";
import { Button, cx } from "@/components/ui/primitives";
import { formatRange, isSameDay, relativeDay } from "@/lib/dates";
import { findAttention, proposeNewTime, type Attention, type PlannedItem } from "@/lib/engine/replan";
import type { Session, Suggestion } from "@/lib/engine/schedule";
import { useAppData } from "@/lib/store";
import { AddToCalendar } from "./AddToCalendar";

const DISMISS_KEY = "plan4me.dismissed-clashes.v1";

function when(s: { start: Date; end: Date }, now: Date) {
  return `${isSameDay(s.start, now) ? "Today" : relativeDay(s.start, now)} · ${formatRange(s.start, s.end)}`;
}

function readDismissed(): string[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(DISMISS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** Before → after, so it's always clear what a change does. */
function BeforeAfter({ before, after, now }: { before: Session; after: Session[]; now: Date }) {
  return (
    <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:gap-3">
      <span className="text-muted line-through decoration-rose-600/60">{when(before, now)}</span>
      <IconArrowRight size={14} className="hidden shrink-0 text-faint sm:block" />
      <span className="font-medium text-ink">{after.map((s) => when(s, now)).join(" and ")}</span>
    </div>
  );
}

type Mode = { kind: "move" } | { kind: "missed" } | { kind: "more"; minutes: number } | null;

export interface Resolved {
  key: string;
  title: string;
  text: string;
  /** Block to offer "add to calendar" for (moved or newly planned). */
  blockId?: string;
  taskId?: string;
  wasInCalendar?: boolean;
}

function AttentionItem({
  a,
  items,
  onDismiss,
  onResolved,
}: {
  a: Attention;
  items: PlannedItem[];
  onDismiss: () => void;
  onResolved: (r: Resolved) => void;
}) {
  const { now, calendarEvents, preferences, moveBlock, setBlockOutcome, approveTimes, deleteBlock } = useAppData();
  const { item } = a;
  const [mode, setMode] = useState<Mode>(null);
  const [rejected, setRejected] = useState<Session[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = `${a.kind}-${item.block.id}`;
  const resolve = (text: string, extra: Partial<Resolved> = {}) => onResolved({ key, title: item.task.title, text, ...extra });

  const proposal = useMemo(() => {
    if (!mode) return null;
    return proposeNewTime({
      item,
      minutes: mode.kind === "more" ? mode.minutes : undefined,
      calendarEvents,
      otherItems: items,
      prefs: preferences,
      now,
      rejected,
    });
  }, [mode, item, calendarEvents, items, preferences, now, rejected]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function accept(s: Suggestion) {
    await run(async () => {
      if (mode?.kind === "move" && s.sessions.length === 1) {
        resolve(`Moved to ${when(s.sessions[0], now)}.`, { blockId: item.block.id, wasInCalendar: Boolean(item.block.addedToCalendarAt) });
        await moveBlock(item.block.id, s.sessions[0]);
      } else {
        resolve(`Planned for ${s.sessions.map((x) => when(x, now)).join(" and ")}.`, { taskId: item.task.id });
        if (mode?.kind === "move") await deleteBlock(item.block.id);
        if (mode?.kind === "more" && !item.block.outcome) await setBlockOutcome(item.block.id, "done");
        await approveTimes(item.task.id, s.sessions);
      }
    });
  }

  const header =
    a.kind === "conflict" ? (
      <>
        <p className="font-medium">
          “{item.task.title}” now clashes with {a.clashesWith.join(", ")}
        </p>
        <p className="text-xs text-muted">{when(item.block, now)}</p>
      </>
    ) : (
      <>
        <p className="font-medium">How did “{item.task.title}” go?</p>
        <p className="text-xs text-muted">{when(item.block, now)}</p>
      </>
    );

  return (
    <li className={cx("rounded-2xl border p-4", a.kind === "conflict" ? "border-rose-600/30 bg-rose-100/40" : "border-line bg-paper")}>
      {header}

      {!mode && (
        <div className="mt-3 flex flex-wrap gap-2">
          {a.kind === "conflict" ? (
            <>
              <Button size="sm" onClick={() => setMode({ kind: "move" })}>
                Find a new time
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={onDismiss}>
                Keep it anyway
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    resolve("Session removed from your plan.", { wasInCalendar: Boolean(item.block.addedToCalendarAt) });
                    await deleteBlock(item.block.id);
                  })
                }
              >
                Remove this session
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    resolve("Nice work, marked as done.");
                    await setBlockOutcome(item.block.id, "done");
                  })
                }
              >
                <IconCheck size={14} /> Done
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    setMode({ kind: "missed" });
                    await setBlockOutcome(item.block.id, "missed");
                  })
                }
              >
                <IconX size={14} /> Missed it
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setMode({ kind: "more", minutes: 60 })}>
                <IconClock size={14} /> Need more time
              </Button>
            </>
          )}
        </div>
      )}

      {mode?.kind === "more" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">How much more?</span>
          {[30, 60, 90, 120].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode.minutes === m}
              onClick={() => setMode({ kind: "more", minutes: m })}
              className={cx(
                "rounded-full px-3 py-1 text-xs font-medium ring-1",
                mode.minutes === m ? "bg-ink text-cream ring-ink" : "bg-paper text-muted ring-line hover:text-ink",
              )}
            >
              {m < 60 ? `${m} min` : `${m / 60} hr`}
            </button>
          ))}
        </div>
      )}

      {mode && proposal && (
        <div className="mt-4 space-y-3">
          {mode.kind === "missed" && <p className="text-sm text-muted">No problem. Here&apos;s when you could make it up:</p>}
          {proposal.pastDeadline && (
            <p className="text-xs text-peach-600">The original deadline has passed, so these are the next good times.</p>
          )}
          {proposal.problem ? (
            <p className="rounded-xl bg-peach-100/70 p-3 text-sm text-peach-600">{proposal.problem}</p>
          ) : (
            proposal.suggestions.slice(0, 2).map((s, i) => (
              <div key={s.id} className={cx("rounded-xl border p-3", i === 0 ? "border-lilac-300 bg-lilac-50" : "border-line bg-paper")}>
                {mode.kind === "move" ? (
                  <BeforeAfter before={item.block} after={s.sessions} now={now} />
                ) : (
                  <p className="text-sm font-medium">{s.sessions.map((x) => when(x, now)).join(" and ")}</p>
                )}
                {s.reasons[0] && <p className="mt-1 text-xs text-muted">{s.reasons.slice(0, 2).join(" · ")}</p>}
                <Button size="sm" className="mt-2" variant={i === 0 ? "primary" : "secondary"} disabled={busy} onClick={() => accept(s)}>
                  {mode.kind === "move" ? "Move it here" : "Plan it here"}
                </Button>
              </div>
            ))
          )}
          <div className="flex flex-wrap gap-2">
            {!proposal.problem && (
              <Button size="sm" variant="ghost" onClick={() => setRejected((r) => [...r, ...proposal.suggestions.slice(0, 2).flatMap((s) => s.sessions)])}>
                Other times
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => (mode.kind === "missed" ? resolve("Marked as missed.") : setMode(null))}>
              {mode.kind === "missed" ? "Skip for now" : "Cancel"}
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </li>
  );
}

function ResolvedRow({ r }: { r: Resolved }) {
  const { plannedBlocks, now } = useAppData();
  const blocks = r.blockId
    ? plannedBlocks.filter((b) => b.id === r.blockId)
    : r.taskId
      ? plannedBlocks.filter((b) => b.taskId === r.taskId && !b.outcome && b.end > now && !b.addedToCalendarAt)
      : [];
  return (
    <li role="status" className="rounded-2xl bg-sage-100/70 p-4 text-sm text-sage-600">
      <p className="flex items-center gap-2 font-medium">
        <IconCheck size={16} /> “{r.title}”: {r.text}
      </p>
      {r.wasInCalendar && (
        <p className="mt-2 text-xs text-ink">
          You&apos;d added the old time to your own calendar. Delete it there{blocks.length ? ", then add the new time:" : "."}
        </p>
      )}
      {blocks.map((b) => (
        <AddToCalendar key={b.id} block={b} title={r.title} />
      ))}
    </li>
  );
}

/** Clashes and check-ins. Nothing changes until the user picks an option. */
export function AttentionPanel() {
  const { now, tasks, plannedBlocks, calendarEvents, preferences, calendarReady } = useAppData();
  const [dismissed, setDismissed] = useState<string[]>(() => (typeof window === "undefined" ? [] : readDismissed()));
  const [resolved, setResolved] = useState<Resolved[]>([]);

  const items: PlannedItem[] = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    return plannedBlocks.filter((b) => byId.has(b.taskId)).map((b) => ({ block: b, task: byId.get(b.taskId)! }));
  }, [tasks, plannedBlocks]);

  const attention = useMemo(
    () =>
      findAttention({ items, calendarEvents, prefs: preferences, now }).filter(
        (a) =>
          !(a.kind === "conflict" && dismissed.includes(`${a.item.block.id}@${a.item.block.start.toISOString()}`)) &&
          !resolved.some((r) => r.key === `${a.kind}-${a.item.block.id}`),
      ),
    [items, calendarEvents, preferences, now, dismissed, resolved],
  );

  // Don't judge clashes (or propose new times) before the calendar has loaded.
  if (!calendarReady) return null;
  if (!attention.length && !resolved.length) return null;

  const dismiss = (a: Attention) => {
    const next = [...dismissed, `${a.item.block.id}@${a.item.block.start.toISOString()}`];
    setDismissed(next);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      // In-memory only.
    }
  };

  return (
    <section aria-label="Needs your attention" className="mb-6 animate-fade-up rounded-[var(--radius-card)] border border-line bg-paper p-5 shadow-[var(--shadow-soft)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[0.95rem] font-semibold">
          <span className={cx("grid h-6 w-6 place-items-center rounded-full text-xs", attention.length ? "bg-peach-100 text-peach-600" : "bg-sage-100 text-sage-600")}>
            {attention.length || <IconCheck size={13} />}
          </span>
          {attention.length ? "Needs your attention" : "All caught up"}
        </h2>
        {!attention.length && (
          <button type="button" onClick={() => setResolved([])} className="text-xs text-muted hover:text-ink">
            Hide
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">Nothing changes until you choose. Events in your own calendar are never touched.</p>
      <ul className="mt-4 space-y-3">
        {resolved.map((r) => (
          <ResolvedRow key={r.key} r={r} />
        ))}
        {attention.map((a) => (
          <AttentionItem
            key={`${a.kind}-${a.item.block.id}`}
            a={a}
            items={items}
            onDismiss={() => dismiss(a)}
            onResolved={(r) => setResolved((prev) => [...prev.filter((x) => x.key !== r.key), r])}
          />
        ))}
      </ul>
    </section>
  );
}
