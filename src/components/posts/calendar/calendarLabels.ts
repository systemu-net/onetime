// Words for the posts calendar, in the creator's own language and clock.
import type { CalendarPost } from "@/types/posts";
import { addDays, sameDay, startOfDay } from "./calendarDates";

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** "3:00 PM" */
export const timeLabel = (date: Date) => timeFormat.format(date);
/** "Saturday 28 November" */
export const dayLabel = (date: Date) => date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
/** "Sat 28 Nov, 3:00 PM" */
export const whenLabel = (date: Date) =>
  date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** "November 2026" */
export const monthTitle = (date: Date) => date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
/** "November" */
export const monthName = (date: Date) => date.toLocaleDateString(undefined, { month: "long" });

/** "Today", "Tomorrow" or "Yesterday"; null for any other day. */
export function relativeDay(day: Date, now: Date): string | null {
  if (sameDay(day, now)) return "Today";
  if (sameDay(day, addDays(startOfDay(now), 1))) return "Tomorrow";
  if (sameDay(day, addDays(startOfDay(now), -1))) return "Yesterday";
  return null;
}

/** "23 – 29 Nov 2026", however the language writes a range. */
export function weekTitle(days: Date[]): string {
  const format = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }) as Intl.DateTimeFormat & {
    formatRange?: (start: Date, end: Date) => string;
  };
  const start = days[0];
  const end = days[days.length - 1];
  return format.formatRange ? format.formatRange(start, end) : `${format.format(start)} – ${format.format(end)}`;
}

/** Monday first: "Mon", "Tue", … (2024 began on a Monday). */
export const weekdayNames = (style: "short" | "long" | "narrow") =>
  Array.from({ length: 7 }, (_, index) => new Date(2024, 0, 1 + index).toLocaleDateString(undefined, { weekday: style }));

/** The caption's first line, for a card. */
export const firstLine = (caption: string | null) => caption?.trim().split("\n")[0]?.trim() ?? "";

export const STATUS_WORD: Record<CalendarPost["status"], string> = {
  published: "Posted",
  scheduled: "Scheduled",
  archived: "Archived",
};

/** What a card says to a screen reader: "Scheduled for Mon 30 Nov, 9:00 AM: Kiln day". */
export function describePost(post: CalendarPost): string {
  const when = whenLabel(new Date(post.at));
  const state =
    post.status === "scheduled" ? `Scheduled for ${when}` : post.status === "archived" ? `Archived, posted ${when}` : `Posted ${when}`;
  const caption = firstLine(post.caption).slice(0, 80);
  return caption ? `${state}: ${caption}` : state;
}
