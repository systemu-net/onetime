// The sales cockpit payload (GET /api/v1/sales/cockpit). Money is in cents.

export interface MoneyLine {
  mrr_cents: number;
  customers: number;
}

export interface Contacted {
  by: string;
  at: string;
  kind: "save" | "lead";
  note?: string | null;
}

export interface Reason {
  code: string;
  text: string;
}

export interface SaveRow {
  user_id: number;
  email: string;
  name: string;
  handle?: string | null;
  plan: string;
  interval?: string | null;
  status: string;
  mrr_cents: number;
  cancels_on?: string | null;
  risk: "high" | "medium" | "low";
  risk_points: number;
  reasons: Reason[];
  action: string;
  message: string;
  last_active_at?: string | null;
  idle_days: number;
  clicks_14d: number;
  clicks_prior_14d: number;
  links: number;
  contacted?: Contacted | null;
}

export interface LeadRow {
  user_id: number;
  email: string;
  name: string;
  handle?: string | null;
  score: number;
  signed_up_at: string;
  last_active_at?: string | null;
  owner?: string | null;
  signals: Reason[];
  pitch: { plan: string; interval: string; why: string; offer: string };
  message: string;
  contacted?: Contacted | null;
}

export interface RepRow {
  handle: string;
  name: string;
  role: string;
  referral_link: string;
  signups: number;
  signups_last_30_days: number;
  paying_customers: number;
  mrr_cents: number;
}

/** Personal pages that took a support or a membership payment in the window. */
export interface EarningPages {
  days: number;
  /** Support payments are switched on for this server (SUPPORT_PAYMENTS_ENABLED). */
  switched_on: boolean;
  goal: number;
  /** Where the default goal comes from; null when the goal was set by hand. */
  goal_basis: string | null;
  pages: number;
  pages_prior: number;
  progress: number;
  paid_cents: number;
  fee_cents: number;
  supports: number;
  member_payments: number;
  members_now: number;
  on_paid_plan: number;
  /** The planning assumptions behind the 1% math, next to the actual figures. */
  assumed: { average_paid_cents: number; fee_share: number; paid_plan_share: number };
  currencies: string[];
  funnel: { pages: number; taking_payments: number; ever_paid: number; earning: number };
}

export interface LandingCustomer {
  user_id: number;
  email: string;
  name: string;
  handle?: string | null;
  plan: string;
  interval?: string | null;
  mrr_cents: number;
  pages: number;
  live: number;
  views: number;
  last_edited_at?: string | null;
  /** Their personal page took money in the window too. */
  earning_page: boolean;
}

/** Who uses landing pages now. "In use": edited one, or a live one got views. */
export interface LandingPages {
  days: number;
  accounts: number;
  pages: number;
  live: number;
  made: number;
  views: number;
  in_use: number;
  paying: MoneyLine;
  paying_in_use: MoneyLine;
  customers: LandingCustomer[];
}

export interface Cockpit {
  generated_at: string;
  me: { handle?: string | null; role: string };
  goal: {
    target_arr_cents: number;
    target_date: string;
    arr_cents: number;
    progress: number;
    months_left: number;
    needed_net_new_mrr_cents_per_month: number;
    net_new_mrr_cents_last_30_days: number;
    on_pace: boolean;
    customers_to_go: number | null;
  };
  revenue: {
    mrr_cents: number;
    arr_cents: number;
    paying_customers: number;
    arpu_cents: number;
    at_risk_mrr_cents: number;
    annual_share: number;
    by_plan: { plan: string; mrr_cents: number }[];
    support_fees_last_30_days_cents: number;
  };
  movements: {
    days: number;
    new: MoneyLine;
    expansion: MoneyLine;
    reactivation: MoneyLine;
    resumed: MoneyLine;
    paused: MoneyLine;
    contraction: MoneyLine;
    churn_chose_to_leave: MoneyLine;
    churn_failed_payment: MoneyLine;
    net_mrr_cents: number;
    customer_churn_rate: number | null;
    revenue_churn_rate: number | null;
  };
  saved: { name: string; customers: number; mrr_cents: number }[];
  payment_recovery: { days: number; failed: number; recovered: number; still_trying: number; rate: number | null };
  weekly_results: {
    window_days: number;
    sent_last_7_days: number;
    treated: { customers: number; churned: number; rate: number | null };
    holdout: { customers: number; churned: number; rate: number | null };
    p_value: number | null;
    verdict: string;
  };
  cancel_flow: {
    days: number;
    decided: number;
    stayed: number;
    canceled: number;
    undone: number;
    rate: number | null;
    kept_mrr_cents: number;
    offers: Record<string, number>;
    reasons: { reason: string; label: string; count: number }[];
  };
  funnel: { days: number; signups: number; made_a_link: number; got_a_click: number; started_paying: number };
  earning_pages: EarningPages;
  landing_pages: LandingPages;
  save_list: SaveRow[];
  leads: LeadRow[];
  reps: RepRow[];
  referrals: { days: number; signups: number; paying_now: number; mrr_cents: number; credits_given_cents: number };
  notes: string[];
}
