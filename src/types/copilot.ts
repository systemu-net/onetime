// Types for guided campaigns: the catalog, the plan a brief turns into, and
// the live report of a launched campaign. Shapes mirror the Rails API
// (CampaignCatalog, CampaignPlanner, CampaignReport) one to one — snake_case
// is kept so a payload can be sent back unchanged.

export type GoalKey =
  | "supporters"
  | "awareness"
  | "traffic"
  | "leads"
  | "signups"
  | "sales"
  | "event"
  | "launch";

/** A creator's goal: people who support them or join on their thin.ly page. */
export const SUPPORTERS_GOAL: GoalKey = "supporters";

export type AudienceKey =
  | "developers"
  | "b2b"
  | "consumers"
  | "ecommerce"
  | "local"
  | "creators";

export type ChannelKind = "paid" | "owned" | "earned" | "offline";
export type ChannelStatus = "planned" | "live" | "paused" | "completed" | "skipped";

export interface CatalogGoal {
  key: GoalKey;
  label: string;
  tagline: string;
  metric_label: string;
  /** "own_page": the plan sends people to the customer's own thin.ly page unless they pick another. */
  destination?: "own_page";
}

export interface CatalogAudience {
  key: AudienceKey;
  label: string;
  hint: string;
}

export interface CatalogChannel {
  key: string;
  name: string;
  detail: string;
  kind: ChannelKind;
  min_budget_cents: number;
}

export interface FleetService {
  key: string;
  name: string;
  summary: string;
  state?: "included" | "setup" | "optional" | "active";
}

export interface PixelProvider {
  key: string;
  name: string;
  example: string;
  where: string;
}

export interface Catalog {
  goals: CatalogGoal[];
  audiences: CatalogAudience[];
  channels: CatalogChannel[];
  services: FleetService[];
  pixel_providers: PixelProvider[];
  /**
   * What is switched on for this thin.ly server. `extension_url` is the browser
   * extension's store listing; it is only mentioned to customers when set.
   */
  /** What this server has switched on; posts and members only when they're on for every new creator. */
  features?: { support?: boolean; posts?: boolean; members?: boolean; extension_url?: string | null };
}

// ── Brief ───────────────────────────────────────────────────────────────────

export interface SiteInsight {
  ok: boolean;
  /** The customer's own thin.ly page, read from their profile rather than fetched. */
  own_page?: boolean;
  /** Own page only: whether visitors can pay there (Support switched on and Stripe ready). */
  taking_support?: boolean;
  url?: string;
  title?: string | null;
  description?: string | null;
  brand?: string | null;
  image?: string | null;
  audience?: AudienceKey | null;
  goal?: GoalKey | null;
  headings?: string[];
  error?: string;
}

export interface Brief {
  goal: GoalKey | "";
  budget: string;
  currency: string;
  destination_url: string;
  brand_name: string;
  offer: string;
  audience: AudienceKey | "";
  audience_notes: string;
  days: number;
  starts_on?: string;
  site?: Pick<SiteInsight, "title" | "description" | "brand" | "audience">;
}

// ── Plan ────────────────────────────────────────────────────────────────────

export interface Benchmark {
  cpc_low_cents?: number;
  cpc_high_cents?: number;
  cpm_low_cents?: number;
  cpm_high_cents?: number;
}

export interface ChannelForecast {
  clicks_low?: number;
  clicks_high?: number;
  impressions_low?: number;
  impressions_high?: number;
}

export interface Creative {
  source?: "template" | "ai" | "edited";
  headlines?: string[];
  bodies?: string[];
  cta?: string;
  // 0 = the platform has no such field; null = no limit.
  limits?: { headline: number | null; body: number | null };
}

export interface ChecklistStep {
  key: string;
  label: string;
  detail: string;
  done: boolean;
}

export interface PlanChannel {
  key: string;
  name: string;
  detail: string;
  kind: ChannelKind;
  position: number;
  budget_cents: number;
  share: number;
  daily_budget_cents: number;
  fit: number;
  why: string;
  placement: string | null;
  launch_url: string | null;
  benchmark: Benchmark;
  forecast: ChannelForecast;
  utm: { source: string; medium: string; campaign: string };
  targeting: string[];
  creative: Creative;
  checklist: ChecklistStep[];
}

