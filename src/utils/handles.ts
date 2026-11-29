// The rules for a page address (thin.ly/@name), for the fields that check one
// as people type: the homepage's "claim your page" box and the register page
// that carries the claim into sign-up. They mirror Profile::HANDLE_FORMAT and
// its length on the server; the reserved names and who has what stay there.

export const HANDLE_MIN = 2;
export const HANDLE_MAX = 30;
const HANDLE_FORMAT = /^[a-z0-9_.-]+$/;

/** Why the server would turn this down before anyone is asked, or null. */
export type HandleProblem = "too_short" | "too_long" | "invalid";

/** What someone typed, as an address can hold it: lowercase, and only letters, numbers, dots, dashes and underscores. */
export function cleanHandleInput(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, HANDLE_MAX);
}

export function handleProblem(handle: string): HandleProblem | null {
  if (handle.length < HANDLE_MIN) return "too_short";
  if (handle.length > HANDLE_MAX) return "too_long";
  if (!HANDLE_FORMAT.test(handle)) return "invalid";
  return null;
}

/** The query that takes a claimed name to the register page. */
export function claimSearch(handle: string): string {
  return `?handle=${encodeURIComponent(handle)}`;
}

/**
 * The name a register link claims (?handle=), the way the server will write
 * it, or null when there's none or it could never be an address.
 */
export function claimedHandle(search: string): string | null {
  const raw = new URLSearchParams(search).get("handle");
  if (!raw) return null;
  const handle = raw.trim().toLowerCase().replace(/^@/, "");
  return handleProblem(handle) ? null : handle;
}
