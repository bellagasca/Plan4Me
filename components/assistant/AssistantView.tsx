"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconCheck, IconClock, IconSparkle, IconX } from "@/components/icons";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, StageTag, cx } from "@/components/ui/primitives";
import { CATEGORY_STYLES } from "@/lib/categories";
import { formatDuration, formatRange, fromISODate, isSameDay, relativeDay } from "@/lib/dates";
import { makeRoom, type PlannedItem } from "@/lib/engine/replan";
import { describeSessions, suggestTimes, type Session, type Suggestion } from "@/lib/engine/schedule";
import { AddToCalendar } from "@/components/plan/AddToCalendar";
import { AttentionPanel } from "@/components/plan/AttentionPanel";
import { useAppData } from "@/lib/store";
import type { Task } from "@/lib/types";

const PIPELINE: { step: string; stage?: number }[] = [
  { step: "Read your calendar (your connected calendar, or the sample)" },
  { step: "Mark busy times, including protected personal time" },
  { step: "Find open stretches, keeping your break before and after commitments" },
  { step: "Fit the task's length before its deadline, on the days you picked" },
  { step: "Apply your preferences: working hours, workout time, study days, daily limit, free time" },
  { step: "Rank the options and explain the best ones" },
  { step: "Let you approve or say no; approved times go on your Plan4Me calendar" },
  { step: "Add approved times to your Google or Apple calendar in one click" },
  { step: "Spot clashes and missed sessions, and suggest new times for you to approve" },
];

function TaskLine({ t, now }: { t: Task; now: Date }) {
  return (
    <p className="text-xs text-muted">
      {formatDuration(t.durationMinutes)}
      {t.deadline ? ` · due ${relativeDay(fromISODate(t.deadline), now)}` : " · no deadline"}
      {t.priority !== "medium" ? ` · ${t.priority} priority` : ""}
    </p>
  );
}

