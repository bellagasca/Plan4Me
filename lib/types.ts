/** 0 = Sunday … 6 = Saturday, matching Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Category = "class" | "work" | "study" | "fitness" | "personal";

export type EventSource = "sample" | "google" | "plan4me";

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  category: Category;
  location?: string;
  source: EventSource;
}

export interface Deadline {
  id: string;
  title: string;
  due: Date;
  category: Category;
}

export type Priority = "low" | "medium" | "high";

export interface Task {
  id: string;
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
