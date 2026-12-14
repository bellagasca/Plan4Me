"use client";

/**
 * Stage 1 app state. Tasks and preferences are saved in this browser
 * (localStorage) so the forms genuinely work before accounts exist.
 * Stage 2 moves both into Supabase, tied to the signed-in user.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { generateSampleDeadlines, generateSampleEvents } from "./sample-data";
import type { CalendarEvent, Deadline, Preferences, Task } from "./types";

export const DEFAULT_PREFERENCES: Preferences = {
  displayName: "Bella",
  wakeTime: "07:30",
  bedTime: "23:00",
  workStart: "09:00",
  workEnd: "18:00",
  workoutTime: "evening",
  breakMinutes: 15,
  maxFocusHours: 6,
  freeTimeGoalMinutes: 120,
  studyDays: [1, 2, 3, 4, 0],
  protectedBlocks: [{ id: "pb1", label: "Sunday reset", day: 0, start: "09:00", end: "12:00" }],
};

const PREFS_KEY = "plan4me.preferences.v1";
const TASKS_KEY = "plan4me.tasks.v1";

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, quota). The app keeps working in memory.
  }
}

interface AppData {
  now: Date;
  events: CalendarEvent[];
  deadlines: Deadline[];
  tasks: Task[];
  preferences: Preferences;
  addTask: (task: Omit<Task, "id" | "createdAt">) => Task;
  removeTask: (id: string) => void;
  savePreferences: (prefs: Preferences) => void;
  isSampleData: true;
}

const AppDataContext = createContext<AppData | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  // Dates depend on the visitor's clock and time zone, so nothing renders
  // until we're in the browser. This avoids server/client mismatches.
  const [now, setNow] = useState<Date | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    setNow(new Date());
    setTasks(readJSON<Task[]>(TASKS_KEY, []));
    setPreferences({ ...DEFAULT_PREFERENCES, ...readJSON<Partial<Preferences>>(PREFS_KEY, {}) });
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = now ? now.toDateString() : "";
  // Regenerate sample data only when the date changes, not every minute.
  const events = useMemo(() => (today ? generateSampleEvents(new Date(today)) : []), [today]);
  const deadlines = useMemo(() => (today ? generateSampleDeadlines(new Date(today)) : []), [today]);

  const addTask = useCallback((input: Omit<Task, "id" | "createdAt">) => {
    const task: Task = {
      ...input,
      id: `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => {
      const next = [task, ...prev];
      writeJSON(TASKS_KEY, next);
      return next;
    });
    return task;
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      writeJSON(TASKS_KEY, next);
      return next;
    });
  }, []);

  const savePreferences = useCallback((prefs: Preferences) => {
    setPreferences(prefs);
    writeJSON(PREFS_KEY, prefs);
  }, []);

  if (!now) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
        <div className="h-2 w-24 overflow-hidden rounded-full bg-lilac-100">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-lilac-300" />
        </div>
      </div>
    );
  }

  return (
    <AppDataContext.Provider
      value={{ now, events, deadlines, tasks, preferences, addTask, removeTask, savePreferences, isSampleData: true }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppData {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside <AppDataProvider>");
  return ctx;
}
