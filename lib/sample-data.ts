/**
 * SAMPLE DATA, used only in Stage 1 so the pages have something to show.
 * Stage 3 replaces this with events imported from the user's Google Calendar.
 * Events are generated relative to "now" so the preview always looks current.
 */
import { addDays, atTime, startOfWeek, toISODate } from "./dates";
import type { CalendarEvent, Category, Deadline, Weekday } from "./types";

interface Pattern {
  day: Weekday;
  title: string;
  start: string;
  end: string;
  category: Category;
  location?: string;
}

const WEEKLY_PATTERN: Pattern[] = [
  { day: 1, title: "Accounting 201", start: "09:30", end: "10:45", category: "class", location: "Hall B" },
  { day: 1, title: "Library shift", start: "13:00", end: "16:00", category: "work" },
  { day: 1, title: "Gym", start: "18:00", end: "19:00", category: "fitness" },

  { day: 2, title: "Marketing seminar", start: "10:00", end: "11:30", category: "class", location: "Room 214" },
  { day: 2, title: "Study group", start: "14:00", end: "15:30", category: "study" },
  { day: 2, title: "Soccer practice", start: "17:30", end: "19:00", category: "fitness" },

  { day: 3, title: "Accounting 201", start: "09:30", end: "10:45", category: "class", location: "Hall B" },
  { day: 3, title: "Library shift", start: "13:00", end: "16:00", category: "work" },
  { day: 3, title: "Dinner with Maya", start: "19:00", end: "20:30", category: "personal" },

  { day: 4, title: "Marketing seminar", start: "10:00", end: "11:30", category: "class", location: "Room 214" },
  { day: 4, title: "Office hours", start: "15:00", end: "15:30", category: "class" },
  { day: 4, title: "Yoga", start: "18:00", end: "19:00", category: "fitness" },

  { day: 5, title: "Library shift", start: "10:00", end: "14:00", category: "work" },
  { day: 5, title: "Coffee with Jordan", start: "16:00", end: "17:00", category: "personal" },

  { day: 6, title: "Farmers market", start: "10:00", end: "11:30", category: "personal" },

  { day: 0, title: "Family call", start: "17:00", end: "18:00", category: "personal" },
];

/** Sample events from 4 weeks before to 8 weeks after the current week. */
export function generateSampleEvents(now: Date): CalendarEvent[] {
  const firstMonday = addDays(startOfWeek(now), -28);
  const events: CalendarEvent[] = [];
  for (let i = 0; i < 7 * 13; i++) {
    const day = addDays(firstMonday, i);
    for (const p of WEEKLY_PATTERN) {
      if (p.day !== day.getDay()) continue;
      events.push({
        id: `sample-${toISODate(day)}-${p.start}-${p.title}`,
        title: p.title,
        start: atTime(day, p.start),
        end: atTime(day, p.end),
        category: p.category,
        location: p.location,
        source: "sample",
      });
    }
  }
  return events.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function generateSampleDeadlines(now: Date): Deadline[] {
  const monday = startOfWeek(now);
  return [
    { id: "d1", title: "Accounting problem set", due: atTime(addDays(monday, 3), "23:59"), category: "class" },
    { id: "d2", title: "Research paper", due: atTime(addDays(monday, 6), "23:59"), category: "study" },
    { id: "d3", title: "Marketing case study", due: atTime(addDays(monday, 9), "17:00"), category: "class" },
  ];
}
