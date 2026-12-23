// Shared by a creator's page and anything drawn outside it (sheets, the
// phone bar): the page's colour as CSS variables, the width at which the
// support column appears, and two small signals that let cards reach the
// page's layout without knowing how it's arranged.
import type { CSSProperties } from "react";

/** Wide enough for the right-hand support column. */
export const TWO_COLUMNS = "(min-width: 960px)";

/** The page's colour as the CSS variables its styles read. A preset name
 * ("violet", "mint"…) or a hex from the colour wheel. */
export function accentStyle(accent: string | null | undefined): CSSProperties {
  const value = accent || "violet";
  return (
    value.startsWith("#")
      ? {
          "--accent": value,
          "--accent-3": `color-mix(in srgb, ${value} 14%, #fff)`,
          "--accent-d": `color-mix(in srgb, ${value} 72%, #000)`,
        }
      : {
          "--accent": `var(--${value})`,
          "--accent-3": `var(--${value}-3)`,
          "--accent-d": `var(--${value}-d)`,
        }
  ) as CSSProperties;
}

export type PageSection = "support" | "members" | "links" | "shop" | "exclusives" | "posts";

const REVEAL = "tlp:reveal";
const CLOSE_SHEET = "tlp:close-sheet";

/** Ask the page to bring a section into view: on wide screens it scrolls
 * there, on phones it opens the support sheet. `focusId` is focused after. */
export function revealSection(section: PageSection, focusId?: string) {
  window.dispatchEvent(new CustomEvent(REVEAL, { detail: { section, focusId } }));
}

export function onRevealSection(handler: (section: PageSection, focusId?: string) => void): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<{ section: PageSection; focusId?: string }>).detail;
    handler(detail.section, detail.focusId);
  };
  window.addEventListener(REVEAL, listener);
  return () => window.removeEventListener(REVEAL, listener);
}

/** Close the phone's support sheet, e.g. before the sign-in sheet opens. */
export function closeSupportSheet() {
  window.dispatchEvent(new Event(CLOSE_SHEET));
}

export function onCloseSupportSheet(handler: () => void): () => void {
  window.addEventListener(CLOSE_SHEET, handler);
  return () => window.removeEventListener(CLOSE_SHEET, handler);
}
