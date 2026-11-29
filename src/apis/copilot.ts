// API client for guided campaigns, the spend ledger, pixels and API keys.
// One small `request` helper, so every call handles auth, errors and the
// "you've hit your plan" signal the same way.

import type {
  AiStatus,
  ApiKeyRow,
  ApiKeysResponse,
  Brief,
  CampaignReport,
  CampaignSummary,
  Catalog,
  ChannelStatus,
  Creative,
  Debrief,
  PixelsResponse,
  Plan,
  SavedPixel,
  SiteInsight,
} from "@/types/copilot";
import { parseMoney } from "@/utils/money";
import { API_URL } from "./config";

/** An API failure. `upgrade` is true when the fix is a bigger plan. */
export class ApiError extends Error {
  status: number;
  upgrade: boolean;

  constructor(message: string, status: number, upgrade = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.upgrade = upgrade;
  }
}

async function request<T>(
  method: string,
  path: string,
  options: { token?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.token) headers.Authorization = options.token;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }

  if (response.status === 204) return null as T;

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    /* empty or non-JSON body */
  }

  if (!response.ok) {
    const payload = (data ?? {}) as { error?: string; errors?: string[]; upgrade?: boolean };
    const message =
      payload.error ??
      payload.errors?.join(". ") ??
      (response.status === 401 ? "Please sign in again." : `Something went wrong (${response.status}).`);
    throw new ApiError(message, response.status, payload.upgrade === true);
  }

  return data as T;
}

// ── Catalog and planning ────────────────────────────────────────────────────

let catalogCache: Promise<Catalog> | null = null;

/** Goals, audiences, channels and the service fleet. Public; fetched once. */
export function fetchCatalog(): Promise<Catalog> {
  if (!catalogCache) {
    catalogCache = request<Catalog>("GET", "/api/v1/campaign_catalog").catch((error) => {
      catalogCache = null;
      throw error;
    });
  }
  return catalogCache;
}

/** What the API expects for a brief: budget in cents, blanks dropped. */
export function briefPayload(brief: Brief) {
  return {
    goal: brief.goal || undefined,
    budget_cents: parseMoney(brief.budget),
    currency: brief.currency || "USD",
    destination_url: brief.destination_url.trim(),
    brand_name: brief.brand_name.trim() || undefined,
    offer: brief.offer.trim() || undefined,
    audience: brief.audience || undefined,
    audience_notes: brief.audience_notes.trim() || undefined,
    days: brief.days,
    starts_on: brief.starts_on || undefined,
    site: brief.site,
  };
}

export interface PlanResponse {
  plan: Plan;
  site: SiteInsight | null;
  ai?: AiStatus;
}

/** Plan for a visitor with no account. Rules only — instant, nothing saved. */
export function previewPlan(
  brief: Brief,
  options: { inspect?: boolean; signal?: AbortSignal } = {},
): Promise<PlanResponse> {
  return request<PlanResponse>("POST", "/api/v1/campaign_plans/preview", {
    body: { brief: briefPayload(brief), inspect: options.inspect ?? false },
    signal: options.signal,
  });
}

/** Plan for a signed-in customer. Pass an edited plan to re-check a custom split. */
export function planCampaign(
  token: string,
  brief: Brief,
  options: { inspect?: boolean; plan?: Plan | { channels: { key: string; budget_cents: number }[] } } = {},
): Promise<PlanResponse> {
  return request<PlanResponse>("POST", "/api/v1/campaigns/plan", {
    token,
    body: { brief: briefPayload(brief), inspect: options.inspect ?? false, plan: options.plan },
  });
}

/** Ask the AI copilot to write the copy, targeting and rationale for a plan. */
export function writeCopy(token: string, brief: Brief, plan: Plan): Promise<{ plan: Plan; ai: AiStatus }> {
  return request("POST", "/api/v1/campaigns/copy", { token, body: { brief: briefPayload(brief), plan } });
}

/** Create the campaign, its channels and a tracked link per channel. */
export function launchCampaign(
  token: string,
  brief: Brief,
  plan: Plan,
): Promise<{ campaign: CampaignSummary; report: CampaignReport }> {
  return request("POST", "/api/v1/campaigns/launch", { token, body: { brief: briefPayload(brief), plan } });
}

// ── Campaigns ───────────────────────────────────────────────────────────────

export async function listCampaigns(token: string): Promise<CampaignSummary[]> {
  const data = await request<{ campaigns: CampaignSummary[] }>("GET", "/api/v1/campaigns", { token });
  return data.campaigns ?? [];
}

export function fetchReport(token: string, campaignId: number, signal?: AbortSignal): Promise<CampaignReport> {
  return request<CampaignReport>("GET", `/api/v1/campaigns/${campaignId}/report`, { token, signal });
}

