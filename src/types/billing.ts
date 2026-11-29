// GET /api/v1/billing — the signed-in customer's own plan and payment state.

export interface PastDue {
  since: string | null;
  amount_cents: number | null;
  currency: string;
  invoice_url: string | null;
  next_attempt_at: string | null;
  attempts: number | null;
}

export interface BillingStatus {
  plan: string;
  plan_label: string;
  interval: "month" | "year" | null;
  status: "free" | "active" | "past_due" | "canceling" | "trialing" | string;
  price_cents: number;
  renews_on: string | null;
  ends_on: string | null;
  paused_until: string | null;
  past_due: PastDue | null;
  perks: string[];
  annual_offer: { plan: string; year_cents: number; month_cents: number; savings_cents: number } | null;
  can_manage: boolean;
}

// GET /api/v1/subscription/cancel_options — what the cancel flow shows.
export type OfferType = "pause" | "discount" | "downgrade";

export interface CancelOptions {
  plan: string;
  plan_label: string;
  interval: "month" | "year";
  price_cents: number;
  ends_on: string | null;
  loss: {
    links: number;
    clicks_last_30_days: number;
    qr_codes: number;
    supporters: number;
    earned_last_30_days_cents: number;
    campaigns_running: number;
  };
  perks: string[];
  reasons: { key: string; label: string }[];
  offers: {
    pause?: { months: number[] };
    discount?: { percent: number; months: number; saves_cents: number };
    downgrade?: { plan: string; plan_label: string; interval: string; price_cents: number; saves_cents: number };
  };
  offers_by_reason: Record<string, OfferType[]>;
}

export interface ChangeResult {
  message: string;
  billing: BillingStatus;
}
