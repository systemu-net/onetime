// Carries a brief from the public landing page across sign-up to the launch
// wizard, so a visitor who planned a campaign before having an account does
// not have to type it again. Session-scoped: it is gone when the tab closes.

import type { Brief } from "@/types/copilot";

const KEY = "thinly:brief";

export function saveBrief(brief: Partial<Brief>): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(brief));
  } catch {
    /* storage unavailable — the wizard simply starts empty */
  }
}

export function readSavedBrief(): Partial<Brief> | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Partial<Brief>) : null;
  } catch {
    return null;
  }
}

export function clearSavedBrief(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

export function hasSavedBrief(): boolean {
  return readSavedBrief() !== null;
}
