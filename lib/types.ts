/** 0 = Sunday … 6 = Saturday, matching Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Category = "class" | "work" | "study" | "fitness" | "personal";

export type EventSource = "sample" | "google" | "apple" | "outlook" | "plan4me";

/** "calendar" = an event from the user's own connected calendar. */
export type EventCategory = Category | "calendar";

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  /** Exclusive. For all-day events, local midnight after the last day. */
  end: Date;
  category: EventCategory;
  location?: string;
  source: EventSource;
  /** All-day events never block time. */
  allDay?: boolean;
  /** False for events marked "free" in the calendar. Defaults to true. */
  busy?: boolean;
}

export interface Deadline {
  id: string;
  title: string;
  due: Date;
  category: Category;
}

export type Priority = "low" | "medium" | "high";

export type TaskStatus = "unscheduled" | "scheduled" | "done";

export interface Task {
  id: string;
  status: TaskStatus;
  title: string;
  durationMinutes: number;
  /** yyyy-mm-dd, local time. Optional: some tasks just need to happen "this week". */
  deadline?: string;
  preferredDays: Weekday[];
  priority: Priority;
  category: Category;
  notes?: string;
  createdAt: string;
}

/** An approved time for a task (a task may have several sessions). */
export interface PlannedBlock {
  id: string;
  taskId: string;
  start: Date;
  end: Date;
  /** What happened, once the session is over. */
  outcome?: "done" | "missed" | null;
  /** When the user last used "Add to calendar" for this time. */
  addedToCalendarAt?: string | null;
}

export type WorkoutTime = "morning" | "midday" | "evening" | "any";

export interface ProtectedBlock {
  id: string;
  label: string;
  day: Weekday;
  /** "HH:MM", 24-hour */
  start: string;
  end: string;
}

export interface Preferences {
  displayName: string;
  wakeTime: string;
  bedTime: string;
  workStart: string;
  workEnd: string;
  workoutTime: WorkoutTime;
  breakMinutes: number;
  maxFocusHours: number;
  /** Minutes of unplanned free time to protect every day. */
  freeTimeGoalMinutes: number;
  studyDays: Weekday[];
  protectedBlocks: ProtectedBlock[];
}

export interface TimeRange {
  start: Date;
  end: Date;
}
