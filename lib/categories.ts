import type { Category, EventCategory } from "./types";

interface CategoryStyle {
  label: string;
  /** Solid colored dot */
  dot: string;
  /** Calendar block: soft fill, readable text, colored left edge */
  block: string;
  /** Small pill */
  chip: string;
}

// Full class strings (not built dynamically) so Tailwind can find them.
export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  class: {
    label: "Class",
    dot: "bg-mist-600",
    block: "bg-mist-100 text-mist-700 border-l-mist-600",
    chip: "bg-mist-100 text-mist-700",
  },
  study: {
    label: "Study",
    dot: "bg-lilac-600",
    block: "bg-lilac-100 text-lilac-700 border-l-lilac-600",
    chip: "bg-lilac-100 text-lilac-700",
  },
  work: {
    label: "Work",
    dot: "bg-stone-600",
    block: "bg-stone-100 text-stone-600 border-l-stone-600",
    chip: "bg-stone-100 text-stone-600",
  },
  fitness: {
    label: "Fitness",
    dot: "bg-sage-600",
    block: "bg-sage-100 text-sage-600 border-l-sage-600",
    chip: "bg-sage-100 text-sage-600",
  },
  personal: {
    label: "Personal",
    dot: "bg-peach-600",
    block: "bg-peach-100 text-peach-600 border-l-peach-600",
    chip: "bg-peach-100 text-peach-600",
  },
};

export const CATEGORIES = Object.keys(CATEGORY_STYLES) as Category[];

/** Styles for anything shown on the calendar, including the user's own events. */
export const EVENT_STYLES: Record<EventCategory, CategoryStyle> = {
  ...CATEGORY_STYLES,
  calendar: {
    label: "Your calendar",
    dot: "bg-mist-600",
    block: "bg-mist-100 text-mist-700 border-l-mist-600",
    chip: "bg-mist-100 text-mist-700",
  },
};
