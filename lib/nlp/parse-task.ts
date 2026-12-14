/**
 * Turns a plain-language request ("I need three hours to finish my research
 * paper by Sunday") into a task draft. Rule-based and free: no AI service.
 * The result is always shown to the user to confirm or fix before saving,
 * and it never decides *when* something happens; the scheduling engine does.
 */
import { addDays, startOfDay, startOfWeek, toISODate } from "../dates";
import type { Category, Priority, Weekday } from "../types";

export interface TaskDraft {
  title: string;
  durationMinutes: number;
  /** yyyy-mm-dd, inclusive (the task should be done by the end of this day). */
  deadline?: string;
  preferredDays: Weekday[];
  priority: Priority;
  category: Category;
  /** Plain-language notes on what was read, for the review step. */
  understood: string[];
  /** Things that were guessed and are worth checking. */
  guessed: string[];
}

const WEEKDAY_NAMES: Record<string, Weekday> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};
// Short forms "sun" and "sat" are left out on purpose ("in the sun", "I sat").
const DAY_PATTERN = "sunday|monday|tuesday|wednesday|thursday|friday|saturday|mon|tues?|wed|thu(?:rs?)?|fri";
const DAY_LABEL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, fortyfive: 45,
  forty5: 45, sixty: 60, ninety: 90, couple: 2, few: 3,
};
const NUM = `(\\d+(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join("|")})`;

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5,
  jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
};

const CATEGORY_WORDS: [Category, RegExp][] = [
  ["fitness", /\b(gym|work ?out|exercise|run(?:ning)?|jog(?:ging)?|yoga|pilates|soccer|football|basketball|tennis|swim(?:ming)?|practice|training|lift(?:ing)?|hike|hiking|walk|cycling|bike ride|spin class|stretch(?:ing)?)\b/],
  ["study", /\b(study|studying|exam|midterm|final|test|quiz|homework|hw|essay|paper|research|thesis|assignment|chapter|reading|revise|revision|flashcards|lab report|problem set|pset|notes|lecture notes)\b/],
  ["class", /\b(lecture|seminar|office hours|tutorial|class)\b/],
  ["work", /\b(work|meeting|report|email|emails|project|presentation|slides|client|deck|proposal|invoice|budget|shift|interview|resume|cover letter|spreadsheet)\b/],
];

const DEFAULT_MINUTES: Record<Category, number> = { fitness: 60, study: 90, class: 60, work: 60, personal: 60 };

const toNumber = (s: string): number => (/^\d/.test(s) ? Number(s) : NUMBER_WORDS[s] ?? NaN);

function nextWeekday(from: Date, wd: Weekday, allowToday: boolean): Date {
  const base = startOfDay(from);
  let diff = (wd - base.getDay() + 7) % 7;
  if (diff === 0 && !allowToday) diff = 7;
  return addDays(base, diff);
}

