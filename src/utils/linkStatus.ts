// A link's status in plain words, with the date that matters next — shared by
// the Links rows and the link's side panel so both always say the same thing.

import type { PillTone } from "@/components/copilot/ui";
import type { GovernanceLink } from "@/types/governance";

/** What the side panel should open on. */
export type OpenFocus = "destination" | "qr" | undefined;

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function linkStatus(link: GovernanceLink, now = Date.now()): { label: string; tone: PillTone; note?: string } {
  const ends = link.expiresAt ? Date.parse(link.expiresAt) : null;
  const starts = link.activatesAt ? Date.parse(link.activatesAt) : null;
  switch (link.state) {
    case "active":
      if (ends !== null && ends < now) return { label: "Ended", tone: "neutral", note: `on ${DATE.format(ends)}` };
      if (link.cap !== null && link.clicks >= link.cap) return { label: "Limit reached", tone: "neutral" };
      return { label: "Live", tone: "good", note: ends !== null ? `until ${DATE.format(ends)}` : undefined };
    case "paused":
      return { label: "Paused", tone: "warn" };
    case "draft":
      return starts !== null && starts > now
        ? { label: "Scheduled", tone: "info", note: `starts ${DATE.format(starts)}` }
        : { label: "Draft", tone: "neutral" };
    case "expired":
      return { label: "Ended", tone: "neutral", note: ends !== null ? `on ${DATE.format(ends)}` : undefined };
    default:
      return { label: "Archived", tone: "neutral" };
  }
}
