"use client";

import Link from "next/link";
import { useState } from "react";
import { IconCheck, IconSparkle, IconTrash } from "@/components/icons";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, StageTag, cx } from "@/components/ui/primitives";
import { CATEGORIES, CATEGORY_STYLES } from "@/lib/categories";
import { WEEKDAY_SHORT, WEEK_ORDER, formatDuration, fromISODate, relativeDay, toISODate } from "@/lib/dates";
import { useAppData } from "@/lib/store";
import type { Category, Priority, Task, Weekday } from "@/lib/types";

const EXAMPLES = [
  "I need to study for accounting for two hours by Thursday.",
  "Schedule a one-hour gym session this week.",
  "I need three hours to finish my research paper by Sunday.",
  "Find time for soccer practice on Tuesday or Wednesday.",
];

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const inputCls =
  "w-full rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors focus:border-lilac-300 focus:bg-paper focus:outline-none";
const labelCls = "mb-1.5 block text-sm font-medium text-ink";

export function TaskEntry() {
  const { now, tasks, addTask, removeTask } = useAppData();
  const [request, setRequest] = useState("");

  const [title, setTitle] = useState("");
  const [hours, setHours] = useState(1);
  const [minutes, setMinutes] = useState(0);
  const [deadline, setDeadline] = useState("");
  const [preferredDays, setPreferredDays] = useState<Weekday[]>([]);
  const [priority, setPriority] = useState<Priority>("medium");
  const [category, setCategory] = useState<Category>("study");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  function toggleDay(d: Weekday) {
    setPreferredDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  function reset() {
    setTitle("");
    setHours(1);
    setMinutes(0);
    setDeadline("");
    setPreferredDays([]);
    setPriority("medium");
    setCategory("study");
    setNotes("");
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const durationMinutes = hours * 60 + minutes;
    if (!title.trim()) return setError("Give the task a name.");
    if (durationMinutes <= 0) return setError("Set how long it will take.");
    if (deadline && deadline < toISODate(now)) return setError("The deadline is in the past.");
    setSaving(true);
    setError(null);
    try {
      const task = await addTask({
        title: title.trim(),
        durationMinutes,
        deadline: deadline || undefined,
        preferredDays,
        priority,
        category,
        notes: notes.trim() || undefined,
      });
      setSaved(task);
      reset();
    } catch (err) {
      setSaved(null);
      setError(`Couldn't save the task: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  async function onRemove(id: string) {
    setListError(null);
    try {
      await removeTask(id);
    } catch (err) {
      setListError(`Couldn't remove the task: ${(err as Error).message}`);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Add a Task"
        title="What do you need to fit in?"
        description="Describe it in your own words, or fill in the details yourself."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* Conversational entry */}
          <Card className="animate-fade-up">
            <CardHeader title="Just say it" icon={<IconSparkle size={18} />} action={<StageTag stage={4} />} />
            <label htmlFor="request" className="sr-only">
              Describe your task
            </label>
            <textarea
              id="request"
              rows={3}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="e.g. I need three hours to finish my research paper by Sunday."
              className={cx(inputCls, "resize-none text-base")}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setRequest(ex)}
                  className="rounded-full border border-line bg-paper px-3 py-1.5 text-left text-xs text-muted transition-colors hover:border-lilac-300 hover:text-ink"
                >
                  {ex}
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-lilac-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-lilac-700">
                Understanding plain-language requests is switched on in Stage 4. Until then, use the form below. It saves your task right away.
              </p>
              <Button disabled className="shrink-0" title="Available in Stage 4">
                Understand request
              </Button>
            </div>
          </Card>

          {/* Manual form */}
          <Card className="animate-fade-up [animation-delay:80ms]">
            <CardHeader title="Enter details" />
            {saved && (
              <div role="status" className="mb-5 flex flex-col gap-3 rounded-2xl bg-sage-100 p-4 text-sm text-sage-600 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 font-medium">
                  <IconCheck size={18} /> “{saved.title}” saved to your list of tasks to schedule.
                </p>
                <Link href="/dashboard" className="font-medium underline underline-offset-4">
                  See dashboard
                </Link>
              </div>
            )}
            <form onSubmit={onSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="title" className={labelCls}>
                  Task
                </label>
                <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Study for accounting" className={inputCls} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <fieldset>
                  <legend className={labelCls}>How long?</legend>
                  <div className="flex gap-2">
                    <select aria-label="Hours" value={hours} onChange={(e) => setHours(Number(e.target.value))} className={inputCls}>
                      {Array.from({ length: 9 }, (_, h) => (
                        <option key={h} value={h}>
                          {h} hr
                        </option>
                      ))}
                    </select>
                    <select aria-label="Minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={inputCls}>
                      {[0, 15, 30, 45].map((m) => (
                        <option key={m} value={m}>
                          {m} min
                        </option>
                      ))}
                    </select>
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="deadline" className={labelCls}>
                    Deadline <span className="font-normal text-faint">(optional)</span>
                  </label>
                  <input id="deadline" type="date" min={toISODate(now)} value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} />
                </div>
              </div>

              <fieldset>
                <legend className={labelCls}>
                  Preferred days <span className="font-normal text-faint">(optional)</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {WEEK_ORDER.map((d) => {
                    const on = preferredDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleDay(d)}
                        className={cx(
                          "h-10 w-12 rounded-xl border text-sm font-medium transition-all duration-200",
                          on ? "border-lilac-600 bg-lilac-600 text-white" : "border-line bg-paper text-muted hover:border-lilac-300",
                        )}
                      >
                        {WEEKDAY_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid gap-5 sm:grid-cols-2">
                <fieldset>
                  <legend className={labelCls}>Priority</legend>
                  <div className="inline-flex rounded-full border border-line bg-paper p-1">
                    {PRIORITIES.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        aria-pressed={priority === p.value}
                        onClick={() => setPriority(p.value)}
                        className={cx(
                          "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                          priority === p.value ? "bg-ink text-cream" : "text-muted hover:text-ink",
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className={labelCls}>Category</legend>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={category === c}
                        onClick={() => setCategory(c)}
                        className={cx(
                          "rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-all duration-200",
                          CATEGORY_STYLES[c].chip,
                          category === c ? "ring-current" : "ring-transparent opacity-70 hover:opacity-100",
                        )}
                      >
                        {CATEGORY_STYLES[c].label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div>
                <label htmlFor="notes" className={labelCls}>
                  Notes <span className="font-normal text-faint">(optional)</span>
                </label>
                <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={cx(inputCls, "resize-none")} />
              </div>

              {error && (
                <p role="alert" className="text-sm text-rose-600">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save task"}
                </Button>
                <p className="text-xs text-muted">Saved to your account.</p>
              </div>
            </form>
          </Card>
        </div>

        {/* Saved tasks */}
        <Card className="h-fit animate-fade-up [animation-delay:160ms]">
          <CardHeader title="Waiting to be scheduled" />
          {listError && (
            <p role="alert" className="mb-3 text-sm text-rose-600">
              {listError}
            </p>
          )}
          {tasks.length === 0 ? (
            <EmptyState>Tasks you save appear here.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {tasks.map((t) => (
                <li key={t.id} className="group flex items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-cream">
                  <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", CATEGORY_STYLES[t.category].dot)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{t.title}</p>
                    <p className="text-xs text-muted">
                      {formatDuration(t.durationMinutes)} · {t.priority} priority
                      {t.deadline ? ` · due ${relativeDay(fromISODate(t.deadline), now)}` : ""}
                    </p>
                    {t.preferredDays.length > 0 && (
                      <p className="mt-0.5 text-xs text-faint">Prefers {WEEK_ORDER.filter((d) => t.preferredDays.includes(d)).map((d) => WEEKDAY_SHORT[d]).join(", ")}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(t.id)}
                    aria-label={`Remove ${t.title}`}
                    className="rounded-lg p-1.5 text-faint opacity-100 transition hover:bg-rose-100 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <IconTrash size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tasks.length > 0 && (
            <ButtonLink href="/assistant" variant="secondary" size="sm" className="mt-4 w-full">
              Go to the assistant
            </ButtonLink>
          )}
        </Card>
      </div>
    </>
  );
}
