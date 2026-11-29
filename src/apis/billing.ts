// The customer's own billing: plan status, and the Stripe billing portal.

import type { BillingStatus, CancelOptions, ChangeResult, OfferType } from "@/types/billing";
import { ApiError } from "./copilot";
import { API_URL } from "./config";

async function call<T>(method: string, path: string, token: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: token,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* empty body */
  }
  if (!response.ok) {
    const payload = data as { error?: string | { message?: string } } | null;
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : payload?.error?.message ?? `Something went wrong (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

export function fetchBillingStatus(token: string): Promise<BillingStatus> {
  return call<BillingStatus>("GET", "/api/v1/billing", token);
}

export interface EmailPreferences {
  weekly_results: boolean;
  last_weekly_results_at: string | null;
  /** The email the moment someone supports you (CREATOR_PAGES.md, phase 1). */
  new_supporter: boolean;
  /** Phase 4: new comments on your posts and replies to you, at most hourly. */
  comments: boolean;
}

export function setCommentEmailsPreference(token: string, on: boolean): Promise<EmailPreferences> {
  return call<EmailPreferences>("PATCH", "/api/v1/email_preferences", token, { comments: on });
}

export function fetchEmailPreferences(token: string): Promise<EmailPreferences> {
  return call<EmailPreferences>("GET", "/api/v1/email_preferences", token);
}

export function setNewSupporterEmails(token: string, on: boolean): Promise<EmailPreferences> {
  return call<EmailPreferences>("PATCH", "/api/v1/email_preferences", token, { new_supporter: on });
}

export function setWeeklyResults(token: string, on: boolean): Promise<EmailPreferences> {
  return call<EmailPreferences>("PATCH", "/api/v1/email_preferences", token, { weekly_results: on });
}

export interface ReferralSummary {
  link: string | null;
  credit_cents: number;
  friends_signed_up: number;
  friends_paying: number;
  earned_cents: number;
  rewards_left_this_year: number;
}

export function fetchReferrals(token: string): Promise<ReferralSummary> {
  return call<ReferralSummary>("GET", "/api/v1/referrals", token);
}

export function fetchCancelOptions(token: string): Promise<CancelOptions> {
  return call<CancelOptions>("GET", "/api/v1/subscription/cancel_options", token);
}

export function acceptOffer(
  token: string,
  offer: OfferType,
  details: { reason?: string; comment?: string; months?: number },
): Promise<ChangeResult> {
  return call<ChangeResult>("POST", "/api/v1/subscription/save", token, { offer, ...details });
}

export function scheduleCancel(token: string, reason: string, comment?: string): Promise<ChangeResult> {
  return call<ChangeResult>("POST", "/api/v1/subscription/cancel", token, { reason, comment });
}

export function keepPlan(token: string): Promise<ChangeResult> {
  return call<ChangeResult>("POST", "/api/v1/subscription/keep", token, {});
}

export function switchToYearly(token: string): Promise<ChangeResult> {
  return call<ChangeResult>("POST", "/api/v1/subscription/annual", token, {});
}

export function resumePlan(token: string): Promise<ChangeResult> {
  return call<ChangeResult>("POST", "/api/v1/subscription/resume", token, {});
}

/** A Stripe billing portal session; "payment_method_update" opens straight on the card form. */
export async function openBillingPortal(token: string, flow?: "payment_method_update"): Promise<string> {
  const { url } = await call<{ url: string }>("POST", "/api/v1/billings", token, flow ? { flow } : {});
  return url;
}
