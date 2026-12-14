"use client";

import { useMemo, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { Button, PageHeader, cx } from "@/components/ui/primitives";
import { allDayEventsOn, eventsOnDay, layoutColumns } from "@/lib/availability";
import { CATEGORIES, EVENT_STYLES } from "@/lib/categories";
import {
  WEEKDAY_SHORT,
  addDays,
  addMonths,
  formatDayLong,
  formatMonthYear,
  formatRange,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "@/lib/dates";
import { useAppData } from "@/lib/store";
import type { CalendarEvent } from "@/lib/types";

type View = "day" | "week" | "month";

const FIRST_HOUR = 7;
const LAST_HOUR = 23;
const HOUR_PX = 56;

export function CalendarView() {
  const { now, events, isSampleData, calendar, calendarSyncing } = useAppData();
  const [view, setView] = useState<View>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches ? "day" : "week",
  );
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(now));

  function shift(dir: -1 | 1) {
    if (view === "day") setAnchor((a) => addDays(a, dir));
    else if (view === "week") setAnchor((a) => addDays(a, 7 * dir));
    else setAnchor((a) => addMonths(a, dir));
  }

  const title = useMemo(() => {
    if (view === "day") return formatDayLong(anchor);
    if (view === "month") return formatMonthYear(anchor);
    const mon = startOfWeek(anchor);
    const sun = addDays(mon, 6);
    const sameMonth = mon.getMonth() === sun.getMonth();
    const left = mon.toLocaleDateString([], { month: "long", day: "numeric" });
    const right = sun.toLocaleDateString([], sameMonth ? { day: "numeric" } : { month: "long", day: "numeric" });
    return `${left} – ${right}, ${sun.getFullYear()}`;
  }, [anchor, view]);

  return (
    <>
      <PageHeader
        eyebrow="My Calendar"
        title={title}
        description={
          isSampleData
            ? "Showing a sample calendar. Connect your own in Settings to see your real events."
            : calendarSyncing
              ? "Updating from your calendar…"
              : `Your events${calendar.connected && calendar.calendarName ? ` from ${calendar.calendarName}` : ""}, plus the times you've approved in Plan4Me (✦).`
        }
      />

      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => shift(-1)} aria-label={`Previous ${view}`}>
            <IconChevronLeft size={18} />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAnchor(startOfDay(now))}>
            Today
          </Button>
          <Button variant="secondary" size="icon" onClick={() => shift(1)} aria-label={`Next ${view}`}>
            <IconChevronRight size={18} />
          </Button>
        </div>

        <div role="tablist" aria-label="Calendar view" className="inline-flex self-start rounded-full border border-line bg-paper p-1 sm:self-auto">
          {(["day", "week", "month"] as View[]).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cx(
                "rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-all duration-200",
                view === v ? "bg-ink text-cream shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2" aria-label="Categories">
        {(isSampleData ? CATEGORIES : (["calendar"] as const)).map((c) => (
          <span key={c} className="inline-flex items-center gap-2 text-xs text-muted">
            <span className={cx("h-2.5 w-2.5 rounded-full", EVENT_STYLES[c].dot)} />
            {EVENT_STYLES[c].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-2 text-xs text-muted">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-lilac-300" />
          Planned by Plan4Me
        </span>
        {!isSampleData && (
          <span className="inline-flex items-center gap-2 text-xs text-muted">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-mist-600" />
            Marked free (doesn’t block time)
          </span>
        )}
      </div>

      <div key={view} className="animate-fade-up">
        {view === "month" ? (
          <MonthGrid
            anchor={anchor}
            now={now}
            events={events}
            onPickDay={(d) => {
              setAnchor(d);
              setView("day");
            }}
          />
        ) : (
          <TimeGrid
            days={view === "day" ? [anchor] : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))}
            now={now}
            events={events}
          />
        )}
      </div>
    </>
  );
}

function TimeGrid({ days, now, events }: { days: Date[]; now: Date; events: CalendarEvent[] }) {
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i);
  const height = hours.length * HOUR_PX;
  const isWeek = days.length > 1;

  const offset = (d: Date) => ((d.getHours() - FIRST_HOUR) * 60 + d.getMinutes()) * (HOUR_PX / 60);

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper shadow-[var(--shadow-soft)]">
      <div className="overflow-x-auto">
        <div className={cx(isWeek && "min-w-[760px]")}>
          {/* Day headers */}
          <div className="grid border-b border-line" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}>
            <div />
            {days.map((d) => {
              const today = isSameDay(d, now);
              return (
                <div key={d.toISOString()} className="py-3 text-center">
                  <p className={cx("text-xs font-medium uppercase tracking-wide", today ? "text-lilac-700" : "text-muted")}>
                    {WEEKDAY_SHORT[d.getDay()]}
                  </p>
                  <p
                    className={cx(
                      "mx-auto mt-1 grid h-8 w-8 place-items-center rounded-full text-sm font-semibold",
                      today ? "bg-lilac-600 text-white" : "text-ink",
                    )}
                  >
                    {d.getDate()}
                  </p>
                </div>
              );
            })}
          </div>

          {/* All-day events */}
          {days.some((d) => allDayEventsOn(events, d).length > 0) && (
            <div className="grid border-b border-line" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}>
              <p className="self-center pr-3 text-right text-[0.65rem] text-faint">All day</p>
              {days.map((d) => (
                <div key={d.toISOString()} className="space-y-1 border-l border-line p-1">
                  {allDayEventsOn(events, d).map((e) => (
                    <p key={e.id} title={e.title} className={cx("truncate rounded-md px-2 py-0.5 text-[0.68rem] font-medium", EVENT_STYLES[e.category].chip)}>
                      {e.title}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Body */}
          <div className="relative grid" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`, height }}>
            <div className="relative">
              {hours.map((h) => (
                <span key={h} className="absolute right-3 -translate-y-1/2 text-[0.68rem] tabular-nums text-faint" style={{ top: (h - FIRST_HOUR) * HOUR_PX }}>
                  {h === FIRST_HOUR ? "" : new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" })}
                </span>
              ))}
            </div>

            {days.map((d) => {
              const dayEvents = eventsOnDay(events, d);
              const layout = layoutColumns(dayEvents);
              const today = isSameDay(d, now);
              const nowTop = offset(now);
              return (
                <div key={d.toISOString()} className={cx("relative border-l border-line", today && "bg-lilac-50/40")}>
                  {hours.map((h) => (
                    <div key={h} className="absolute inset-x-0 border-t border-line/70" style={{ top: (h - FIRST_HOUR) * HOUR_PX }} />
                  ))}
                  {dayEvents.map((e) => {
                    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
                    const startsToday = e.start >= dayStart;
                    const top = startsToday ? Math.max(0, offset(e.start)) : 0;
                    const endsToday = e.end.getDate() === d.getDate() && e.end.getMonth() === d.getMonth();
                    const bottom = endsToday ? Math.min(height, offset(e.end)) : height;
                    if (bottom <= 0 || top >= height) return null;
                    const h = Math.max(22, bottom - top - 3);
                    const style = EVENT_STYLES[e.category];
                    const pos = layout.get(e.id) ?? { col: 0, cols: 1 };
                    const width = 100 / pos.cols;
                    return (
                      <div
                        key={e.id}
                        className={cx(
                          "absolute overflow-hidden rounded-xl border-l-[3px] py-1.5 transition-transform duration-200 hover:z-10 hover:scale-[1.02]",
                          pos.cols > 1 ? "px-1.5" : "px-2.5",
                          style.block,
                          e.busy === false && "border border-dashed border-current bg-paper",
                          e.source === "plan4me" && "ring-2 ring-lilac-300 ring-inset",
                        )}
                        style={{ top: top + 1, height: h, left: `calc(${pos.col * width}% + ${pos.cols > 1 ? 2 : 4}px)`, width: `calc(${width}% - ${pos.cols > 1 ? 3 : 8}px)` }}
                        title={`${e.title} · ${formatRange(e.start, e.end)}`}
                      >
                        <p className="truncate text-xs font-semibold leading-tight">
                          {e.source === "plan4me" && <span className="mr-1 text-lilac-700">✦</span>}
                          {e.title}
                        </p>
                        {h > 34 && <p className="mt-0.5 truncate text-[0.68rem]">{formatRange(e.start, e.end)}</p>}
                        {!isWeek && e.location && h > 50 && <p className="truncate text-[0.68rem]">{e.location}</p>}
                      </div>
                    );
                  })}
                  {today && nowTop >= 0 && nowTop <= height && (
                    <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: nowTop }}>
                      <span className="-ml-1 h-2 w-2 rounded-full bg-rose-600" />
                      <span className="h-px flex-1 bg-rose-600/70" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MonthGrid({
  anchor,
  now,
  events,
  onPickDay,
}: {
  anchor: Date;
  now: Date;
  events: CalendarEvent[];
  onPickDay: (d: Date) => void;
}) {
  const first = startOfMonth(anchor);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const order = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper shadow-[var(--shadow-soft)]">
      <div className="grid grid-cols-7 border-b border-line">
        {order.map((d) => (
          <p key={d} className="py-3 text-center text-xs font-medium uppercase tracking-wide text-muted">
            {WEEKDAY_SHORT[d]}
          </p>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const inMonth = d.getMonth() === first.getMonth();
          const today = isSameDay(d, now);
          const dayEvents = [...allDayEventsOn(events, d), ...eventsOnDay(events, d)];
          return (
            <button
              key={d.toISOString()}
              onClick={() => onPickDay(d)}
              aria-label={`${formatDayLong(d)}, ${dayEvents.length} events`}
              className={cx(
                "group min-h-20 border-line p-1.5 text-left transition-colors hover:bg-lilac-50/60 sm:min-h-28 sm:p-2",
                i % 7 !== 0 && "border-l",
                i >= 7 && "border-t",
                !inMonth && "bg-cream/50",
              )}
            >
              <span
                className={cx(
                  "grid h-7 w-7 place-items-center rounded-full text-xs font-semibold",
                  today ? "bg-lilac-600 text-white" : inMonth ? "text-ink" : "text-faint",
                )}
              >
                {d.getDate()}
              </span>
              {/* Phones: dots. Larger screens: titled chips. */}
              <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                {dayEvents.slice(0, 4).map((e) => (
                  <span key={e.id} className={cx("h-1.5 w-1.5 rounded-full", EVENT_STYLES[e.category].dot)} />
                ))}
              </div>
              <div className="mt-1 hidden space-y-1 sm:block">
                {dayEvents.slice(0, 3).map((e) => (
                  <p key={e.id} className={cx("truncate rounded-md px-1.5 py-0.5 text-[0.68rem] font-medium", EVENT_STYLES[e.category].chip, !inMonth && "bg-stone-100 text-muted")}>
                    {e.title}
                  </p>
                ))}
                {dayEvents.length > 3 && <p className="px-1.5 text-[0.68rem] text-muted">+{dayEvents.length - 3} more</p>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
