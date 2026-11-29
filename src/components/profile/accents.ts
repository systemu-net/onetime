// A page's colour: one of the presets, or any colour from the wheel.
import type { NamedAccent } from "@/types";

export const ACCENTS: NamedAccent[] = ["violet", "mint", "coral", "peach", "lilac", "sun", "sky"];

/** A vivid colour for each preset: the chips, and where the wheel starts. */
export const NAMED_ACCENT_HEX: Record<NamedAccent, string> = {
  violet: "#7c3aed",
  mint: "#10b981",
  coral: "#ef4444",
  peach: "#f59e0b",
  lilac: "#a855f7",
  sun: "#eab308",
  sky: "#0ea5e9",
};

export function accentHex(accent: string | null | undefined): string {
  if (accent && accent.startsWith("#")) return accent;
  return NAMED_ACCENT_HEX[(accent as NamedAccent) ?? "violet"] ?? NAMED_ACCENT_HEX.violet;
}