export interface PlanKpi {
  key: "visitors" | "cost_per_visitor" | "conversions";
  label: string;
  target?: number;
  target_cents?: number;
  detail: string;
}

export interface PlanMilestone {
  day: number;
  date: string;
  title: string;
  detail: string;
}

export interface PlanForecast {
  clicks_low: number;
  clicks_high: number;
  impressions_low: number;
  impressions_high: number;
  cost_per_click_low_cents: number | null;
  cost_per_click_high_cents: number | null;
  conversions_low?: number;
  conversions_high?: number;
  conversion_rate_low?: number;
  conversion_rate_high?: number;
  conversion_label?: string;
}

export interface Plan {
  version: number;
  generated_by: "rules" | "ai";
  generated_at: string;
  name: string;
  brand_name: string;
  summary: string;
  goal: {
    key: GoalKey;
    label: string;
    metric_label: string;
    conversion_label: string | null;
    ad_objective: string;
  };
  audience: {
    key: AudienceKey;
    label: string;
    notes: string | null;
    inferred: boolean;
    insight?: string | null;
  };
  budget: {
    total_cents: number;
    currency: string;
    media_cents: number;
    reserve_cents: number;
    daily_cents: number;
    days: number;
  };
  schedule: { starts_on: string; ends_on: string; days: number };
  channels: PlanChannel[];
  services: FleetService[];
  forecast: PlanForecast;
  kpis: PlanKpi[];
  timeline: PlanMilestone[];
  assumptions: string[];
  watch_outs?: string[];
}

export interface AiStatus {
  available: boolean;
  limit: number;
  used: number;
  remaining: number;
}

// ── Report ──────────────────────────────────────────────────────────────────

export type VerdictKey = "not_started" | "skipped" | "learning" | "working" | "watch" | "cut";

export interface Verdict {
  key: VerdictKey;
  label: string;
  reason: string;
}

export interface ReportLink {
  id: number;
  lookup_code: string;
  short_url: string;
  original_url: string;
  title: string | null;
  variant: string | null;
  state: string;
  is_safe: boolean | null;
  clicks: number;
  visitors: number;
  bots: number;
  qr_scans: number;
  conversions: number;
  qr_image_url: string | null;
}

export interface ReportChannel {
  id: number | null;
  key: string;
  name: string;
  detail: string | null;
  kind: ChannelKind;
  status: ChannelStatus;
  position: number;
  budget_cents: number;
  daily_budget_cents: number;
  spend_cents: number;
  spend_source: "logged" | "estimated" | "none";
  remaining_cents: number;
  benchmark: Benchmark;
  forecast: ChannelForecast;
  launched_at: string | null;
  launch_url: string | null;
  placement: string | null;
  rationale: string | null;
  targeting: string[];
  creative: Creative;
  checklist: ChecklistStep[];
  checklist_done: number;
  checklist_total: number;
  utm: { source?: string | null; medium?: string | null };
  links: ReportLink[];
  clicks: number;
  visitors: number;
  bots: number;
  qr_scans: number;
  visitors_24h: number;
  conversions: number;
  conversion_value_cents: number;
  cost_per_visitor_cents: number | null;
  cost_per_conversion_cents: number | null;
  conversion_rate: number | null;
  bot_share: number | null;
  verdict: Verdict;
}

export type InsightTone = "action" | "warn" | "win" | "info";
export type InsightAction =
  | "open_kit"
  | "log_spend"
  | "edit_budget"
  | "install_tracking"
  | "add_pixels"
  | "setup_support"
  | null;

export interface Insight {
  key: string;
  tone: InsightTone;
  title: string;
  body: string;
  channel_id: number | null;
  action: InsightAction;
}

export interface ReportTotals {
  clicks: number;
  visitors: number;
  bots: number;
  unique_visitors: number;
  qr_scans: number;
  visitors_24h: number;
  conversions: number;
  conversion_value_cents: number;
  budget_cents: number;
  allocated_cents: number;
  reserve_cents: number;
  spend_cents: number;
  spend_source: "logged" | "estimated" | "mixed" | "none";
  remaining_cents: number;
  cost_per_visitor_cents: number | null;
  cost_per_conversion_cents: number | null;
  conversion_rate: number | null;
  bot_share: number | null;
  return_on_spend: number | null;
}

