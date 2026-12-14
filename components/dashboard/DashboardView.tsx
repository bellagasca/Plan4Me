"use client";

import Link from "next/link";
import { useMemo } from "react";
import { IconArrowRight, IconCalendar, IconClock, IconFlag, IconLeaf, IconPlus, IconSparkle } from "@/components/icons";
import { ButtonLink, Card, CardHeader, EmptyState, PageHeader, cx } from "@/components/ui/primitives";
import { allDayEventsOn, eventsOnDay, freeBlocks, totalMinutes } from "@/lib/availability";
import { CATEGORY_STYLES, EVENT_STYLES } from "@/lib/categories";
import {
  WEEKDAY_SHORT,
  addDays,
  formatDayLong,
  formatDuration,
  formatRange,
  formatTime,
  fromISODate,
  greeting,
  isSameDay,
  minutesBetween,
  relativeDay,
  startOfDay,
  startOfWeek,
} from "@/lib/dates";
import { AttentionPanel } from "@/components/plan/AttentionPanel";
import { useAppData } from "@/lib/store";

export function DashboardView() {
  const { now, events, deadlines, tasks: allTasks, preferences, notice, dismissNotice } = useAppData();
  const tasks = allTasks.filter((t) => t.status === "unscheduled");

  const today = useMemo(() => eventsOnDay(events, now), [events, now]);
  const todayAllDay = useMemo(() => allDayEventsOn(events, now), [events, now]);
  const free = useMemo(() => freeBlocks(events, now, preferences, now), [events, now, preferences]);
  const freeTotal = totalMinutes(free);

  const week = useMemo(() => {
    const monday = startOfWeek(now);
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(monday, i);
      return { day, events: eventsOnDay(events, day) };
    });
  }, [events, now]);

  const upcoming = useMemo(() => {
    const fromSample = deadlines
      .filter((d) => d.due >= startOfDay(now))
      .map((d) => ({ id: d.id, title: d.title, due: d.due, category: d.category, mine: false }));
    const fromTasks = allTasks
      .filter((t) => t.deadline)
      .map((t) => ({ id: t.id, title: t.title, due: fromISODate(t.deadline!), category: t.category, mine: true }))
      .filter((d) => d.due >= startOfDay(now));
    return [...fromSample, ...fromTasks].sort((a, b) => a.due.getTime() - b.due.getTime()).slice(0, 5);
  }, [deadlines, allTasks, now]);

  return (
    <>
      <PageHeader
        eyebrow={formatDayLong(now)}
        title={`${greeting(now)}, ${preferences.displayName || "there"}`}
        description={
          today.length
            ? `You have ${today.length} thing${today.length === 1 ? "" : "s"} on today, and ${formatDuration(freeTotal)} of open time left.`
            : "Nothing on your calendar today. A good day to get ahead, or to rest."
        }
        action={
          <ButtonLink href="/tasks/new">
            <IconPlus size={16} /> Add a task
          </ButtonLink>
        }
      />

      {notice && (
        <div role="status" className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-sage-100 px-4 py-3 text-sm text-sage-600">
          <span>{notice}</span>
          <button type="button" onClick={dismissNotice} className="font-medium underline underline-offset-4">
            OK
          </button>
        </div>
      )}

      <AttentionPanel />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's schedule */}
        <Card className="animate-fade-up lg:col-span-2">
          <CardHeader
            title="Today's schedule"
            icon={<IconCalendar size={18} />}
            action={
              <Link href="/calendar" className="text-sm text-muted transition-colors hover:text-ink">
                Open calendar
              </Link>
            }
          />
          {todayAllDay.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {todayAllDay.map((e) => (
                <span key={e.id} className={cx("rounded-full px-3 py-1 text-xs font-medium", EVENT_STYLES[e.category].chip)}>
                  All day · {e.title}
                </span>
              ))}
            </div>
          )}
          {today.length === 0 ? (
            <EmptyState>Your day is open.</EmptyState>
          ) : (
            <ol className="relative space-y-2">
              {today.map((e) => {
                const past = e.end < now;
                const current = e.start <= now && e.end > now;
                return (
                  <li
                    key={e.id}
                    className={cx(
                      "flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors",
                      current ? "bg-lilac-50 ring-1 ring-lilac-100" : "hover:bg-cream",
                      past && "grayscale [&_p]:text-muted",
                    )}
                  >
                    <span className="w-16 shrink-0 text-xs tabular-nums text-muted sm:w-24 sm:text-sm">{formatTime(e.start)}</span>
                    <span className={cx("h-9 w-1 shrink-0 rounded-full", EVENT_STYLES[e.category].dot, e.busy === false && "opacity-40")} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {e.source === "plan4me" && <span className="mr-1 text-lilac-600">✦</span>}
                        {e.title}
                      </p>
                      <p className="text-xs text-muted">
                        {formatRange(e.start, e.end)}
                        {e.location ? ` · ${e.location}` : ""}
                      </p>
                    </div>
                    {current ? (
                      <span className="rounded-full bg-lilac-600 px-2.5 py-0.5 text-xs font-medium text-white">Now</span>
                    ) : e.category === "calendar" && e.busy !== false ? null : (
                      <span className={cx("hidden rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline", EVENT_STYLES[e.category].chip)}>
                        {e.busy === false ? "Free" : EVENT_STYLES[e.category].label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        {/* Free time */}
        <Card className="animate-fade-up [animation-delay:60ms]">
          <CardHeader title="Free time today" icon={<IconLeaf size={18} />} />
          <p className="font-display text-4xl tracking-tight">{formatDuration(freeTotal)}</p>
          <p className="mt-1 text-sm text-muted">
            open before bedtime, keeping a {preferences.breakMinutes}-minute break around each commitment.
          </p>
          <ul className="mt-5 space-y-2">
            {free.length === 0 && <li className="text-sm text-muted">No open stretches left today.</li>}
            {free.map((b) => (
              <li key={b.start.toISOString()} className="flex items-center justify-between rounded-xl bg-sage-100/60 px-3 py-2 text-sm">
                <span className="tabular-nums">{formatRange(b.start, b.end)}</span>
                <span className="text-xs text-sage-600">{formatDuration(minutesBetween(b.start, b.end))}</span>
              </li>
            ))}
          </ul>
        </Card>

        {/* Week preview */}
        <Card className="animate-fade-up [animation-delay:120ms] lg:col-span-2">
          <CardHeader
            title="This week"
            icon={<IconClock size={18} />}
            action={
              <Link href="/calendar" className="text-sm text-muted transition-colors hover:text-ink">
                Week view
              </Link>
            }
          />
          <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
            {week.map(({ day, events: dayEvents }) => {
              const isToday = isSameDay(day, now);
              return (
                <div
                  key={day.toISOString()}
                  className={cx("rounded-2xl p-1.5 text-center sm:p-2.5", isToday ? "bg-lilac-50 ring-1 ring-lilac-100" : "bg-cream/70")}
                >
                  <p className={cx("text-[0.68rem] font-medium uppercase tracking-wide", isToday ? "text-lilac-700" : "text-muted")}>
                    {WEEKDAY_SHORT[day.getDay()]}
                  </p>
                  <p className={cx("mt-0.5 text-lg font-semibold", isToday ? "text-lilac-700" : "text-ink")}>{day.getDate()}</p>
                  <div className="mt-2 flex min-h-14 flex-col gap-1">
                    {dayEvents.map((e) => (
                      <span key={e.id} title={`${e.title} · ${formatRange(e.start, e.end)}`} className={cx("h-2 rounded-full", EVENT_STYLES[e.category].dot, e.busy === false ? "opacity-30" : "opacity-70")} />
                    ))}
                  </div>
                  <p className="mt-2 text-[0.68rem] text-muted">{dayEvents.length || "–"}</p>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Assistant quick access */}
        <section className="animate-fade-up rounded-[var(--radius-card)] bg-gradient-to-br from-mist-100 via-lilac-50 to-lilac-100 p-6 ring-1 ring-line [animation-delay:180ms]">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-paper text-lilac-600 shadow-sm">
            <IconSparkle />
          </span>
          <h2 className="mt-4 font-display text-2xl tracking-tight">Something to fit in?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Describe it the way you&apos;d say it out loud. The assistant checks your calendar and suggests the best time.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/tasks/new" size="sm">
              Add a task
            </ButtonLink>
            <ButtonLink href="/assistant" variant="secondary" size="sm">
              Assistant <IconArrowRight size={14} />
            </ButtonLink>
          </div>
        </section>

        {/* Upcoming deadlines */}
        <Card className="animate-fade-up [animation-delay:240ms]">
          <CardHeader title="Upcoming deadlines" icon={<IconFlag size={18} />} />
          {upcoming.length === 0 ? (
            <EmptyState>No deadlines coming up.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((d) => (
                <li key={d.id} className="flex items-start gap-3">
                  <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", CATEGORY_STYLES[d.category].dot)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted">
                      {relativeDay(d.due, now)}
                      {d.mine ? " · your task" : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Tasks to schedule */}
        <Card className="animate-fade-up [animation-delay:300ms] lg:col-span-2">
          <CardHeader
            title="Tasks still to schedule"
            icon={<IconClock size={18} />}
            action={
              tasks.length > 0 && (
                <Link href="/assistant" className="text-sm text-muted transition-colors hover:text-ink">
                  Review in assistant
                </Link>
              )
            }
          />
          {tasks.length === 0 ? (
            <EmptyState>
              Nothing waiting.{" "}
              <Link href="/tasks/new" className="font-medium text-lilac-700 underline-offset-4 hover:underline">
                Add your first task
              </Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {tasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.title}</p>
                    <p className="text-xs text-muted">
                      {formatDuration(t.durationMinutes)}
                      {t.deadline ? ` · due ${relativeDay(fromISODate(t.deadline), now)}` : ""}
                    </p>
                  </div>
                  <span className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", CATEGORY_STYLES[t.category].chip)}>
                    {CATEGORY_STYLES[t.category].label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
