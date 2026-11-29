// Days for the posts calendar (CREATOR_PAGES.md, Phase 6), in the creator's
// own time zone. Days are counted on the calendar, never as 24 hours, so a
// clock change can't shift one. Weeks start on Monday. No imports: the unit
// tests load this file as it is.

export type CalendarView = "month" | "week";

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const startOfWeek = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));
export const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
export const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months, 1);
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

/** "2026-11-28": a day, as the address and the lookups have it. */
export function dayKey(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The day "2026-11-28" stands for, or null (for "2026-02-31" too). */
export function parseDayKey(key: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(date) === key ? date : null;
}

/** A month on screen: Monday-to-Sunday weeks, from the week it starts in to
 * the week it ends in (four to six of them). */
export function monthWeeks(month: Date): Date[][] {
  const first = startOfMonth(month);
  const last = addDays(addMonths(first, 1), -1);
  const weeks: Date[][] = [];
  for (let start = startOfWeek(first); start <= last; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
  }
  return weeks;
}

export const weekDays = (date: Date) => Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(date), index));

/** The days a view shows around `focus`. */
export const visibleDays = (view: CalendarView, focus: Date) => (view === "week" ? weekDays(focus) : monthWeeks(focus).flat());

/** What to ask the server for: from the first day's start up to the start of
 * the day after the last. */
export const rangeOf = (days: Date[]) => ({ from: startOfDay(days[0]), to: addDays(days[days.length - 1], 1) });

/** One step back or on: a month, or a week. */
export const step = (view: CalendarView, focus: Date, by: number) => (view === "week" ? addDays(focus, 7 * by) : addMonths(focus, by));

/** Posts by the day they fall on, each day's in time order. */
export function byDay<T extends { at: string }>(posts: T[]): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const post of [...posts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const key = dayKey(new Date(post.at));
    days.set(key, [...(days.get(key) ?? []), post]);
  }
  return days;
}

const MINUTE = 60_000;
// The composer takes a time at least five minutes away.
const LEAD = 5 * MINUTE;

/** The next whole hour at least half an hour from `now`. */
function nextSlot(now: Date): Date {
  const slot = new Date(now.getTime() + 30 * MINUTE);
  if (slot.getMinutes() > 0 || slot.getSeconds() > 0 || slot.getMilliseconds() > 0) slot.setHours(slot.getHours() + 1, 0, 0, 0);
  return slot;
}

/** When a post planned for `day` goes out unless they change it: 9:00, or on
 * today once that's gone, the next whole hour at least half an hour away.
 * Null for a day that's over (or today, late at night). */
export function plannedTime(day: Date, now: Date, hour = 9): Date | null {
  if (startOfDay(day) < startOfDay(now)) return null;
  const usual = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
  if (usual.getTime() - now.getTime() >= LEAD) return usual;
  const slot = nextSlot(now);
  return sameDay(slot, day) ? slot : null;
}

/** A scheduled post moved to `day`: the same time of day there, or on today
 * once that time has gone, the next free slot. Null when it can't go there. */
export function movedTime(at: Date, day: Date, now: Date): Date | null {
  const moved = new Date(day.getFullYear(), day.getMonth(), day.getDate(), at.getHours(), at.getMinutes());
  if (moved.getTime() - now.getTime() >= LEAD) return moved;
  if (!sameDay(day, now)) return null;
  const slot = nextSlot(now);
  return sameDay(slot, day) ? slot : null;
}

/** "2026-11-30T09:00", what a datetime-local field holds. */
export function localInput(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${dayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A datetime-local value at least five minutes from now, or null. */
export function futureInput(value: string | null | undefined, now: Date): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getTime() - now.getTime() < LEAD ? null : date;
}

/** Dragging with a finger (useTouchDrag): how far the page scrolls this frame
 * with the finger at `y` on a screen `height` tall. Within `edge` of the top
 * it scrolls up (negative), within `edge` of the bottom down, faster nearer
 * the edge; anywhere else not at all. */
export function edgeSpeed(y: number, height: number, edge = 72): number {
  if (y < edge) return -Math.ceil((edge - Math.max(y, 0)) / 4);
  if (y > height - edge) return Math.ceil((Math.min(y, height) - (height - edge)) / 4);
  return 0;
}