export interface ReportPacing {
  status: "not_started" | "on_track" | "ahead" | "behind" | "finished";
  message: string;
  time_pct: number;
  spend_pct: number;
  expected_spend_cents: number;
  daily_budget_cents: number;
}

export interface GoalProgress {
  metric: string;
  label: string;
  current: number;
  target: number;
  pct: number | null;
  secondary?: { metric: string; label: string; current: number; target: number; pct: number };
}

export interface TimelinePoint {
  date: string;
  visitors: number;
  bots: number;
  conversions: number;
  spend_cents: number;
}

export interface SavedPixel {
  id: number;
  provider: string;
  provider_name: string;
  pixel_id: string;
  name: string | null;
  active: boolean;
  consent_mode: "skip_regulated" | "ask" | "always";
  attached_to?: number;
  created_at?: string;
}

export interface SpendEntry {
  id: number;
  channel_id: number;
  channel_name: string | null;
  amount_cents: number;
  spent_on: string;
  note: string | null;
  source: string;
}

export interface CampaignReport {
  generated_at: string;
  campaign: {
    id: number;
    name: string;
    state: string;
    guided: boolean;
    goal: GoalKey | null;
    goal_label: string | null;
    conversion_label: string | null;
    audience: AudienceKey | null;
    audience_label: string | null;
    audience_notes: string | null;
    brand_name: string | null;
    offer: string | null;
    destination_url: string | null;
    accent_color: string;
    currency: string;
    budget_cents: number;
    starts_on: string;
    ends_on: string;
    days: number;
    days_elapsed: number;
    days_left: number;
    launched_at: string | null;
    track_conversions: boolean;
    summary: string | null;
    created_at: string;
  };
  totals: ReportTotals;
  pacing: ReportPacing;
  goal_progress: GoalProgress;
  channels: ReportChannel[];
  timeline: TimelinePoint[];
  breakdowns: {
    countries: { name: string; visitors: number }[];
    devices: { name: string; visitors: number }[];
    referrers: { name: string; visitors: number }[];
  };
  insights: Insight[];
  plan: {
    generated_by: string | null;
    summary: string | null;
    kpis: PlanKpi[];
    timeline: PlanMilestone[];
    services: FleetService[];
    forecast: Partial<PlanForecast>;
    assumptions: string[];
    watch_outs: string[];
    audience_insight: string | null;
  };
  tracking: {
    click_param: string;
    script_url: string;
    snippet: string;
    event_example: string;
    postback_url: string;
    conversions_seen: boolean;
    /** Supports and memberships on the customer's own page are counted by thin.ly: nothing to install. */
    automatic?: boolean;
    pixels: SavedPixel[];
  };
  spends: SpendEntry[];
}

export interface Debrief {
  headline: string;
  what_happened: string[];
  do_next: string[];
  generated_at: string;
}

// ── Lists ───────────────────────────────────────────────────────────────────

export interface CampaignCard {
  visitors: number;
  conversions: number;
  spend_cents: number;
  spend_estimated: boolean;
  channels_total: number;
  channels_live: number;
}

export interface CampaignSummary {
  id: number;
  name: string;
  description: string | null;
  state: string;
  accent_color: string;
  default: boolean;
  links_count: number;
  total_clicks: number;
  created_at: string;
  updated_at: string;
  guided: boolean;
  goal?: GoalKey;
  goal_label?: string;
  audience?: AudienceKey;
  audience_label?: string;
  brand_name?: string;
  destination_url?: string;
  budget_cents?: number;
  currency?: string;
  starts_on?: string;
  ends_on?: string;
  kpi_target?: number;
  launched_at?: string;
  card?: CampaignCard;
}

export interface PixelsResponse {
  pixels: SavedPixel[];
  providers: PixelProvider[];
  consent_modes: { key: SavedPixel["consent_mode"]; label: string; detail: string }[];
  limit: number;
  used: number;
}

export interface ApiKeyRow {
  id: number;
  name: string;
  access: "full" | "read";
  hint: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface ApiKeysResponse {
  api_keys: ApiKeyRow[];
  limit: number;
  used: number;
  endpoints: { api: string; mcp: string };
}
