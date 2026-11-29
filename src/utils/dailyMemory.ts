// A small per-day memory in this browser: links made today, tasks ticked off
// today. It forgets itself the next day (by the visitor's own clock, not UTC);
// a browser that won't store it just doesn't remember, and the page still works.

/** Today's date on this device, e.g. "2026-11-26". */
export const todayKey = () => new Date().toLocaleDateString("en-CA");

export function readDaily<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { date: string; value: T };
    return parsed.date === todayKey() ? parsed.value : fallback;
  } catch {
    return fallback;
  }
}

export function writeDaily<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify({ date: todayKey(), value }));
  } catch {
    /* this browser won't remember it; the page still works */
  }
}