export function AssistantView() {
  const {
    now,
    tasks,
    events,
    calendarEvents,
    calendarReady,
    calendarError,
    preferences,
    plannedBlocks,
    approveTimes,
    unscheduleTask,
    moveBlock,
    completeTask,
    isSampleData,
  } = useAppData();
  const waiting = tasks.filter((t) => t.status === "unscheduled");
  const planned = tasks.filter((t) => t.status === "scheduled");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejected, setRejected] = useState<Record<string, Session[]>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justApproved, setJustApproved] = useState<{ text: string; taskId?: string } | null>(null);

  // Open a task straight from "Save and find a time" (?task=…).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("task");
    if (id) setSelectedId(id);
  }, []);

  const selected = tasks.find((t) => t.id === selectedId && t.status === "unscheduled") ?? null;

  const result = useMemo(
    () =>
      selected && calendarReady
        ? suggestTimes({ task: selected, events, prefs: preferences, now, rejected: rejected[selected.id] ?? [] })
        : null,
    [selected, calendarReady, events, preferences, now, rejected],
  );

  const items: PlannedItem[] = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    return plannedBlocks.filter((b) => byId.has(b.taskId)).map((b) => ({ block: b, task: byId.get(b.taskId)! }));
  }, [tasks, plannedBlocks]);

  // When nothing fits, see if moving one lower-priority session makes room.
  const roomPlan = useMemo(
    () =>
      selected && result?.problem && selected.priority !== "low"
        ? makeRoom({ task: selected, calendarEvents, items, prefs: preferences, now })
        : null,
    [selected, result, calendarEvents, items, preferences, now],
  );

  async function acceptRoomPlan() {
    if (!selected || !roomPlan) return;
    setBusyId("room");
    setError(null);
    try {
      await moveBlock(roomPlan.bump.block.id, roomPlan.forBumped.sessions[0]);
      await approveTimes(selected.id, roomPlan.forTask.sessions);
      setJustApproved({
        text: `“${selected.title}” is planned for ${describeSessions(roomPlan.forTask, now).join(" and ")}, and “${roomPlan.bump.task.title}” moved to ${describeSessions(roomPlan.forBumped, now)[0]}.`,
        taskId: selected.id,
      });
      setSelectedId(null);
    } catch (e) {
      setError(`Couldn't make that change: ${(e as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  async function approve(task: Task, s: Suggestion) {
    setBusyId(s.id);
    setError(null);
    try {
      await approveTimes(task.id, s.sessions);
      setJustApproved({ text: `“${task.title}” is planned for ${describeSessions(s, now).join(" and ")}.`, taskId: task.id });
      setSelectedId(null);
    } catch (e) {
      setError(`Couldn't save that time: ${(e as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  function rejectAll(task: Task, shown: Suggestion[]) {
    setRejected((r) => ({ ...r, [task.id]: [...(r[task.id] ?? []), ...shown.flatMap((s) => s.sessions)] }));
  }

  async function unschedule(task: Task) {
    setBusyId(task.id);
    setError(null);
    try {
      await unscheduleTask(task.id);
      setJustApproved(null);
    } catch (e) {
      setError(`Couldn't remove it from your plan: ${(e as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="AI Scheduling Assistant"
        title="Let it find the time"
        description="Pick a task and the assistant checks your calendar and preferences, then suggests the best times and explains why. Nothing is planned until you approve it."
      />

      <AttentionPanel />

      {justApproved && (
        <div role="status" className="mb-6 rounded-2xl bg-sage-100 px-4 py-3 text-sm text-sage-600">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <IconCheck size={16} /> {justApproved.text}
            </span>
            <Link href="/calendar" className="shrink-0 font-medium underline underline-offset-4">
              See calendar
            </Link>
          </div>
          {justApproved.taskId && (
            <div className="mt-2">
              <p className="text-xs text-ink">Save it to your own calendar:</p>
              {plannedBlocks
                .filter((b) => b.taskId === justApproved.taskId && !b.outcome)
                .map((b) => (
                  <AddToCalendar key={b.id} block={b} title={tasks.find((t) => t.id === b.taskId)?.title ?? "Plan4Me task"} />
                ))}
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mb-6 rounded-2xl bg-rose-100 px-4 py-3 text-sm text-rose-600">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <div className="space-y-6">
          <Card className="animate-fade-up">
            <CardHeader title="Waiting for a time" icon={<IconClock size={18} />} action={<span className="text-sm text-muted">{waiting.length}</span>} />
            {waiting.length === 0 ? (
              <EmptyState>
                <p>Nothing waiting.</p>
                <ButtonLink href="/tasks/new" size="sm" className="mt-3">
                  Add a task
                </ButtonLink>
              </EmptyState>
            ) : (
              <ul className="space-y-2">
                {waiting.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(t.id);
                        setJustApproved(null);
                      }}
                      aria-pressed={selected?.id === t.id}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-200",
                        selected?.id === t.id ? "border-lilac-300 bg-lilac-50" : "border-line hover:border-lilac-300",
                      )}
                    >
                      <span className={cx("h-8 w-1 shrink-0 rounded-full", CATEGORY_STYLES[t.category].dot)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{t.title}</span>
                        <TaskLine t={t} now={now} />
                      </span>
                      <span className="shrink-0 text-xs font-medium text-lilac-700">{selected?.id === t.id ? "Selected" : "Find a time"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {planned.length > 0 && (
            <Card className="animate-fade-up [animation-delay:60ms]">
              <CardHeader title="Planned" icon={<IconCheck size={18} />} />
              <ul className="space-y-3">
                {planned.map((t) => {
                  const blocks = plannedBlocks.filter((b) => b.taskId === t.id);
                  return (
                    <li key={t.id} className="rounded-2xl border border-line p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{t.title}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button variant="ghost" size="sm" disabled={busyId === t.id} onClick={() => completeTask(t.id).catch((e: Error) => setError(e.message))} className="px-3 py-1.5 text-xs">
                            Mark done
                          </Button>
                          <Button variant="ghost" size="sm" disabled={busyId === t.id} onClick={() => unschedule(t)} className="px-3 py-1.5 text-xs">
                            Remove from plan
                          </Button>
                        </div>
                      </div>
                      <ul className="mt-2 space-y-2">
                        {blocks.map((b) => (
                          <li key={b.id} className="text-xs text-muted">
                            <span className={cx(b.outcome === "missed" && "line-through")}>
                              {isSameDay(b.start, now) ? "Today" : relativeDay(b.start, now)} · {formatRange(b.start, b.end)}
                            </span>
                            {b.outcome === "done" && <span className="ml-2 font-medium text-sage-600">Done</span>}
                            {b.outcome === "missed" && <span className="ml-2 font-medium text-peach-600">Missed</span>}
                            {!b.outcome && b.end > now && <AddToCalendar block={b} title={t.title} compact />}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {selected && !calendarReady ? (
            <Card className="animate-fade-up">
              <p className="text-sm text-muted">Finding time for</p>
              <h2 className="mt-1 font-display text-2xl tracking-tight">{selected.title}</h2>
              <p className="mt-6 text-sm text-muted" aria-busy="true">
                {calendarError
                  ? "Your calendar couldn't be loaded, so there are no suggestions yet. Check the message at the top of the page."
                  : "Checking your calendar first…"}
              </p>
            </Card>
          ) : selected && result ? (
            <Card className="animate-fade-up">
              <p className="text-sm text-muted">Finding time for</p>
              <h2 className="mt-1 font-display text-2xl tracking-tight">{selected.title}</h2>
              <TaskLine t={selected} now={now} />
              {isSampleData && (
                <p className="mt-3 rounded-xl bg-peach-100/70 px-3 py-2 text-xs text-peach-600">
                  These times are based on the sample calendar.{" "}
                  <Link href="/settings#calendar" className="font-medium underline underline-offset-4">
                    Connect your calendar
                  </Link>{" "}
                  for real suggestions.
                </p>
              )}

              {result.problem ? (
                <div className="mt-6 space-y-4">
                {roomPlan && (
                  <div className="rounded-2xl border border-lilac-300 bg-lilac-50 p-4 text-sm">
                    <p className="font-semibold text-lilac-700">It fits if one lower-priority session moves:</p>
                    <p className="mt-2 text-muted">
                      Move “{roomPlan.bump.task.title}” ({roomPlan.bump.task.priority} priority)
                    </p>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-muted line-through decoration-rose-600/60">{describeSessions({ ...roomPlan.forBumped, sessions: [roomPlan.bump.block] }, now)[0]}</span>
                      <span className="text-faint">→</span>
                      <span className="font-medium">{describeSessions(roomPlan.forBumped, now)[0]}</span>
                    </p>
                    <p className="mt-2 text-muted">and plan “{selected.title}” for</p>
                    <p className="font-medium">{describeSessions(roomPlan.forTask, now).join(" and ")}</p>
                    {roomPlan.bump.block.addedToCalendarAt && (
                      <p className="mt-2 text-xs text-peach-600">You&apos;d added “{roomPlan.bump.task.title}” to your calendar. You&apos;ll need to update it there too.</p>
                    )}
                    <Button size="sm" className="mt-3" disabled={busyId !== null} onClick={acceptRoomPlan}>
                      <IconCheck size={14} /> {busyId === "room" ? "Saving…" : "Approve both changes"}
                    </Button>
                  </div>
                )}
                <div className="rounded-2xl bg-peach-100/70 p-4 text-sm text-peach-600">
                  <p className="font-medium">No time found{roomPlan ? " without moving anything" : ""}.</p>
                  <p className="mt-1">{result.problem}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ButtonLink href="/settings" variant="secondary" size="sm">
                      Preferences
                    </ButtonLink>
                    {(rejected[selected.id]?.length ?? 0) > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => setRejected((r) => ({ ...r, [selected.id]: [] }))}>
                        Show the times I skipped again
                      </Button>
                    )}
                  </div>
                </div>
                </div>
              ) : (
                <>
                  <ol className="mt-6 space-y-3">
                    {result.suggestions.map((s, i) => (
                      <li
                        key={s.id}
                        className={cx("rounded-2xl border p-4 transition-colors", i === 0 ? "border-lilac-300 bg-lilac-50" : "border-line bg-paper")}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            {s.sessions.length === 1 ? (
                              <p className="font-semibold">{s.headline}</p>
                            ) : (
                              <>
                                <p className="font-semibold">{s.headline}</p>
                                {describeSessions(s, now).map((line) => (
                                  <p key={line} className="text-sm">
                                    {line}
                                  </p>
                                ))}
                              </>
                            )}
                          </div>
                          {i === 0 ? (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-lilac-600 px-2.5 py-0.5 text-xs font-medium text-white">
                              <IconSparkle size={12} /> Best fit
                            </span>
                          ) : (
                            <span className="shrink-0 text-xs text-faint">Option {i + 1}</span>
                          )}
                        </div>
                        <ul className="mt-2 space-y-1 text-sm text-muted">
                          {s.reasons.map((r) => (
                            <li key={r} className="flex gap-2">
                              <IconCheck size={14} className="mt-0.5 shrink-0 text-sage-600" /> {r}
                            </li>
                          ))}
                          {s.cautions.map((c) => (
                            <li key={c} className="flex gap-2 text-peach-600">
                              <span className="w-3.5 shrink-0 text-center">!</span> {c}
                            </li>
                          ))}
                        </ul>
                        <Button
                          className="mt-3"
                          size="sm"
                          variant={i === 0 ? "primary" : "secondary"}
                          disabled={busyId !== null}
                          onClick={() => approve(selected, s)}
                        >
                          <IconCheck size={14} /> {busyId === s.id ? "Saving…" : "Approve this time"}
                        </Button>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => rejectAll(selected, result.suggestions)}>
                      <IconX size={14} /> None of these, show other times
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
                      Not now
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ) : (
            <Card className="animate-fade-up">
              <CardHeader title="How it decides" icon={<IconSparkle size={18} />} />
              <ol className="space-y-3">
                {PIPELINE.map(({ step, stage }, i) => (
                  <li key={step} className="flex items-start gap-3 text-sm">
                    <span
                      className={cx(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold",
                        stage ? "bg-stone-100 text-muted" : "bg-sage-100 text-sage-600",
                      )}
                    >
                      {stage ? i + 1 : <IconCheck size={13} />}
                    </span>
                    <span className="flex-1 pt-0.5">{step}</span>
                    {stage && <StageTag stage={stage} className="mt-0.5 shrink-0" />}
                  </li>
                ))}
              </ol>
              <p className="mt-5 rounded-2xl bg-mist-50 p-3 text-xs leading-relaxed text-mist-700">
                Every suggestion comes from the open times on your calendar, so it can never land on something you already have. Pick a task on the left to start.
              </p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
