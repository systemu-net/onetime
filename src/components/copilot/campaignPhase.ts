// Where a guided campaign stands, in the words both campaign pages use: the
// cards on the Campaigns list (CampaignsHubPage) and the campaign's own page
// (CampaignCommandPage). retro.css colours each one (cx-phase--<phase>).

export type Phase = "running" | "ready" | "paused" | "ended";

export const PHASE_LABEL: Record<Phase, string> = {
  running: "Running",
  ready: "Ready to launch",
  paused: "Paused",
  ended: "Ended",
};

/** Paused comes first, then a closed window; nothing live and nothing spent yet is ready to launch. */
export function phaseFrom({
  state,
  ended,
  liveChannels,
  spendCents,
}: {
  state: string;
  ended: boolean;
  liveChannels: number;
  spendCents: number;
}): Phase {
  if (state === "paused") return "paused";
  if (ended) return "ended";
  if (liveChannels === 0 && spendCents === 0) return "ready";
  return "running";
}
