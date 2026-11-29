// Small helpers for a creator's page.
import type { Accent, ProfileLinkRow } from "@/types";

/** The links visitors see: shown, working links, pinned first. */
export function visibleLinks(links: ProfileLinkRow[] | undefined): ProfileLinkRow[] {
  const live = (links ?? []).filter((link) => link.visible !== false && link.state === "active");
  return [...live.filter((link) => link.pinned), ...live.filter((link) => !link.pinned)];
}

const TONES: Accent[] = ["lilac", "mint", "coral", "peach", "sun", "sky"];

export function initials(text: string): string {
  const cleaned = text.replace(/[^a-zA-Z0-9 ]/g, " ").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : cleaned.slice(0, 2);
  return letters.toUpperCase() || "@";
}

/** A steady colour per link, so a row keeps its colour from visit to visit. */
export function toneFor(key: string): Accent {
  const seed = (key.charCodeAt(0) || 0) + key.length;
  return TONES[seed % TONES.length];
}

export function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(".0", "")}k` : `${n}`;
}

export function yearFrom(iso?: string): string | null {
  if (!iso) return null;
  const year = new Date(iso).getFullYear();
  return Number.isFinite(year) ? `${year}` : null;
}

/** Two digits: 01, 02 … 10. */
export function twoDigits(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}
