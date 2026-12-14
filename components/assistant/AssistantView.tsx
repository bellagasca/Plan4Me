"use client";

import { IconCheck, IconClock, IconSparkle, IconX } from "@/components/icons";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, StageTag, cx } from "@/components/ui/primitives";
import { CATEGORY_STYLES } from "@/lib/categories";
import { formatDuration, fromISODate, relativeDay } from "@/lib/dates";
import { useAppData } from "@/lib/store";

/** The assistant's decision steps, with the build stage that switches each one on. */
const PIPELINE: { step: string; stage: number; ready?: boolean }[] = [
  { step: "Read your existing calendar", stage: 3 },
  { step: "Mark unavailable times, including protected personal time", stage: 1, ready: true },
  { step: "Find open stretches, keeping your break buffer", stage: 1, ready: true },
  { step: "Fit the task's duration before its deadline", stage: 4 },
  { step: "Apply your preferences: working hours, workout time, study days, daily limit", stage: 4 },
  { step: "Rank the options and explain the best one", stage: 4 },
  { step: "Show you the recommendation", stage: 4 },
  { step: "Let you approve or reject it", stage: 5 },
  { step: "Add approved events to Google Calendar", stage: 5 },
];

const EXAMPLE_OPTIONS = [
  {
    when: "Thursday · 12:00 – 2:00 PM",
    why: "Your longest open stretch before Thursday's deadline. Leaves a break after your seminar and before office hours, and keeps your evening free.",
    best: true,
  },
  { when: "Wednesday · 10:45 AM – 12:45 PM", why: "Fits, but starts right after Accounting with no break." },
  { when: "Tuesday · 7:15 – 9:15 PM", why: "Fits, but follows soccer practice, when focus is usually lower." },
];

export function AssistantView() {
  const { now, tasks } = useAppData();

  return (
    <>
      <PageHeader
        eyebrow="AI Scheduling Assistant"
        title="Let it find the time"
        description="The assistant checks your real calendar and your preferences, then suggests a time and tells you why. Nothing is added until you approve it."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <div className="space-y-6">
          <Card className="animate-fade-up">
            <CardHeader title="Tasks waiting" icon={<IconClock size={18} />} action={<span className="text-sm text-muted">{tasks.length}</span>} />
            {tasks.length === 0 ? (
              <EmptyState>
                <p>No tasks yet.</p>
                <ButtonLink href="/tasks/new" size="sm" className="mt-3">
                  Add a task
                </ButtonLink>
              </EmptyState>
            ) : (
              <ul className="space-y-2">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                    <span className={cx("h-8 w-1 shrink-0 rounded-full", CATEGORY_STYLES[t.category].dot)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.title}</p>
                      <p className="text-xs text-muted">
                        {formatDuration(t.durationMinutes)}
                        {t.deadline ? ` · due ${relativeDay(fromISODate(t.deadline), now)}` : " · no deadline"}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" disabled title="Available in Stage 4" className="shrink-0 px-3 py-1.5 text-xs">
                      Find a time
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">
              <StageTag stage={4} className="mr-1.5" /> “Find a time” switches on with the scheduling engine.
            </p>
          </Card>

          <Card className="animate-fade-up [animation-delay:80ms]">
            <CardHeader title="How it decides" icon={<IconSparkle size={18} />} />
            <ol className="space-y-3">
              {PIPELINE.map(({ step, stage, ready }, i) => (
                <li key={step} className="flex items-start gap-3 text-sm">
                  <span
                    className={cx(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold",
                      ready ? "bg-sage-100 text-sage-600" : "bg-stone-100 text-muted",
                    )}
                  >
                    {ready ? <IconCheck size={13} /> : i + 1}
                  </span>
                  <span className="flex-1 pt-0.5">{step}</span>
                  <span className={cx("shrink-0 pt-0.5 text-[0.7rem] font-medium", ready ? "text-sage-600" : "text-faint")}>
                    {ready ? "Built" : `Stage ${stage}`}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-5 rounded-2xl bg-mist-50 p-3 text-xs leading-relaxed text-mist-700">
              The AI only reads your request. Every suggested time comes from the availability check, so it can never invent a free slot.
            </p>
          </Card>
        </div>

        {/* Example of the recommendation layout */}
        <Card className="h-fit animate-fade-up [animation-delay:160ms]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-peach-100 px-3 py-1 text-xs font-semibold text-peach-600">Example layout · not based on your tasks</span>
            <StageTag stage={4} />
          </div>
          <p className="text-sm text-muted">You asked for</p>
          <h2 className="mt-1 font-display text-2xl tracking-tight">Study for accounting · 2 hours · by Thursday</h2>

          <ol className="mt-6 space-y-3">
            {EXAMPLE_OPTIONS.map((o, i) => (
              <li
                key={o.when}
                className={cx(
                  "rounded-2xl border p-4 transition-colors",
                  o.best ? "border-lilac-300 bg-lilac-50" : "border-line bg-paper",
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{o.when}</p>
                  {o.best ? (
                    <span className="flex items-center gap-1 rounded-full bg-lilac-600 px-2.5 py-0.5 text-xs font-medium text-white">
                      <IconSparkle size={12} /> Best fit
                    </span>
                  ) : (
                    <span className="text-xs text-faint">Option {i + 1}</span>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{o.why}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button disabled title="Available in Stage 5">
              <IconCheck size={16} /> Approve and add to calendar
            </Button>
            <Button variant="secondary" disabled title="Available in Stage 5">
              <IconX size={16} /> Not this time
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted">Approving and adding to Google Calendar switch on in Stage 5.</p>
        </Card>
      </div>
    </>
  );
}
