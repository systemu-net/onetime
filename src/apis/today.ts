// Home's morning brief: GET /api/v1/today.

import { ApiError } from "./copilot";
import { API_URL } from "./config";

export interface TodayNumber {
  key: string;
  label: string;
  value: string;
  change: { direction: "up" | "down" | "flat"; text: string } | null;
  hint: string;
  path: string;
}

export interface TodayTask {
  key: string;
  title: string;
  why: string;
  cta: string;
  /** Where the button goes; absent when the button copies `copy` instead. */
  url?: string;
  copy?: string;
  kind: "money" | "campaign" | "people" | "links" | "plan" | "setup";
}

export interface BestLink {
  lookup_code: string;
  title: string;
  short_url: string;
  destination: string;
  clicks_7d: number;
  clicks_prior_7d: number;
  clicks_yesterday: number;
}

/** The steps from an empty page to the first supporter (PageSetup on the server). */
export type SetupStepKey = "page" | "support" | "share" | "first_support";

export interface PageSetup {
  /** Payments are switched on for this server. Without them there are no payment steps. */
  payments: boolean;
  /** In order; each done from what the account holds. */
  steps: { key: SetupStepKey; done: boolean }[];
  done: number;
  total: number;
  next: SetupStepKey | null;
  page: {
    handle: string | null;
    /** The page's public address (https://thin.ly/@handle). */
    url: string | null;
    public: boolean;
    /** A photo of their own, not the pattern every account starts with. */
    photo: boolean;
    bio: boolean;
    /** Links a visitor sees: the page's links plus its social links. */
    links: number;
  };
  stripe: { connected: boolean; ready: boolean };
  support_on: boolean;
  share: {
    /** A short link to the page to make the QR code from; null when there's none yet. */
    link: string | null;
    /** That link has a QR code from the QR code tool. */
    qr: boolean;
    scans: number;
    /** People who opened a short link to the page. */
    opens: number;
    followers: number;
  };
  supporters: number;
  member_payments: number;
  earned_cents: number;
  currency: string;
}

export interface TodayBrief {
  generated_at: string;
  summary: string;
  setup: PageSetup;
  numbers: TodayNumber[];
  daily_clicks: { date: string; clicks: number }[];
  plan: TodayTask[];
  best_links: BestLink[];
  usage: { plan: string; plan_label: string; links_used: number; links_limit: number; near_limit: boolean };
}

export async function fetchToday(token: string): Promise<TodayBrief> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/today`, { headers: { Accept: "application/json", Authorization: token } });
  } catch {
    throw new ApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  if (!response.ok) throw new ApiError(`Couldn't load today's summary (${response.status}).`, response.status);
  return (await response.json()) as TodayBrief;
}
