// Memberships (CREATOR_PAGES.md, phase 3). Shapes match thin.ly's
// membership_tiers, creator_members, profile_memberships and my_memberships
// controllers.

export type TierInterval = "month" | "year";

/** A tier as a visitor sees it on a page. */
export type PublicTier = {
  id: number;
  name: string;
  price_cents: number;
  currency: string;
  interval: TierInterval;
  benefits: string[];
  monthly_cents: number;
};

/** The visitor's own membership of this creator, if any. */
export type ViewerMembership = {
  id: number;
  label: string;
  tier_id: number | null;
  status: "active" | "past_due";
  cancel_at_period_end: boolean;
  current_period_end: string | null;
};

/** What it takes to open a locked post. */
export type JoinOffer = {
  tier_id: number | null;
  benefits?: string[];
  name: string;
  price_cents: number;
  currency: string;
  interval: TierInterval;
};

/** A tier as its creator edits it. */
export type StudioTier = PublicTier & {
  welcome_note: string | null;
  active: boolean;
  position: number;
  members: number;
  /** Posts kept for this tier and above. */
  posts: number;
};

export type TierListing = {
  tiers: StudioTier[];
  currency: string;
  limit: number;
  plan: string;
  live: boolean;
  tier?: StudioTier;
};

export type MemberRow = {
  id: number;
  name: string;
  handle: string | null;
  email: string;
  label: string;
  kind: "tier" | "monthly";
  status: "active" | "past_due" | "canceled";
  amount_cents: number;
  currency: string;
  interval: TierInterval;
  started_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  ended_at: string | null;
  total_paid_cents: number;
  source: { kind: "post" | "link" | "direct"; label: string; code?: string };
};

export type MemberList = {
  members: MemberRow[];
  status: "current" | "ended";
  next_page: number | null;
  totals: { members: number; monthly_cents: number; paid_cents: number; currency: string };
};

/** A membership someone holds, on Your creators. */
export type HeldMembership = {
  id: number;
  label: string;
  status: "active" | "past_due" | "canceled";
  amount_cents: number;
  currency: string;
  interval: TierInterval;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  started_at: string | null;
  notify_posts: boolean;
  creator: { handle: string; display_name: string; avatar_url: string | null };
};
