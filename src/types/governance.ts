// ── Link types (the Links page and its side panel) ─────────────────────────────
// Internal names keep "governance" (the API's link controls); customers see
// "Links", "Controls" and "History".

export type LinkState = "active" | "paused" | "expired" | "draft" | "archived";

/** The Links page filter: a state, everything, or the links that need a look. */
export type LinkFilter = LinkState | "all" | "attention";

export type RuleType = "geo" | "device" | "time_window" | "referrer" | "percentage";

export interface RoutingRule {
  id: number;
  type: RuleType;
  conditions: Record<string, unknown>;
  dest: string;
  desc: string;
  weight?: number;
  priority: number;
}

export interface CreateRoutingRulePayload {
  ruleType: RuleType;
  destinationUrl: string;
  conditions: Record<string, unknown>;
  weight?: number;
  priority?: number;
}

export interface AuditLogEntry {
  id: number;
  action: string;
  detail: string;
  time: string;
  color: string;
}

/** How a number moved against last week, worded by the server ("up from 8 last week"). */
export interface WeekChange {
  direction: "up" | "down" | "flat";
  text: string;
}

export interface LinkAttention {
  key: "unsafe" | "ends_soon" | "near_cap" | "dead_end";
  text: string;
}

export interface LinkResults {
  count: number;
  valueCents: number;
  currency: string;
}

export interface LinkCampaignInfo {
  id: number;
  name: string;
  color: string;
  guided: boolean;
}

export interface GovernanceLink {
  /** lookup_code is used as the stable public id */
  id: string;
  lookup_code: string;
  name: string;
  /** The link's own title, if it has one (`name` falls back to the code). */
  title: string | null;
  dest: string;
  /** The address to show and share: the customer's own domain while it is live, thin.ly otherwise. */
  short: string;
  /** The live own domain the link is shown with (go.yourbrand.com), or null for thin.ly. */
  domain: string | null;
  customDomainId: number | null;
  state: LinkState;
  clicks: number;
  cap: number | null;
  governance: boolean;
  activatesAt: string | null;
  expiresAt: string | null;
  pausedRedirectUrl: string | null;
  expiredRedirectUrl: string | null;
  campaign: string | null;
  linkCampaignId: number | null;
  linkCampaignColor: string | null;
  qrImageUrl: string | null;
  /** Count from index response; full list populated lazily on drawer open */
  rulesCount: number;
  rules: RoutingRule[];
  createdAt: string | null;
  isSafe: boolean | null;
  // This week — people only (bots left out), from the Links listing.
  peopleWeek: number;
  peoplePriorWeek: number;
  change: WeekChange | null;
  /** Seven days, oldest first; the last one is today. */
  dailyPeople: number[];
  lastClickedAt: string | null;
  results: LinkResults | null;
  campaignInfo: LinkCampaignInfo | null;
  channel: { name: string; kind: string } | null;
  attention: LinkAttention[];
}

export interface LinksSummary {
  peopleWeek: number;
  peoplePriorWeek: number;
  change: WeekChange | null;
  bestLink: { lookupCode: string; title: string; peopleWeek: number } | null;
  attention: { count: number; reasons: Partial<Record<LinkAttention["key"], number>> };
  resultsWeek: LinkResults;
  tracking: boolean;
  campaigns: { id: number; name: string; color: string; guided: boolean; links: number }[];
}

export interface CreateGovernedLinkPayload {
  originalUrl: string;
  title?: string;
  state: LinkState;
  clickCap?: number;
  activatesAt?: string;
  expiresAt?: string;
  linkCampaignId?: number | null;
  /** undefined: the default domain; null: thin.ly; a number: that own domain. */
  customDomainId?: number | null;
}

export const STATE_CONFIG: Record<
  LinkState,
  { label: string; color: string; emoji: string }
> = {
  active: { label: "Live", color: "#10b981", emoji: "◉" },
  paused: { label: "Paused", color: "#f59e0b", emoji: "⏸" },
  expired: { label: "Ended", color: "#ef4444", emoji: "⊘" },
  draft: { label: "Draft", color: "#6b7280", emoji: "◌" },
  archived: { label: "Archived", color: "#3b82f6", emoji: "⬡" },
};

// Sort options for the Links page (label + `sort_by:order` value).
export const GOV_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "created_at:desc", label: "Newest first" },
  { value: "people:desc", label: "Most people this week" },
  { value: "last_clicked:desc", label: "Clicked most recently" },
  { value: "clicks:desc", label: "Most clicks ever" },
  { value: "created_at:asc", label: "Oldest first" },
];
