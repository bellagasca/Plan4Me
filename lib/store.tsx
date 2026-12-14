"use client";

/**
 * App state for a signed-in user. Tasks and preferences are saved to the
 * user's account in Supabase (row level security keeps each user's data private).
 * Calendar events come from the user's connected calendar (private feed link,
 * read on the server). Until one is connected, a clearly labeled sample is shown.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { isCopyOf } from "./calendar-export";
import { addDays, fromISODate, startOfWeek } from "./dates";
import { generateSampleDeadlines, generateSampleEvents } from "./sample-data";
import { createClient } from "./supabase/client";
import type { CalendarEvent, Category, Deadline, PlannedBlock, Preferences, Priority, Task, TaskStatus, Weekday } from "./types";

export const DEFAULT_PREFERENCES: Preferences = {
  displayName: "",
  wakeTime: "07:30",
  bedTime: "23:00",
  workStart: "09:00",
  workEnd: "18:00",
  workoutTime: "evening",
  breakMinutes: 15,
  maxFocusHours: 6,
  freeTimeGoalMinutes: 120,
  studyDays: [1, 2, 3, 4, 0],
  protectedBlocks: [],
};

/** Stage 1 kept these in the browser. They're moved into the account once, then removed. */
const LEGACY_PREFS_KEY = "plan4me.preferences.v1";
const LEGACY_TASKS_KEY = "plan4me.tasks.v1";

interface TaskRow {
  id: string;
  title: string;
  duration_minutes: number;
  deadline: string | null;
  preferred_days: number[] | null;
  priority: Priority;
  category: Category;
  notes: string | null;
  status: TaskStatus;
  created_at: string;
}

const TASK_COLUMNS = "id,title,duration_minutes,deadline,preferred_days,priority,category,notes,status,created_at";

interface BlockRow {
  id: string;
  task_id: string;
  starts_at: string;
  ends_at: string;
  outcome: "done" | "missed" | null;
  added_to_calendar_at: string | null;
}
const BLOCK_COLUMNS = "id,task_id,starts_at,ends_at,outcome,added_to_calendar_at";
const rowToBlock = (r: BlockRow): PlannedBlock => ({
  id: r.id,
  taskId: r.task_id,
  start: new Date(r.starts_at),
  end: new Date(r.ends_at),
  outcome: r.outcome,
  addedToCalendarAt: r.added_to_calendar_at,
});

function rowToTask(r: TaskRow): Task {
  return {
    id: r.id,
    title: r.title,
    durationMinutes: r.duration_minutes,
    deadline: r.deadline ?? undefined,
    preferredDays: (r.preferred_days ?? []) as Weekday[],
    priority: r.priority,
    category: r.category,
    notes: r.notes ?? undefined,
    status: r.status ?? "unscheduled",
    createdAt: r.created_at,
  };
}

function taskToRow(t: Omit<Task, "id" | "createdAt" | "status">) {
  return {
    title: t.title,
    duration_minutes: t.durationMinutes,
    deadline: t.deadline ?? null,
    preferred_days: t.preferredDays,
    priority: t.priority,
    category: t.category,
    notes: t.notes ?? null,
  };
}

/** Preferences are stored as JSON; the display name has its own column. */
function splitPreferences(p: Preferences) {
  const { displayName, ...rest } = p;
  return { display_name: displayName.trim() || null, preferences: rest };
}

