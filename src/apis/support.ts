// API client for thin.ly Support: the creator's side (settings, Stripe
// connection, supporters) and the supporter's side (checkout on a public page).

import type {
  PublicSupport,
  SupportAccount,
  SupportConfirmation,
  SupportDashboard,
  SupportPageSettings,
  Supporter,
  WallPage,
  WallSort,
} from "@/types/support";
import { ApiError } from "./copilot";
import { API_URL } from "./config";

async function call<T>(method: string, path: string, token?: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: token } : {}),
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
    const payload = (data ?? {}) as { error?: string; errors?: string[] };
    throw new ApiError(payload.error ?? payload.errors?.join(". ") ?? `Something went wrong (${response.status}).`, response.status);
  }
  return data as T;
}

// ── Creator ─────────────────────────────────────────────────────────────────

export function fetchSupport(token: string): Promise<SupportDashboard> {
  return call("GET", "/api/v1/support", token);
}

export function updateSupportPage(token: string, page: Partial<SupportPageSettings>): Promise<SupportDashboard> {
  return call("PATCH", "/api/v1/support", token, { page });
}

/** Returns Stripe's onboarding URL; the browser is sent there. */
export function startStripeConnect(token: string): Promise<{ url: string }> {
  return call("POST", "/api/v1/support/connect", token);
}

export function refreshStripeConnect(token: string): Promise<SupportAccount> {
  return call("POST", "/api/v1/support/connect/refresh", token);
}

export function fetchSupporters(
  token: string,
  page = 1,
): Promise<{ supporters: Supporter[]; pagination: { count: number; page: number; pages: number; next: number | null; prev: number | null } }> {
  return call("GET", `/api/v1/support/supporters?page=${page}`, token);
}

export function updateSupporter(token: string, id: number, changes: { reply?: string; hidden?: boolean }): Promise<Supporter> {
  return call("PATCH", `/api/v1/support/supporters/${id}`, token, changes);
}

// ── Supporter (public, no account) ──────────────────────────────────────────

export interface CheckoutRequest {
  quantity?: number;
  amount_cents?: number;
  name?: string;
  message?: string;
  private?: boolean;
  cid?: string | null;
  utm?: { source?: string; medium?: string; campaign?: string };
  referrer?: string;
  /** "Support this post": the post the supporter is paying from. */
  post_code?: string;
}

/** Returns Stripe Checkout's URL; the browser is sent there to pay. */
export function startSupportCheckout(handle: string, request: CheckoutRequest, token?: string): Promise<{ url: string }> {
  return call("POST", `/api/v1/profiles/${encodeURIComponent(handle)}/support`, token, request);
}

export function confirmSupport(handle: string, sessionId: string, signal: AbortSignal): Promise<SupportConfirmation> {
  const path = `/api/v1/profiles/${encodeURIComponent(handle)}/support/confirm?session_id=${encodeURIComponent(sessionId)}`;
  return call("GET", path, undefined, undefined, signal);
}

/** A page of a creator's supporters wall, in the visitor's chosen order. */
export function fetchSupporterWall(handle: string, sort: WallSort, page: number): Promise<WallPage> {
  const query = new URLSearchParams({ sort, page: String(page) });
  return call("GET", `/api/v1/profiles/${encodeURIComponent(handle)}/support/supporters?${query}`);
}

export type { PublicSupport };