export function updateCampaign(
  token: string,
  campaignId: number,
  attributes: Partial<{
    name: string;
    state: string;
    budget_cents: number;
    ends_on: string;
    track_conversions: boolean;
  }>,
): Promise<CampaignSummary> {
  return request("PATCH", `/api/v1/campaigns/${campaignId}`, { token, body: { campaign: attributes } });
}

export function pauseCampaign(token: string, campaignId: number): Promise<{ state: string }> {
  return request("POST", `/api/v1/campaigns/${campaignId}/pause`, { token, body: { reason: "Paused from the command centre" } });
}

export function resumeCampaign(token: string, campaignId: number): Promise<{ state: string }> {
  return request("POST", `/api/v1/campaigns/${campaignId}/resume`, { token, body: { reason: "Resumed from the command centre" } });
}

export function deleteCampaign(token: string, campaignId: number): Promise<null> {
  return request("DELETE", `/api/v1/campaigns/${campaignId}`, { token });
}

export function requestDebrief(token: string, campaignId: number): Promise<{ debrief: Debrief; ai: AiStatus }> {
  return request("POST", `/api/v1/campaigns/${campaignId}/debrief`, { token });
}

export function setCampaignPixels(token: string, campaignId: number, pixelIds: number[]): Promise<{ pixel_ids: number[] }> {
  return request("PUT", `/api/v1/campaigns/${campaignId}/pixels`, { token, body: { pixel_ids: pixelIds } });
}

// ── Channels and spend ──────────────────────────────────────────────────────

type WithReport = { report: CampaignReport };

export function updateChannel(
  token: string,
  campaignId: number,
  channelId: number,
  changes: Partial<{
    status: ChannelStatus;
    budget_cents: number;
    checklist_done: string[];
    creative: Pick<Creative, "headlines" | "bodies" | "cta">;
    targeting: string[];
  }>,
): Promise<WithReport> {
  return request("PATCH", `/api/v1/campaigns/${campaignId}/channels/${channelId}`, { token, body: changes });
}

export function addChannel(
  token: string,
  campaignId: number,
  channel: { key?: string; name?: string; budget_cents?: number },
): Promise<WithReport> {
  return request("POST", `/api/v1/campaigns/${campaignId}/channels`, { token, body: channel });
}

export function removeChannel(token: string, campaignId: number, channelId: number): Promise<WithReport> {
  return request("DELETE", `/api/v1/campaigns/${campaignId}/channels/${channelId}`, { token });
}

export function addChannelLink(
  token: string,
  campaignId: number,
  channelId: number,
  variant: string,
): Promise<WithReport> {
  return request("POST", `/api/v1/campaigns/${campaignId}/channels/${channelId}/links`, { token, body: { variant } });
}

export function logSpend(
  token: string,
  campaignId: number,
  entry: { channel_id: number; amount_cents: number; spent_on?: string; note?: string; mode?: "add" | "total" },
): Promise<WithReport> {
  return request("POST", `/api/v1/campaigns/${campaignId}/spends`, { token, body: entry });
}

export function deleteSpend(token: string, campaignId: number, spendId: number): Promise<WithReport> {
  return request("DELETE", `/api/v1/campaigns/${campaignId}/spends/${spendId}`, { token });
}

// ── Pixels ──────────────────────────────────────────────────────────────────

export function fetchPixels(token: string): Promise<PixelsResponse> {
  return request<PixelsResponse>("GET", "/api/v1/pixels", { token });
}

export async function createPixel(
  token: string,
  pixel: { provider: string; pixel_id: string; name?: string; consent_mode?: SavedPixel["consent_mode"] },
): Promise<SavedPixel> {
  const data = await request<{ pixel: SavedPixel }>("POST", "/api/v1/pixels", { token, body: pixel });
  return data.pixel;
}

export async function updatePixel(
  token: string,
  id: number,
  changes: Partial<Pick<SavedPixel, "name" | "active" | "consent_mode">>,
): Promise<SavedPixel> {
  const data = await request<{ pixel: SavedPixel }>("PATCH", `/api/v1/pixels/${id}`, { token, body: changes });
  return data.pixel;
}

export function deletePixel(token: string, id: number): Promise<null> {
  return request("DELETE", `/api/v1/pixels/${id}`, { token });
}

// ── API keys ────────────────────────────────────────────────────────────────

export function fetchApiKeys(token: string): Promise<ApiKeysResponse> {
  return request<ApiKeysResponse>("GET", "/api/v1/api_keys", { token });
}

/** `token` in the response is the secret — shown once, never retrievable again. */
export function createApiKey(
  token: string,
  key: { name: string; access: "full" | "read" },
): Promise<{ api_key: ApiKeyRow; token: string }> {
  return request("POST", "/api/v1/api_keys", { token, body: key });
}

export function revokeApiKey(token: string, id: number): Promise<null> {
  return request("DELETE", `/api/v1/api_keys/${id}`, { token });
}
