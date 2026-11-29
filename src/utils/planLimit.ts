// One way to tell the customer they hit a plan limit, from anywhere: the API
// helpers announce it, and the upgrade window (UpgradePrompt, mounted once in
// the main layout) shows what was used up and the plan that covers it.

export interface PlanSuggestion {
  plan: string;
  label: string;
  allowance: string;
  month_cents: number;
  year_cents: number;
  year_savings_cents: number;
}

export interface PlanLimit {
  error: string;
  upgrade?: boolean;
  limit?: { resource: string; used: number; allowed: number; frees_up_on: string | null };
  suggestion?: PlanSuggestion | null;
}

export const PLAN_LIMIT_EVENT = "thinly:plan-limit";

export function announcePlanLimit(detail: PlanLimit): void {
  window.dispatchEvent(new CustomEvent<PlanLimit>(PLAN_LIMIT_EVENT, { detail }));
}

/** For a 429 from the API: read the body, announce it, and return the sentence to show. */
export async function planLimitFrom(response: Response): Promise<string> {
  let body: Partial<PlanLimit> = {};
  try {
    body = await response.json();
  } catch {
    /* no body */
  }
  const error = body.error ?? "You've reached what your plan includes. A bigger plan raises the limit.";
  announcePlanLimit({ ...body, error });
  return error;
}
