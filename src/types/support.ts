// thin.ly Support — creators taking one-time support on their @handle page.
// Shapes mirror the Rails API (SupportPayments::Dashboard / PublicBlock).

export interface SupportAccount {
  connected: boolean;
  charges_enabled?: boolean;
  payouts_enabled?: boolean;
  details_submitted?: boolean;
  country?: string | null;
  ready?: boolean;
}

export interface SupportFee {
  tier: string;
  bps: number;
  percent: number;
  next: { tier: string; bps: number; percent: number } | null;
}

export interface SupportPageSettings {
  enabled: boolean;
  unit_name: string;
  unit_emoji: string;
  unit_price_cents: number;
  currency: string;
  suggested_quantities: number[];
  allow_custom_amount: boolean;
  headline: string | null;
  support_message?: string | null;
  thank_you_message: string | null;
  goal_title: string | null;
  goal_amount_cents: number | null;
  show_supporters: boolean;
  public_url: string;
}

export interface SupportSource {
  kind: "channel" | "link" | "utm" | "referrer" | "direct";
  label: string;
  /** One-time support, plus what members who came this way have paid and kept. */
  amount_cents: number;
  /** Everyone who paid through here; a member counts once. */
  supporters: number;
  /** How many of `supporters` are members (older servers leave it out). */
  members?: number;
  link_id: number | null;
  campaign_id: number | null;
}

/** Members' money, reported beside one-time support, never inside it. */
export interface MemberEarnings {
  /** Members who have paid and kept something, including ones who have left. */
  count: number;
  paid_cents: number;
  last_30_days_cents: number;
  previous_30_days_cents: number;
}

export interface SupportDashboard {
  platform_enabled: boolean;
  live: boolean;
  account: SupportAccount;
  fee: SupportFee;
  page: SupportPageSettings;
  /** The top-level figures are one-time support only; members are in `members`. */
  earnings: {
    total_cents: number;
    last_30_days_cents: number;
    previous_30_days_cents: number;
    supporters_count: number;
    goal_raised_cents: number;
    /** Older servers leave it out. */
    members?: MemberEarnings;
  };
  /** One-time supporters and members together, by where they came from. */
  sources: SupportSource[];
}

export interface Supporter {
  id: number;
  name: string | null;
  email: string | null;
  amount_cents: number;
  currency: string;
  quantity: number;
  message: string | null;
  private: boolean;
  hidden: boolean;
  status: "paid" | "refunded";
  paid_at: string | null;
  source: { kind: SupportSource["kind"]; label: string };
  reply: string | null;
  replied_at: string | null;
  /** They were signed in when they paid, so they can be blocked. */
  has_account?: boolean;
  /** Set when you blocked them. */
  block_id?: number | null;
}

/** What a visitor sees on a creator's page. Null when support is not live. */
export interface PublicSupport {
  unit_name: string;
  unit_emoji: string;
  unit_price_cents: number;
  currency: string;
  suggested_quantities: number[];
  allow_custom_amount: boolean;
  min_amount_cents: number;
  max_amount_cents: number;
  headline: string | null;
  support_message?: string | null;
  goal: { title: string | null; amount_cents: number; raised_cents: number; pct: number } | null;
  supporters_count: number;
  /** The first page of the supporters wall, newest first. Empty when the creator hides it. */
  recent: WallEntry[];
  /** How many entries the whole wall has (older servers leave it out). */
  recent_total?: number;
}

/** What a support card needs: the page's Support without its wall. A post
 * opened away from the creator's page (a #tag's) brings only this. */
export type SupportCardInfo = Omit<PublicSupport, "recent" | "recent_total">;

/** One supporter on a creator's public wall. "Someone" for a private supporter. */
export interface WallEntry {
  /** Stable, opaque id for the entry (older servers leave it out). */
  key?: string;
  name: string;
  quantity: number;
  message: string | null;
  paid_at: string;
  reply: string | null;
  replied_at?: string | null;
}

export type WallSort = "newest" | "top";

export interface WallPage {
  supporters: WallEntry[];
  sort: WallSort;
  page: number;
  total: number;
  next_page: number | null;
}

export interface SupportConfirmation {
  status: "paid" | "pending" | "failed";
  thank_you_message: string;
  support: { name: string | null; quantity: number; amount_cents: number; currency: string };
}
