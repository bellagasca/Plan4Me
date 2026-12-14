"use client";

import { useEffect, useState } from "react";
import { IconCalendar, IconCheck, IconLock, IconTrash } from "@/components/icons";
import { Button, ButtonLink, Card, CardHeader, PageHeader, StageTag, cx } from "@/components/ui/primitives";
import { WEEKDAY_LONG, WEEKDAY_SHORT, WEEK_ORDER, formatHM, parseHM } from "@/lib/dates";
import { DEFAULT_PREFERENCES, useAppData } from "@/lib/store";
import type { Preferences, ProtectedBlock, Weekday, WorkoutTime } from "@/lib/types";

const inputCls =
  "w-full rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-lilac-300 focus:bg-paper focus:outline-none";
const labelCls = "mb-1.5 block text-sm font-medium text-ink";

const WORKOUT: { value: WorkoutTime; label: string }[] = [
  { value: "morning", label: "Morning" },
  { value: "midday", label: "Midday" },
  { value: "evening", label: "Evening" },
  { value: "any", label: "Any time" },
];

function validate(p: Preferences): string | null {
  if (!p.displayName.trim()) return "Add the name you'd like to be greeted by.";
  if (parseHM(p.bedTime) <= parseHM(p.wakeTime)) return "Bedtime needs to be after wake-up time.";
  if (parseHM(p.workEnd) <= parseHM(p.workStart)) return "Working hours need to end after they start.";
  for (const b of p.protectedBlocks) {
    if (parseHM(b.end) <= parseHM(b.start)) return `“${b.label}” needs to end after it starts.`;
  }
  return null;
}

