import type { ChannelStatus, Verdict, VerdictKey } from "@/types/copilot";
import { Pill, type PillTone } from "../ui";

const VERDICT_TONE: Record<VerdictKey, PillTone> = {
  working: "good",
  watch: "warn",
  cut: "bad",
  learning: "info",
  not_started: "neutral",
  skipped: "neutral",
};

/** The one-word judgement on a channel. The reason travels with it as a tooltip. */
export function VerdictChip({ verdict }: { verdict: Verdict }) {
  return (
    <span title={verdict.reason}>
      <Pill tone={VERDICT_TONE[verdict.key] ?? "neutral"} dot>
        {verdict.label}
      </Pill>
    </span>
  );
}

const STATUS: Record<ChannelStatus, { label: string; tone: PillTone }> = {
  planned: { label: "Not launched", tone: "neutral" },
  live: { label: "Live", tone: "good" },
  paused: { label: "Paused", tone: "warn" },
  completed: { label: "Finished", tone: "info" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export function StatusChip({ status }: { status: ChannelStatus }) {
  const meta = STATUS[status] ?? STATUS.planned;
  return (
    <Pill tone={meta.tone} dot={status === "live"}>
      {meta.label}
    </Pill>
  );
}
