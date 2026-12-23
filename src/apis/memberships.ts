// Memberships (CREATOR_PAGES.md, phase 3): joining from a page, a creator's
// tiers and members, and the memberships someone holds.
import type { HeldMembership, MemberList, StudioTier, TierInterval, TierListing } from "@/types/memberships";
import { API_URL } from "./config";

export class MembershipApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: token } : {}),
        ...headers,
      },
    });
  } catch {
    throw new MembershipApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  const data = response.status === 204 ? ({} as T) : await response.json().catch(() => ({}) as T);
  if (!response.ok) {
    const body = data as { error?: string; errors?: string[] };
    throw new MembershipApiError(body.error || body.errors?.join(" ") || "Something went wrong. Try again.", response.status);
  }
  return data;
}

const json = (body: unknown) => JSON.stringify(body);
const profilePath = (handle: string) => `/api/v1/profiles/${encodeURIComponent(handle)}`;

// ── Joining ─────────────────────────────────────────────────────────────────

export type JoinRequest =
  | { tier_id: number; monthly_amount_cents?: never }
  | { monthly_amount_cents: number; tier_id?: never };

/** Returns Stripe Checkout's address; the browser goes there to pay. */
export const startMembership = (
  token: string,
  handle: string,
  request: JoinRequest & { cid?: string | null; utm?: unknown; referrer?: string; post_code?: string; unlock_post?: boolean },
) => call<{ url: string }>(`${profilePath(handle)}/memberships`, { token, method: "POST", body: json(request) });

export const confirmMembership = (token: string, handle: string, sessionId: string, signal: AbortSignal) =>
  call<{ status: "active" | "pending" | "failed"; label: string; welcome_note: string | null }>(
    `${profilePath(handle)}/memberships/confirm?session_id=${encodeURIComponent(sessionId)}`,
    { token, signal },
  );

// ── The creator's tiers and members ────────────────────────────────────────

export const listTiers = (token: string) => call<TierListing>("/api/v1/membership_tiers", { token });

export const saveTier = (
  token: string,
  id: number | null,
  body: Partial<{ name: string; price_cents: number; interval: TierInterval; benefits: string[]; welcome_note: string; active: boolean }>,
) =>
  call<TierListing & { tier: StudioTier }>(id ? `/api/v1/membership_tiers/${id}` : "/api/v1/membership_tiers", {
    token,
    method: id ? "PATCH" : "POST",
    body: json(body),
  });

export const deleteTier = (token: string, id: number) => call<TierListing>(`/api/v1/membership_tiers/${id}`, { token, method: "DELETE" });

export const listMembers = (token: string, status: "current" | "ended", page = 1) =>
  call<MemberList>(`/api/v1/members?status=${status}&page=${page}`, { token });

// ── Memberships someone holds ───────────────────────────────────────────────

export const listMyMemberships = (token: string) =>
  call<{ memberships: HeldMembership[] }>("/api/v1/my/memberships", { token }).then((r) => r.memberships);

export const setPostEmails = (token: string, id: number, on: boolean) =>
  call<{ membership: HeldMembership }>(`/api/v1/my/memberships/${id}`, { token, method: "PATCH", body: json({ notify_posts: on }) }).then(
    (r) => r.membership,
  );

export const openMembershipPortal = (token: string, id: number) =>
  call<{ url: string }>(`/api/v1/my/memberships/${id}/portal`, { token, method: "POST" }).then((r) => r.url);