export function SettingsView() {
  const { preferences, savePreferences, account } = useAppData();
  const [draft, setDraft] = useState<Preferences>(preferences);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const [newBlock, setNewBlock] = useState<Omit<ProtectedBlock, "id">>({ label: "", day: 3, start: "18:00", end: "20:00" });

  useEffect(() => setDraft(preferences), [preferences]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(preferences);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setStatus("idle");
  }

  function toggleStudyDay(d: Weekday) {
    update("studyDays", draft.studyDays.includes(d) ? draft.studyDays.filter((x) => x !== d) : [...draft.studyDays, d]);
  }

  function addBlock() {
    if (!newBlock.label.trim()) return setError("Give the personal time a name, like “Family dinner”.");
    if (parseHM(newBlock.end) <= parseHM(newBlock.start)) return setError("Personal time needs to end after it starts.");
    setError(null);
    update("protectedBlocks", [...draft.protectedBlocks, { ...newBlock, label: newBlock.label.trim(), id: `pb-${Date.now().toString(36)}` }]);
    setNewBlock((b) => ({ ...b, label: "" }));
  }

  async function onSave() {
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setStatus("saving");
    try {
      await savePreferences(draft);
      setStatus("saved");
    } catch (err) {
      setStatus("idle");
      setError(`Couldn't save: ${(err as Error).message}`);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings and Preferences"
        title="Shape how your days are planned"
        description="The assistant uses these to choose realistic times and to protect your rest."
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="animate-fade-up">
            <CardHeader title="Daily rhythm" />
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="name" className={labelCls}>
                  Your name
                </label>
                <input id="name" value={draft.displayName} onChange={(e) => update("displayName", e.target.value)} className={inputCls} />
              </div>
              <TimeField id="wake" label="Wake-up time" value={draft.wakeTime} onChange={(v) => update("wakeTime", v)} />
              <TimeField id="bed" label="Bedtime" value={draft.bedTime} onChange={(v) => update("bedTime", v)} />
              <TimeField id="ws" label="Working hours start" value={draft.workStart} onChange={(v) => update("workStart", v)} />
              <TimeField id="we" label="Working hours end" value={draft.workEnd} onChange={(v) => update("workEnd", v)} />
            </div>
          </Card>

          <Card className="animate-fade-up [animation-delay:60ms]">
            <CardHeader title="Balance" />
            <div className="space-y-6">
              <fieldset>
                <legend className={labelCls}>Preferred workout time</legend>
                <div className="inline-flex flex-wrap rounded-full border border-line bg-paper p-1">
                  {WORKOUT.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      aria-pressed={draft.workoutTime === w.value}
                      onClick={() => update("workoutTime", w.value)}
                      className={cx(
                        "rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200",
                        draft.workoutTime === w.value ? "bg-ink text-cream" : "text-muted hover:text-ink",
                      )}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="break" className={labelCls}>
                    Break between activities
                  </label>
                  <select id="break" value={draft.breakMinutes} onChange={(e) => update("breakMinutes", Number(e.target.value))} className={inputCls}>
                    {[0, 5, 10, 15, 20, 30, 45].map((m) => (
                      <option key={m} value={m}>
                        {m === 0 ? "No break" : `${m} minutes`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="free" className={labelCls}>
                    Free time to protect each day
                  </label>
                  <select id="free" value={draft.freeTimeGoalMinutes} onChange={(e) => update("freeTimeGoalMinutes", Number(e.target.value))} className={inputCls}>
                    {[0, 60, 90, 120, 180, 240].map((m) => (
                      <option key={m} value={m}>
                        {m === 0 ? "No minimum" : `${m / 60} hour${m === 60 ? "" : "s"}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="max" className={labelCls}>
                    Daily maximum workload
                  </label>
                  <span className="text-sm font-semibold text-lilac-700">{draft.maxFocusHours} hours</span>
                </div>
                <input
                  id="max"
                  type="range"
                  min={2}
                  max={12}
                  value={draft.maxFocusHours}
                  onChange={(e) => update("maxFocusHours", Number(e.target.value))}
                  className="w-full accent-[var(--color-lilac-600)]"
                />
                <p className="mt-1 text-xs text-muted">The assistant won&apos;t schedule more focused work than this in one day.</p>
              </div>

              <fieldset>
                <legend className={labelCls}>Preferred days for studying or working</legend>
                <div className="flex flex-wrap gap-2">
                  {WEEK_ORDER.map((d) => {
                    const on = draft.studyDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleStudyDay(d)}
                        className={cx(
                          "h-10 w-12 rounded-xl border text-sm font-medium transition-all duration-200",
                          on ? "border-mist-600 bg-mist-600 text-white" : "border-line bg-paper text-muted hover:border-mist-300",
                        )}
                      >
                        {WEEKDAY_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </Card>

          <Card className="animate-fade-up [animation-delay:120ms]">
            <CardHeader title="Personal time and unavailable hours" icon={<IconLock size={18} />} />
            <p className="-mt-2 mb-4 text-sm text-muted">Weekly time that is never scheduled over.</p>
            <ul className="space-y-2">
              {draft.protectedBlocks.length === 0 && <li className="text-sm text-muted">None yet.</li>}
              {draft.protectedBlocks.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 rounded-2xl bg-peach-100/60 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{b.label}</p>
                    <p className="text-xs text-muted">
                      {WEEKDAY_LONG[b.day]}s · {formatHM(b.start)} – {formatHM(b.end)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => update("protectedBlocks", draft.protectedBlocks.filter((x) => x.id !== b.id))}
                    aria-label={`Remove ${b.label}`}
                    className="rounded-lg p-1.5 text-faint transition hover:bg-rose-100 hover:text-rose-600"
                  >
                    <IconTrash size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2 rounded-2xl border border-dashed border-line p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
              <input
                aria-label="Name"
                placeholder="e.g. Family dinner"
                value={newBlock.label}
                onChange={(e) => setNewBlock((b) => ({ ...b, label: e.target.value }))}
                className={cx(inputCls, "sm:col-span-4")}
              />
              <select
                aria-label="Day"
                value={newBlock.day}
                onChange={(e) => setNewBlock((b) => ({ ...b, day: Number(e.target.value) as Weekday }))}
                className={inputCls}
              >
                {WEEK_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAY_LONG[d]}
                  </option>
                ))}
              </select>
              <input aria-label="Start" type="time" value={newBlock.start} onChange={(e) => setNewBlock((b) => ({ ...b, start: e.target.value }))} className={inputCls} />
              <input aria-label="End" type="time" value={newBlock.end} onChange={(e) => setNewBlock((b) => ({ ...b, end: e.target.value }))} className={inputCls} />
              <Button variant="secondary" size="sm" onClick={addBlock}>
                Add
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="animate-fade-up">
            <CardHeader title="Account" />
            <p className="text-sm text-muted">Signed in as</p>
            <p className="truncate font-medium" title={account.email}>
              {account.email}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <ButtonLink href="/update-password" variant="secondary" size="sm">
                Change password
              </ButtonLink>
              <form action="/auth/signout" method="post">
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            </div>
          </Card>

          <Card className="animate-fade-up [animation-delay:60ms]">
            <CardHeader title="Google Calendar" icon={<IconCalendar size={18} />} action={<StageTag stage={3} />} />
            <div className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full bg-faint" /> Not connected
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              When connected, Plan4Me will ask only for permission to read your events and add the ones you approve. You&apos;ll be able to disconnect at any time.
            </p>
            <Button disabled className="mt-5 w-full" title="Available in Stage 3">
              Connect Google Calendar
            </Button>
          </Card>

          <div className="sticky top-20 space-y-3 rounded-[var(--radius-card)] bg-gradient-to-br from-mist-50 to-lilac-50 p-5 ring-1 ring-line lg:top-8">
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            {status === "saved" && !dirty && (
              <p role="status" className="flex items-center gap-2 text-sm font-medium text-sage-600">
                <IconCheck size={16} /> Preferences saved
              </p>
            )}
            <Button onClick={onSave} disabled={!dirty || status === "saving"} className="w-full">
              {status === "saving" ? "Saving…" : "Save preferences"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setDraft({ ...DEFAULT_PREFERENCES, displayName: draft.displayName });
                setStatus("idle");
                setError(null);
              }}
            >
              Reset to defaults
            </Button>
            <p className="text-xs text-muted">Saved to your account, so they follow you to any device.</p>
          </div>
        </div>
      </div>
    </>
  );
}

function TimeField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <input id={id} type="time" value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} />
    </div>
  );
}