function readLegacy<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function clearLegacy() {
  try {
    window.localStorage.removeItem(LEGACY_TASKS_KEY);
    window.localStorage.removeItem(LEGACY_PREFS_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

interface ProfileRow {
  display_name: string | null;
  preferences: Partial<Preferences> | null;
}

export interface Account {
  id: string;
  email: string;
}

export type CalendarSource = "google" | "apple" | "outlook";

export type CalendarStatus =
  | { connected: false }
  | {
      connected: true;
      source: CalendarSource;
      calendarName: string | null;
      lastSyncedAt: string | null;
      lastError: string | null;
    };

type ApiEvent =
  | { id: string; title: string; location?: string; allDay: true; busy: false; startDate: string; endDate: string }
  | { id: string; title: string; location?: string; allDay: false; busy: boolean; start: string; end: string };

function toCalendarEvent(e: ApiEvent, source: CalendarSource): CalendarEvent {
  return e.allDay
    ? { id: e.id, title: e.title, location: e.location, allDay: true, busy: false, start: fromISODate(e.startDate), end: fromISODate(e.endDate), category: "calendar", source }
    : { id: e.id, title: e.title, location: e.location, allDay: false, busy: e.busy, start: new Date(e.start), end: new Date(e.end), category: "calendar", source };
}

async function readJsonError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return body.error ?? `Request failed (${res.status}).`;
  } catch {
    return `Request failed (${res.status}).`;
  }
}

/** How far around today real events are loaded. */
const RANGE_BEFORE_DAYS = 35;
const RANGE_AFTER_DAYS = 182;

interface AppData {
  now: Date;
  account: Account;
  events: CalendarEvent[];
  deadlines: Deadline[];
  tasks: Task[];
  preferences: Preferences;
  calendar: CalendarStatus;
  /** True while events are being (re)loaded from the connected calendar. */
  calendarSyncing: boolean;
  /**
   * True once the events shown are trustworthy: no calendar connected (sample),
   * or the connected calendar has loaded at least once. Suggestions wait for this.
   */
  calendarReady: boolean;
  /** Problem reading the connected calendar, in plain language. */
  calendarError: string | null;
  connectCalendar: (url: string) => Promise<{ upcomingCount: number }>;
  disconnectCalendar: () => Promise<void>;
  refreshCalendar: () => Promise<void>;
  /** One-time message, e.g. after moving browser-saved tasks into the account. */
  notice: string | null;
  dismissNotice: () => void;
  addTask: (task: Omit<Task, "id" | "createdAt" | "status">) => Promise<Task>;
  /** Approved times for tasks. */
  plannedBlocks: PlannedBlock[];
  /** Calendar events only (no Plan4Me blocks). */
  calendarEvents: CalendarEvent[];
  approveTimes: (taskId: string, sessions: { start: Date; end: Date }[]) => Promise<void>;
  unscheduleTask: (taskId: string) => Promise<void>;
  /** Move one approved session to a new time (after the user approves the move). */
  moveBlock: (blockId: string, to: { start: Date; end: Date }) => Promise<void>;
  /** Record how a finished session went. */
  setBlockOutcome: (blockId: string, outcome: "done" | "missed") => Promise<void>;
  /** Remember the user added this time to their own calendar. */
  markAddedToCalendar: (blockId: string) => Promise<void>;
  /** Mark a whole task as finished. */
  completeTask: (taskId: string) => Promise<void>;
  /** Delete one planned session. */
  deleteBlock: (blockId: string) => Promise<void>;
  removeTask: (id: string) => Promise<void>;
  savePreferences: (prefs: Preferences) => Promise<void>;
  /** True when events shown are the built-in sample, not the user's calendar. */
  isSampleData: boolean;
}

const AppDataContext = createContext<AppData | null>(null);

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready" };

export function AppDataProvider({ account, children }: { account: Account; children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  // Dates depend on the visitor's clock and time zone, so nothing renders
  // until we're in the browser.
  const [now, setNow] = useState<Date | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [plannedBlocks, setPlannedBlocks] = useState<PlannedBlock[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [calendar, setCalendar] = useState<CalendarStatus>({ connected: false });
  const [realEvents, setRealEvents] = useState<CalendarEvent[]>([]);
  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const lastSync = useRef(0);
  const [calendarLoadedOnce, setCalendarLoadedOnce] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadAccount() {
      setLoad({ status: "loading" });
      const [profileRes, tasksRes, calendarRes, blocksRes] = await Promise.all([
        supabase.from("profiles").select("display_name,preferences").eq("id", account.id).maybeSingle(),
        supabase.from("tasks").select(TASK_COLUMNS).order("created_at", { ascending: false }),
        fetch("/api/calendar", { cache: "no-store" }).catch(() => null),
        supabase.from("scheduled_blocks").select(BLOCK_COLUMNS).order("starts_at"),
      ]);
      if (cancelled) return;
      if (profileRes.error || tasksRes.error) {
        setLoad({ status: "error", message: (profileRes.error ?? tasksRes.error)!.message });
        return;
      }

      let profile = profileRes.data as ProfileRow | null;
      if (!profile) {
        // Accounts created before the profile trigger existed: create the row now.
        const created = await supabase
          .from("profiles")
          .insert({ id: account.id })
          .select("display_name,preferences")
          .single();
        if (cancelled) return;
        if (created.error) {
          setLoad({ status: "error", message: created.error.message });
          return;
        }
        profile = created.data as ProfileRow;
      }

      let prefs: Preferences = {
        ...DEFAULT_PREFERENCES,
        ...(profile?.preferences ?? {}),
        displayName: profile?.display_name ?? "",
      };
      let loadedTasks = ((tasksRes.data ?? []) as TaskRow[]).map(rowToTask);

      // One-time move of anything saved in this browser during Stage 1.
      const legacyTasks = readLegacy<Task[]>(LEGACY_TASKS_KEY) ?? [];
      const legacyPrefs = readLegacy<Partial<Preferences>>(LEGACY_PREFS_KEY);
      const messages: string[] = [];
      if (legacyTasks.length) {
        const moved = await supabase
          .from("tasks")
          .insert(legacyTasks.map((t) => taskToRow(t)))
          .select(TASK_COLUMNS);
        if (!moved.error) {
          loadedTasks = [...((moved.data ?? []) as TaskRow[]).map(rowToTask), ...loadedTasks];
          messages.push(`${legacyTasks.length} task${legacyTasks.length === 1 ? "" : "s"}`);
        }
      }
      const prefsEmpty = !profile?.preferences || Object.keys(profile.preferences).length === 0;
      if (legacyPrefs && prefsEmpty) {
        const merged: Preferences = { ...prefs, ...legacyPrefs, displayName: prefs.displayName || legacyPrefs.displayName || "" };
        const saved = await supabase.from("profiles").update(splitPreferences(merged)).eq("id", account.id);
        if (!saved.error) {
          prefs = merged;
          messages.push("your preferences");
        }
      }
      if (legacyTasks.length || legacyPrefs) clearLegacy();
      if (cancelled) return;

      if (calendarRes?.ok) {
        const status = (await calendarRes.json()) as CalendarStatus;
        if (!cancelled) setCalendar(status);
      }

      setPreferences(prefs);
      setTasks(loadedTasks);
      setPlannedBlocks(((blocksRes?.data ?? []) as BlockRow[]).map(rowToBlock));
      if (messages.length) setNotice(`Moved ${messages.join(" and ")} from this browser into your account.`);
      setLoad({ status: "ready" });
    }
    loadAccount();
    return () => {
      cancelled = true;
    };
  }, [supabase, account.id, attempt]);

  const today = now ? now.toDateString() : "";
  const connectedSource = calendar.connected ? calendar.source : null;

  /** Loads events from the connected calendar (server reads the private link). */
  const refreshCalendar = useCallback(async () => {
    if (!connectedSource) return;
    setCalendarSyncing(true);
    lastSync.current = Date.now();
    const base = startOfWeek(new Date());
    const params = new URLSearchParams({
      from: addDays(base, -RANGE_BEFORE_DAYS).toISOString(),
      to: addDays(base, RANGE_AFTER_DAYS).toISOString(),
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    try {
      const res = await fetch(`/api/calendar/events?${params}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCalendarError(body.error ?? "Couldn't read your calendar right now.");
        return;
      }
      if (body.connected === false) {
        setCalendar({ connected: false });
        setRealEvents([]);
        return;
      }
      setRealEvents((body.events as ApiEvent[]).map((e) => toCalendarEvent(e, connectedSource)));
      setCalendarLoadedOnce(true);
      setCalendarError(null);
      setCalendar((c) => (c.connected ? { ...c, lastSyncedAt: body.syncedAt, lastError: null, calendarName: body.calendarName ?? c.calendarName } : c));
    } catch {
      setCalendarError("Couldn't reach Plan4Me. Check your connection.");
    } finally {
      setCalendarSyncing(false);
    }
  }, [connectedSource]);

  // Load once connected, then keep fresh: every 10 minutes and when you come back to the tab.
  useEffect(() => {
    if (!connectedSource || load.status !== "ready") return;
    refreshCalendar();
    const timer = window.setInterval(refreshCalendar, 10 * 60_000);
    const onFocus = () => {
      if (Date.now() - lastSync.current > 2 * 60_000) refreshCalendar();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [connectedSource, load.status, refreshCalendar]);

  const connectCalendar = useCallback(async (url: string) => {
    const res = await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) throw new Error(await readJsonError(res));
    const body = await res.json();
    setRealEvents([]);
    setCalendarLoadedOnce(false);
    setCalendarError(null);
    setCalendar({
      connected: true,
      source: body.source,
      calendarName: body.calendarName,
      lastSyncedAt: body.lastSyncedAt,
      lastError: null,
    });
    return { upcomingCount: body.upcomingCount as number };
  }, []);

  const disconnectCalendar = useCallback(async () => {
    const res = await fetch("/api/calendar", { method: "DELETE" });
    if (!res.ok) throw new Error(await readJsonError(res));
    setCalendar({ connected: false });
    setRealEvents([]);
    setCalendarError(null);
  }, []);

  // Sample events only when no calendar is connected.
  const sampleEvents = useMemo(() => (today && !connectedSource ? generateSampleEvents(new Date(today)) : []), [today, connectedSource]);
  const calendarEvents = connectedSource ? realEvents : sampleEvents;

  // Approved Plan4Me times show on the calendar and count as busy for the scheduler.
  const events = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const planned: CalendarEvent[] = plannedBlocks
      .filter((b) => byId.has(b.taskId) && b.outcome !== "missed")
      .map((b) => {
        const t = byId.get(b.taskId)!;
        return { id: `plan-${b.id}`, title: t.title, start: b.start, end: b.end, category: t.category, source: "plan4me" as const, busy: true };
      });
    // If you've saved a Plan4Me time in your own calendar, show it once, not twice.
    const visibleCalendar = calendarEvents.filter((e) => !planned.some((p) => isCopyOf(e, p)));
    return [...visibleCalendar, ...planned];
  }, [calendarEvents, plannedBlocks, tasks]);
  const deadlines = useMemo(
    () => (today && !connectedSource ? generateSampleDeadlines(new Date(today)) : []),
    [today, connectedSource],
  );

  const addTask = useCallback(
    async (input: Omit<Task, "id" | "createdAt" | "status">) => {
      const { data, error } = await supabase.from("tasks").insert(taskToRow(input)).select(TASK_COLUMNS).single();
      if (error) throw new Error(error.message);
      const task = rowToTask(data as TaskRow);
      setTasks((prev) => [task, ...prev]);
      return task;
    },
    [supabase],
  );

  const removeTask = useCallback(
    async (id: string) => {
      let removed: Task | undefined;
      setTasks((prev) => {
        removed = prev.find((t) => t.id === id);
        return prev.filter((t) => t.id !== id);
      });
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) {
        // Put it back so the list matches what's really saved.
        if (removed) setTasks((prev) => [removed!, ...prev].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        throw new Error(error.message);
      }
    },
    [supabase],
  );

  const approveTimes = useCallback(
    async (taskId: string, sessions: { start: Date; end: Date }[]) => {
      const { data, error } = await supabase
        .from("scheduled_blocks")
        .insert(sessions.map((s) => ({ task_id: taskId, starts_at: s.start.toISOString(), ends_at: s.end.toISOString() })))
        .select(BLOCK_COLUMNS);
      if (error) throw new Error(error.message);
      const upd = await supabase.from("tasks").update({ status: "scheduled" }).eq("id", taskId);
      if (upd.error) throw new Error(upd.error.message);
      setPlannedBlocks((prev) => [...prev, ...((data ?? []) as BlockRow[]).map(rowToBlock)].sort((a, b) => a.start.getTime() - b.start.getTime()));
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: "scheduled" } : t)));
    },
    [supabase],
  );

  const unscheduleTask = useCallback(
    async (taskId: string) => {
      const del = await supabase.from("scheduled_blocks").delete().eq("task_id", taskId);
      if (del.error) throw new Error(del.error.message);
      const upd = await supabase.from("tasks").update({ status: "unscheduled" }).eq("id", taskId);
      if (upd.error) throw new Error(upd.error.message);
      setPlannedBlocks((prev) => prev.filter((b) => b.taskId !== taskId));
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: "unscheduled" } : t)));
    },
    [supabase],
  );

  const patchBlock = useCallback(
    async (blockId: string, patch: Record<string, unknown>) => {
      const { data, error } = await supabase.from("scheduled_blocks").update(patch).eq("id", blockId).select(BLOCK_COLUMNS).single();
      if (error) throw new Error(error.message);
      const updated = rowToBlock(data as BlockRow);
      setPlannedBlocks((prev) => prev.map((b) => (b.id === blockId ? updated : b)).sort((a, b) => a.start.getTime() - b.start.getTime()));
      return updated;
    },
    [supabase],
  );

  const moveBlock = useCallback(
    async (blockId: string, to: { start: Date; end: Date }) => {
      // A moved time isn't in the user's calendar yet, so clear "added".
      await patchBlock(blockId, { starts_at: to.start.toISOString(), ends_at: to.end.toISOString(), added_to_calendar_at: null });
    },
    [patchBlock],
  );

  const setTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      const { error } = await supabase.from("tasks").update({ status }).eq("id", taskId);
      if (error) throw new Error(error.message);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    },
    [supabase],
  );

  const setBlockOutcome = useCallback(
    async (blockId: string, outcome: "done" | "missed") => {
      const updated = await patchBlock(blockId, { outcome });
      // When every session of a task is done, the task is done.
      const siblings = plannedBlocks.map((b) => (b.id === blockId ? updated : b)).filter((b) => b.taskId === updated.taskId);
      if (outcome === "done" && siblings.every((b) => b.outcome === "done")) await setTaskStatus(updated.taskId, "done");
    },
    [patchBlock, plannedBlocks, setTaskStatus],
  );

  const markAddedToCalendar = useCallback(
    async (blockId: string) => {
      await patchBlock(blockId, { added_to_calendar_at: new Date().toISOString() });
    },
    [patchBlock],
  );

  const completeTask = useCallback((taskId: string) => setTaskStatus(taskId, "done"), [setTaskStatus]);

  const deleteBlock = useCallback(
    async (blockId: string) => {
      const block = plannedBlocks.find((b) => b.id === blockId);
      const { error } = await supabase.from("scheduled_blocks").delete().eq("id", blockId);
      if (error) throw new Error(error.message);
      setPlannedBlocks((prev) => prev.filter((b) => b.id !== blockId));
      if (block && !plannedBlocks.some((b) => b.id !== blockId && b.taskId === block.taskId)) await setTaskStatus(block.taskId, "unscheduled");
    },
    [supabase, plannedBlocks, setTaskStatus],
  );

  const savePreferences = useCallback(
    async (prefs: Preferences) => {
      const { error } = await supabase.from("profiles").update(splitPreferences(prefs)).eq("id", account.id);
      if (error) throw new Error(error.message);
      setPreferences(prefs);
    },
    [supabase, account.id],
  );

  if (load.status === "error") {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-[var(--radius-card)] border border-line bg-paper p-6 text-center shadow-[var(--shadow-soft)]">
        <p className="font-semibold">We couldn&apos;t load your account.</p>
        <p className="mt-2 text-sm text-muted">{load.message}</p>
        <button
          type="button"
          onClick={() => setAttempt((a) => a + 1)}
          className="mt-5 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-cream"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!now || load.status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true" aria-label="Loading your account">
        <div className="h-2 w-24 overflow-hidden rounded-full bg-lilac-100">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-lilac-300" />
        </div>
      </div>
    );
  }

  return (
    <AppDataContext.Provider
      value={{
        now,
        account,
        events,
        deadlines,
        tasks,
        preferences,
        calendar,
        calendarSyncing,
        // If loading failed, the banner says so; suggestions stay paused rather than guess.
        calendarReady: !connectedSource || calendarLoadedOnce,
        calendarError,
        connectCalendar,
        disconnectCalendar,
        refreshCalendar,
        notice,
        dismissNotice: () => setNotice(null),
        addTask,
        removeTask,
        plannedBlocks,
        calendarEvents,
        approveTimes,
        unscheduleTask,
        moveBlock,
        setBlockOutcome,
        markAddedToCalendar,
        completeTask,
        deleteBlock,
        savePreferences,
        isSampleData: !connectedSource,
      }}
    >
      <CalendarBanner calendar={calendar} error={calendarError} />
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppData {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside <AppDataProvider>");
  return ctx;
}

/** Shown above every app page: sample-data notice, or a problem with the connected calendar. */
function CalendarBanner({ calendar, error }: { calendar: CalendarStatus; error: string | null }) {
  if (calendar.connected && !error) return null;
  const problem = calendar.connected && error;
  return (
    <div
      role={problem ? "alert" : "status"}
      className={
        "mb-6 flex flex-col gap-2 rounded-2xl px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between " +
        (problem ? "bg-rose-100 text-rose-600" : "bg-lilac-50 text-lilac-700 ring-1 ring-lilac-100")
      }
    >
      <span>
        {problem
          ? `Your calendar couldn't be updated: ${error}`
          : "You're looking at a sample calendar. Connect your Google or Apple calendar to see your real schedule."}
      </span>
      <a href="/settings#calendar" className="shrink-0 font-medium underline underline-offset-4">
        {problem ? "Check calendar settings" : "Connect your calendar"}
      </a>
    </div>
  );
}