function friendlyDate(d: Date, now: Date): string {
  const days = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

export function parseTaskRequest(input: string, now: Date = new Date()): TaskDraft {
  const original = input.trim();
  let text = ` ${original.toLowerCase().replace(/[’']/g, "'").replace(/[.!?]+\s*$/, "")} `;
  const understood: string[] = [];
  const guessed: string[] = [];
  /** Removes a matched phrase so it doesn't end up in the title. */
  const cut = (re: RegExp) => {
    text = text.replace(re, " ");
  };

  // ---------- Duration ----------
  let minutes: number | undefined;
  const dur: [RegExp, (m: RegExpMatchArray) => number][] = [
    [new RegExp(`\\b${NUM}\\s+and\\s+a\\s+half\\s+(?:hours?|hrs?)\\b`), (m) => toNumber(m[1]) * 60 + 30],
    [/\b(?:an|one)\s+hour\s+and\s+a\s+half\b/, () => 90],
    [/\bhalf\s+an?\s+hour\b/, () => 30],
    [/\b(\d+)\s*h(?:ours?|rs?)?\s*(?:and\s*)?(\d+)\s*m(?:in(?:ute)?s?)?\b/, (m) => Number(m[1]) * 60 + Number(m[2])],
    [new RegExp(`\\b(?:a\\s+)?${NUM}[-\\s]*(?:hours?|hrs?|h)\\b`), (m) => Math.round(toNumber(m[1]) * 60)],
    [new RegExp(`\\b(?:a\\s+)?${NUM}[-\\s]*(?:minutes?|mins?|m)\\b`), (m) => Math.round(toNumber(m[1]))],
    [/\b(?:an|one)\s+hour\b/, () => 60],
  ];
  for (const [re, fn] of dur) {
    const m = text.match(re);
    if (m) {
      const value = fn(m);
      if (Number.isFinite(value) && value >= 5 && value <= 16 * 60) {
        minutes = value;
        // Remove with the little words around it: "for two hours", "a one-hour", "2 hours of".
        cut(new RegExp(`\\b(?:for\\s+|about\\s+|around\\s+|roughly\\s+)?(?:a\\s+)?${m[0].trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s+(?:long|of|to|for))?\\b`));
        break;
      }
    }
  }

  // ---------- Priority (read before dates so "urgent" doesn't land in the title) ----------
  let priority: Priority = "medium";
  if (/\b(urgent|urgently|asap|important|high priority|critical|top priority|must)\b/.test(text)) {
    priority = "high";
    cut(/\b(urgent(?:ly)?|asap|important|high priority|critical|top priority)\b/g);
  } else if (/\b(low priority|no rush|whenever|sometime|eventually|if (?:i|there's) (?:have )?time)\b/.test(text)) {
    priority = "low";
    cut(/\b(low priority|no rush|whenever|sometime|eventually|if (?:i|there's) (?:have )?time)\b/g);
  }

  // ---------- Deadline ----------
  let deadline: Date | undefined;
  const today = startOfDay(now);
  const deadlineRules: [RegExp, (m: RegExpMatchArray) => Date | undefined][] = [
    [/\b(?:by|before|due|until|no later than)\s+(?:the\s+)?end\s+of\s+(?:the|this)\s+week\b/, () => addDays(startOfWeek(now), 6)],
    [/\b(?:by|before|due|until)\s+(?:the\s+)?end\s+of\s+(?:the|this)\s+month\b/, () => new Date(now.getFullYear(), now.getMonth() + 1, 0)],
    [/\b(?:by|before|due|until)\s+(?:the\s+)?end\s+of\s+next\s+week\b/, () => addDays(startOfWeek(now), 13)],
    [/\b(?:by|before|due|until)\s+(?:today|tonight)\b/, () => today],
    [/\b(?:by|before|due|until)\s+tomorrow\b/, () => addDays(today, 1)],
    // "next Monday" = that day in next week (weeks start Monday).
    [new RegExp(`\\b(?:by|before|due|until)\\s+next\\s+(${DAY_PATTERN})\\b`), (m) =>
      addDays(startOfWeek(now), 7 + ((WEEKDAY_NAMES[m[1]] + 6) % 7))],
    [new RegExp(`\\b(?:by|before|due|until|due on)\\s+(?:this\\s+)?(${DAY_PATTERN})(?:\\s+(?:night|evening|morning))?\\b`), (m) => {
      const target = nextWeekday(now, WEEKDAY_NAMES[m[1]], true);
      // "before Friday" means by the end of Thursday.
      return m[0].trim().startsWith("before") ? addDays(target, -1) : target;
    }],
    [new RegExp(`\\b(?:by|before|due|until|on)\\s+(${Object.keys(MONTHS).join("|")})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`), (m) => {
      let d = new Date(now.getFullYear(), MONTHS[m[1]], Number(m[2]));
      if (d < today) d = new Date(now.getFullYear() + 1, MONTHS[m[1]], Number(m[2]));
      return d;
    }],
    [/\b(?:by|before|due|until)\s+(\d{1,2})\/(\d{1,2})\b/, (m) => {
      let d = new Date(now.getFullYear(), Number(m[1]) - 1, Number(m[2]));
      if (d < today) d = new Date(now.getFullYear() + 1, Number(m[1]) - 1, Number(m[2]));
      return d;
    }],
    [/\b(?:by|before|due|until)\s+the\s+(\d{1,2})(?:st|nd|rd|th)\b/, (m) => {
      let d = new Date(now.getFullYear(), now.getMonth(), Number(m[1]));
      if (d < today) d = new Date(now.getFullYear(), now.getMonth() + 1, Number(m[1]));
      return d;
    }],
    [/\b(?:by|before|until)\s+(?:the\s+)?weekend\b/, () => nextWeekday(now, 5, true)],
    [/\b(?:this|by the|by)\s+week(?:end)?\b|\bthis week\b|\bbefore the week (?:is over|ends)\b/, (m) =>
      /weekend/.test(m[0]) ? addDays(startOfWeek(now), 6) : addDays(startOfWeek(now), 6)],
    [/\bnext week\b/, () => addDays(startOfWeek(now), 13)],
  ];
  for (const [re, fn] of deadlineRules) {
    const m = text.match(re);
    if (m) {
      const d = fn(m);
      if (d && d >= today) {
        deadline = d;
        cut(re);
        break;
      }
    }
  }

  // ---------- Preferred days ----------
  const preferred = new Set<Weekday>();
  const dayList = new RegExp(`\\b(?:on|this|next)?\\s*((?:${DAY_PATTERN})s?(?:\\s*(?:,|or|and|/)\\s*(?:${DAY_PATTERN})s?)*)\\b`, "g");
  for (const m of text.matchAll(dayList)) {
    for (const name of m[1].split(/\s*(?:,|or|and|\/)\s*/)) {
      const wd = WEEKDAY_NAMES[name.replace(/s$/, "")];
      if (wd !== undefined) preferred.add(wd);
    }
  }
  if (preferred.size) cut(new RegExp(`\\b(?:on|this|next)?\\s*(?:${DAY_PATTERN})s?(?:\\s*(?:,|or|and|/)\\s*(?:${DAY_PATTERN})s?)*\\b`, "g"));
  if (/\b(?:on\s+)?(?:the\s+)?weekends?\b/.test(text)) {
    preferred.add(6);
    preferred.add(0);
    cut(/\b(?:on\s+|this\s+|every\s+)?(?:the\s+)?weekends?\b/g);
  }
  if (/\bweekdays?\b/.test(text)) {
    [1, 2, 3, 4, 5].forEach((d) => preferred.add(d as Weekday));
    cut(/\b(?:on\s+|every\s+)?weekdays?\b/g);
  }
  if (/\btomorrow\b/.test(text)) {
    const t = addDays(today, 1);
    preferred.add(t.getDay() as Weekday);
    if (!deadline) deadline = t;
    cut(/\b(?:for\s+)?tomorrow\b/g);
  }
  if (/\b(?:today|tonight)\b/.test(text)) {
    preferred.add(today.getDay() as Weekday);
    if (!deadline) deadline = today;
    cut(/\b(?:for\s+)?(?:today|tonight)\b/g);
  }
  // "on Tuesday or Wednesday" with no deadline: finish by the last of those days.
  if (!deadline && preferred.size && preferred.size < 7) {
    const candidates = [...preferred].map((wd) => nextWeekday(now, wd, true));
    deadline = candidates.reduce((a, b) => (a > b ? a : b));
    guessed.push(`Assumed it should happen by ${friendlyDate(deadline, now)}`);
  }

  // ---------- Category ----------
  let category: Category = "personal";
  for (const [cat, re] of CATEGORY_WORDS) {
    if (re.test(original.toLowerCase())) {
      category = cat;
      break;
    }
  }

  if (minutes === undefined) {
    minutes = DEFAULT_MINUTES[category];
    guessed.push(`No length given, so assumed ${minutes >= 60 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`}`);
  }

  if (deadline && priority === "medium") {
    const daysLeft = Math.round((deadline.getTime() - today.getTime()) / 86_400_000);
    if (daysLeft <= 1) {
      priority = "high";
      guessed.push("Marked high priority because it's due very soon");
    }
  }

  // ---------- Title ----------
  let title = text
    .replace(/\b(?:i\s+)?(?:really\s+)?(?:(?:need|want|should|must|gotta|would like|'d like)(?:\s+to)?|(?:have|got|ought|plan)\s+to)\b/g, " ")
    .replace(/\b(?:please|can you|could you|help me|remind me to|let me|i'll|i will|make sure i|make sure to)\b/g, " ")
    .replace(/^\s*(?:schedule|book|find (?:some )?time (?:for|to)|make time (?:for|to)|block (?:out )?time (?:for|to)|set aside time (?:for|to)|add|put in|fit in|squeeze in)\b/g, " ")
    .replace(/\b(?:some\s+)?time\s+(?:for|to)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:to|for|a|an|the|some|my|i)\s+/i, "")
    .replace(/^(?:to|for|a|an|the|some)\s+/i, "")
    .replace(/\s+(?:to|for|by|on|this|in|at|and|of)$/i, "")
    .replace(/\s+(?:to|for|by|on|this|in|at|and|of)$/i, "")
    .replace(/[,;:\s]+$/g, "")
    .trim();
  // Keep the user's own capitalization where we can.
  const pos = original.toLowerCase().indexOf(title);
  if (title && pos >= 0) title = original.slice(pos, pos + title.length);
  title = title.charAt(0).toUpperCase() + title.slice(1);
  if (!title) {
    title = category === "personal" ? "New task" : { fitness: "Workout", study: "Study session", class: "Class prep", work: "Work session" }[category];
    guessed.push("Couldn't find a clear task name, so used a placeholder");
  }

  // ---------- Summary ----------
  const hrs = minutes >= 60 ? `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ""}` : `${minutes} min`;
  understood.push(`Length: ${hrs}`);
  if (deadline) understood.push(`Done by ${friendlyDate(deadline, now)}`);
  if (preferred.size) understood.push(`On ${[...preferred].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_LABEL[d]).join(" or ")}`);
  if (priority !== "medium") understood.push(`${priority === "high" ? "High" : "Low"} priority`);

  return {
    title: title.slice(0, 200),
    durationMinutes: minutes,
    deadline: deadline ? toISODate(deadline) : undefined,
    preferredDays: [...preferred].sort((a, b) => a - b),
    priority,
    category,
    understood,
    guessed,
  };
}
