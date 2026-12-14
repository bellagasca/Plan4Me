"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconCheck, IconSparkle, IconTrash } from "@/components/icons";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, cx } from "@/components/ui/primitives";
import { CATEGORIES, CATEGORY_STYLES } from "@/lib/categories";
import { WEEKDAY_SHORT, WEEK_ORDER, formatDuration, fromISODate, relativeDay, toISODate } from "@/lib/dates";
import { parseTaskRequest, type TaskDraft } from "@/lib/nlp/parse-task";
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
  const router = useRouter();
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [findAfterSave, setFindAfterSave] = useState(true);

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

  /** Reads the typed request and fills in the form below for review. */
  function understand() {
    if (!request.trim()) return;
    const d = parseTaskRequest(request, now);
    setDraft(d);
    setTitle(d.title);
    setHours(Math.min(8, Math.floor(d.durationMinutes / 60)));
    setMinutes([0, 15, 30, 45].reduce((best, m) => (Math.abs(m - (d.durationMinutes % 60)) < Math.abs(best - (d.durationMinutes % 60)) ? m : best), 0));
    setDeadline(d.deadline ?? "");
    setPreferredDays(d.preferredDays);
    setPriority(d.priority);
    setCategory(d.category);
    setSaved(null);
    setError(null);
    window.setTimeout(() => document.getElementById("title")?.focus(), 50);
  }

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
      setDraft(null);
      setRequest("");
      reset();
      if (findAfterSave) router.push(`/assistant?task=${task.id}`);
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
            <CardHeader title="Just say it" icon={<IconSparkle size={18} />} />
            <label htmlFor="request" className="sr-only">
              Describe your task
            </label>
            <textarea
              id="request"
              rows={3}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  understand();
                }
              }}
              placeholder="e.g. I need three hours to finish my research paper by Sunday."
              className={cx(inputCls, "resize-none text-base")}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setRequest(ex);
                    setDraft(null);
                  }}
                  className="rounded-full border border-line bg-paper px-3 py-1.5 text-left text-xs text-muted transition-colors hover:border-lilac-300 hover:text-ink"
                >
                  {ex}
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button onClick={understand} disabled={!request.trim()}>
                Read my request
              </Button>
              <p className="text-xs text-muted">Fills in the details below for you to check.</p>
            </div>
            {draft && (
              <div role="status" className="mt-5 rounded-2xl bg-lilac-50 p-4 text-sm ring-1 ring-lilac-100">
                <p className="font-semibold text-lilac-700">Here&apos;s what I understood: “{draft.title}”</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {draft.understood.map((u) => (
                    <li key={u} className="rounded-full bg-paper px-3 py-1 text-xs text-ink ring-1 ring-line">
                      {u}
                    </li>
                  ))}
                </ul>
                {draft.guessed.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-peach-600">
                    {draft.guessed.map((g) => (
                      <li key={g}>• {g}. Change it below if that&apos;s not right.</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>

          {/* Manual form */}
          <Card className="animate-fade-up [animation-delay:80ms]">
            <CardHeader title={draft ? "Check the details" : "Enter details"} />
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
                  {saving ? "Saving…" : findAfterSave ? "Save and find a time" : "Save task"}
                </Button>
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={findAfterSave}
                    onChange={(e) => setFindAfterSave(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-lilac-600)]"
                  />
                  Find a time right after saving
                </label>
              </div>
            </form>
          </Card>
        </div>

        {/* Saved tasks */}
        <Card className="h-fit animate-fade-up [animation-delay:160ms]">
          <CardHeader title="Your tasks" />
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
                      {t.status === "scheduled" && <span className="font-medium text-lilac-700">Planned · </span>}
                      {t.status === "done" && <span className="font-medium text-sage-600">Done · </span>}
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
