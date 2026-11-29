import type {
  AuditLogEntry,
  CreateGovernedLinkPayload,
  CreateRoutingRulePayload,
  GovernanceLink,
  LinkAttention,
  LinkCampaignInfo,
  LinkResults,
  LinksSummary,
  LinkState,
  RoutingRule,
  RuleType,
  WeekChange,
} from "../types/governance";
import type { LinkStats, PaginationMeta } from "../types/pagination";
import { API_URL, SHORT_URL } from "./config";

export interface GovernanceLinksPage {
  links: GovernanceLink[];
  pagination: PaginationMeta;
  stats: LinkStats;
  summary: LinksSummary | null;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function generateRuleDesc(rule: Record<string, unknown>): string {
  const rt = rule.rule_type as string;
  const c = (rule.conditions as Record<string, unknown>) ?? {};
  if (rt === "geo") {
    const countries = (c.countries as string[]) ?? [];
    return countries.length
      ? `Geo: visitors from ${countries.join(", ")}`
      : "Geo: (no countries set)";
  }
  if (rt === "device") {
    const types = (c.device_types as string[]) ?? [];
    return types.length ? `Device: ${types.join(", ")} users` : "Device: (none)";
  }
  if (rt === "time_window")
    return `Time window: ${c.start_time ?? "—"} – ${c.end_time ?? "—"}${c.timezone ? ` (${c.timezone})` : ""}`;
  if (rt === "referrer")
    return `Referrer matches: ${c.referrer_pattern ?? "—"}`;
  if (rt === "percentage")
    return `A/B split — ${(rule.weight as number) ?? c.weight ?? 50}% of traffic`;
  return rt;
}

function mapRule(raw: Record<string, unknown>): RoutingRule {
  const c = (raw.conditions as Record<string, unknown>) ?? {};
  return {
    id: raw.id as number,
    type: (raw.rule_type as RuleType) ?? "geo",
    conditions: c,
    dest: (raw.destination_url as string) ?? "",
    desc: generateRuleDesc(raw),
    weight: (raw.weight as number | undefined) ?? (c.weight as number | undefined),
    priority: (raw.priority as number) ?? 0,
  };
}

function mapAuditLog(raw: Record<string, unknown>): AuditLogEntry {
  const action = raw.action as string;
  const meta = ACTION_META[action] ?? {
    label: action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    color: "#9090aa",
  };

  const createdAt = new Date(raw.created_at as string);
  const diffMs = Date.now() - createdAt.getTime();
  const mins = Math.floor(diffMs / 60_000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  const timeStr =
    days > 0
      ? `${days}d ago`
      : hrs > 0
        ? `${hrs}h ago`
        : mins > 0
          ? `${mins}m ago`
          : "just now";

  const before = (raw.before_state as Record<string, unknown> | null) ?? null;
  const after = (raw.after_state as Record<string, unknown> | null) ?? null;

  let detail = "";
  if (before && after) {
    const prevCampaign = before.campaign_name as string | undefined;
    const nextCampaign = after.campaign_name as string | undefined;
    const prevState = before.state as string | undefined;
    const nextState = after.state as string | undefined;
    if (action === "campaign_assigned" || action === "campaign_changed") {
      detail = `${prevCampaign ?? "Unassigned"} → ${nextCampaign ?? "Unassigned"}`;
    } else if (prevState || nextState) {
      detail = `${prevState ?? "—"} → ${nextState ?? "—"}`;
    } else {
      const prevDest = before.destination_url as string | undefined;
      const nextDest = after.destination_url as string | undefined;
      if (prevDest || nextDest) {
        detail = `${prevDest ?? "—"} → ${nextDest ?? "—"}`;
      }
    }
  }

  if (!detail) {
    detail = (raw.reason as string) ?? "";
  }

  return {
    id: raw.id as number,
    action: meta.label,
    detail,
    time: timeStr,
    color: meta.color,
  };
}

const ACTION_META: Record<string, { label: string; color: string }> = {
  state_change: { label: "State changed", color: "#7c3aed" },
  destination_update: { label: "Destination updated", color: "#3b82f6" },
  rule_added: { label: "Routing rule added", color: "#10b981" },
  rule_updated: { label: "Routing rule updated", color: "#22c55e" },
  rule_removed: { label: "Routing rule removed", color: "#f59e0b" },
  campaign_assigned: { label: "Campaign changed", color: "#3b82f6" },
  campaign_changed: { label: "Campaign changed", color: "#3b82f6" },
  password_toggled: { label: "Password toggled", color: "#ef4444" },
  cap_reached: { label: "Click cap reached", color: "#ef4444" },
  link_created: { label: "Link created", color: "#10b981" },
};

function mapResults(raw: unknown): LinkResults | null {
  const r = raw as { count?: number; value_cents?: number; currency?: string } | null | undefined;
  if (!r) return null;
  return { count: r.count ?? 0, valueCents: r.value_cents ?? 0, currency: r.currency ?? "USD" };
}

function mapLink(raw: Record<string, unknown>): GovernanceLink {
  const campaign = raw.campaign as LinkCampaignInfo | null | undefined;
  const daily = raw.daily_people as number[] | undefined;
  return {
    id: raw.lookup_code as string,
    lookup_code: raw.lookup_code as string,
    name: (raw.title as string) || (raw.lookup_code as string),
    title: (raw.title as string | null) || null,
    dest: (raw.original_url as string) ?? "",
    // The customer's own domain when it is live (go.yourbrand.com/abc), thin.ly otherwise.
    short: (raw.short_url as string) || `${SHORT_URL}/${raw.lookup_code}`,
    domain: (raw.domain as string | null) ?? null,
    customDomainId: (raw.custom_domain_id as number | null) ?? null,
    state: (raw.state as LinkState) ?? "draft",
    clicks: (raw.clicks_count as number) ?? 0,
    cap: (raw.click_cap as number | null) ?? null,
    governance: (raw.governance_enabled as boolean) ?? false,
    activatesAt: (raw.activates_at as string | null) ?? null,
    expiresAt: (raw.expires_at as string | null) ?? null,
    pausedRedirectUrl: (raw.paused_redirect_url as string | null) ?? null,
    expiredRedirectUrl: (raw.expired_redirect_url as string | null) ?? null,
    campaign: campaign?.name ?? null,
    linkCampaignId: (raw.link_campaign_id as number | null) ?? null,
    linkCampaignColor: campaign?.color ?? null,
    qrImageUrl: (raw.qr_image_url as string | null) ?? null,
    rulesCount: (raw.routing_rules_count as number) ?? 0,
    rules: [],
    createdAt: (raw.created_at as string | null) ?? null,
    isSafe: (raw.is_safe as boolean | null) ?? null,
    peopleWeek: (raw.people_7d as number) ?? 0,
    peoplePriorWeek: (raw.people_prior_7d as number) ?? 0,
    change: (raw.change as WeekChange | null) ?? null,
    dailyPeople: Array.isArray(daily) && daily.length === 7 ? daily : [0, 0, 0, 0, 0, 0, 0],
    lastClickedAt: (raw.last_clicked_at as string | null) ?? null,
    results: mapResults(raw.results),
    campaignInfo: campaign ?? null,
    channel: (raw.channel as { name: string; kind: string } | null) ?? null,
    attention: (raw.attention as LinkAttention[] | undefined) ?? [],
  };
}

function mapSummary(raw: Record<string, unknown> | undefined): LinksSummary | null {
  if (!raw) return null;
  const best = raw.best_link as { lookup_code: string; title: string; people_7d: number } | null;
  const attention = (raw.attention as { count?: number; reasons?: Record<string, number> } | undefined) ?? {};
  return {
    peopleWeek: (raw.people_7d as number) ?? 0,
    peoplePriorWeek: (raw.people_prior_7d as number) ?? 0,
    change: (raw.change as WeekChange | null) ?? null,
    bestLink: best ? { lookupCode: best.lookup_code, title: best.title, peopleWeek: best.people_7d } : null,
    attention: { count: attention.count ?? 0, reasons: attention.reasons ?? {} },
    resultsWeek: mapResults(raw.results_7d) ?? { count: 0, valueCents: 0, currency: "USD" },
    tracking: Boolean(raw.tracking),
    campaigns: (raw.campaigns as LinksSummary["campaigns"] | undefined) ?? [],
  };
}

function buildRoutingRuleBody(payload: Partial<CreateRoutingRulePayload>) {
  return {
    routing_rule: {
      rule_type: payload.ruleType,
      destination_url: payload.destinationUrl,
      conditions: payload.conditions,
      weight: payload.weight,
      priority: payload.priority ?? 0,
    },
  };
}

// ── Base request ───────────────────────────────────────────────────────────────

async function req<T>(
  jwtToken: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: jwtToken,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null as T;
  const data = await res.json();
  if (!res.ok) {
    const asObj = data as {
      error?: string;
      message?: string;
      errors?: string[];
    };
    const msg =
      asObj.error ??
      asObj.message ??
      asObj.errors?.join(", ") ??
      `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

// ── Exported API functions ─────────────────────────────────────────────────────

export async function fetchGovernanceLinks(
  jwtToken: string,
  opts: {
    page?: number;
    search?: string;
    state?: string;
    sortBy?: string;
    order?: string;
    campaignId?: number | null;
  } = {},
): Promise<GovernanceLinksPage> {
  const params = new URLSearchParams();
  if (opts.page && opts.page > 1) params.set("page", String(opts.page));
  if (opts.search)                params.set("search", opts.search);
  if (opts.state && opts.state !== "all") params.set("state", opts.state);
  if (opts.sortBy)                params.set("sort_by", opts.sortBy);
  if (opts.order)                 params.set("order", opts.order);
  if (opts.campaignId != null)    params.set("campaign_id", String(opts.campaignId));

  const qs = params.toString();
  const data = await req<{
    links: Record<string, unknown>[];
    pagination: Record<string, unknown>;
    stats: Record<string, unknown>;
    summary?: Record<string, unknown>;
  }>(jwtToken, "GET", `/api/v1/links${qs ? `?${qs}` : ""}`);

  return {
    links: (data.links ?? []).map(mapLink),
    pagination: {
      count:  (data.pagination?.count  as number) ?? 0,
      page:   (data.pagination?.page   as number) ?? 1,
      limit:  (data.pagination?.limit  as number) ?? 25,
      pages:  (data.pagination?.pages  as number) ?? 1,
      next:   (data.pagination?.next   as number | null) ?? null,
      prev:   (data.pagination?.prev   as number | null) ?? null,
    },
    stats: {
      total:       (data.stats?.total        as number) ?? 0,
      active:      (data.stats?.active       as number) ?? 0,
      paused:      (data.stats?.paused       as number) ?? 0,
      expired:     (data.stats?.expired      as number) ?? 0,
      draft:       (data.stats?.draft        as number) ?? 0,
      totalClicks: (data.stats?.total_clicks as number) ?? 0,
      attention:   (data.stats?.attention    as number) ?? 0,
    },
    summary: mapSummary(data.summary),
  };
}

export async function fetchGovernanceLinkByCode(
  jwtToken: string,
  lookupCode: string,
): Promise<GovernanceLink | null> {
  try {
    const data = await req<{ link: Record<string, unknown> }>(
      jwtToken,
      "GET",
      `/api/v1/links/${lookupCode}`,
    );
    return mapLink(data.link ?? {});
  } catch {
    return null;
  }
}

export async function createGovernedLink(
  jwtToken: string,
  payload: CreateGovernedLinkPayload,
): Promise<GovernanceLink> {
  const body = {
    link: {
      original_url: payload.originalUrl,
      title: payload.title,
      state: payload.state,
      governance_enabled: true,
      click_cap: payload.clickCap,
      activates_at: payload.activatesAt,
      expires_at: payload.expiresAt,
      link_campaign_id: payload.linkCampaignId,
      // Left out: the default domain. "" asks for thin.ly; an id, that own domain.
      ...(payload.customDomainId !== undefined ? { custom_domain_id: payload.customDomainId ?? "" } : {}),
    },
  };

  const data = await req<{ link: Record<string, unknown> }>(
    jwtToken,
    "POST",
    "/api/v1/links",
    body,
  );

  // Create response does not include original_url, so preserve user-submitted destination.
  return mapLink({
    ...(data.link ?? {}),
    original_url: payload.originalUrl,
    governance_enabled: true,
    state: payload.state,
    click_cap: payload.clickCap ?? null,
    activates_at: payload.activatesAt ?? null,
    expires_at: payload.expiresAt ?? null,
    title: payload.title ?? (data.link?.title as string | undefined),
  });
}

export async function transitionLink(
  jwtToken: string,
  lookupCode: string,
  state: LinkState,
  reason?: string,
): Promise<void> {
  await req(
    jwtToken,
    "PATCH",
    `/api/v1/links/${lookupCode}/governance/transition`,
    { state, reason },
  );
}

export async function pauseAllGovernedLinks(
  jwtToken: string,
  reason?: string,
): Promise<{
  pausedCount: number;
  pausedLookupCodes: string[];
  message?: string;
}> {
  const data = await req<{
    paused_count?: number;
    paused_lookup_codes?: string[];
    message?: string;
  }>(jwtToken, "POST", "/api/v1/links/governance/pause_all", { reason });

  return {
    pausedCount: data.paused_count ?? 0,
    pausedLookupCodes: data.paused_lookup_codes ?? [],
    message: data.message,
  };
}

export async function updateDestination(
  jwtToken: string,
  lookupCode: string,
  destinationUrl: string,
  reason?: string,
): Promise<void> {
  await req(
    jwtToken,
    "PATCH",
    `/api/v1/links/${lookupCode}/governance/destination`,
    {
      destination_url: destinationUrl,
      reason,
    },
  );
}

export async function updateLinkName(
  jwtToken: string,
  lookupCode: string,
  title: string,
): Promise<void> {
  await req(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: {
      title,
    },
  });
}

export async function updateFallbackUrls(
  jwtToken: string,
  lookupCode: string,
  pausedRedirectUrl: string,
  expiredRedirectUrl: string,
): Promise<void> {
  await req(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: {
      paused_redirect_url:
        pausedRedirectUrl.trim() === "" ? null : pausedRedirectUrl.trim(),
      expired_redirect_url:
        expiredRedirectUrl.trim() === "" ? null : expiredRedirectUrl.trim(),
    },
  });
}

export async function updateClickCap(
  jwtToken: string,
  lookupCode: string,
  clickCap: number | null,
): Promise<void> {
  await req(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: {
      click_cap: clickCap,
    },
  });
}

export async function updateLifecycleSchedule(
  jwtToken: string,
  lookupCode: string,
  activatesAt: string | null,
  expiresAt: string | null,
): Promise<void> {
  await req(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: {
      activates_at: activatesAt,
      expires_at: expiresAt,
    },
  });
}

/** Show a link with one of the customer's own domains, or with thin.ly (null). It keeps working on both. */
export async function setLinkDomain(
  jwtToken: string,
  lookupCode: string,
  customDomainId: number | null,
): Promise<GovernanceLink> {
  const data = await req<{ link: Record<string, unknown> }>(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: { custom_domain_id: customDomainId ?? "" },
  });
  return mapLink(data.link ?? {});
}

export async function assignLinkToCampaign(
  jwtToken: string,
  lookupCode: string,
  campaignId: number | null,
): Promise<void> {
  await req(jwtToken, "PATCH", `/api/v1/links/${lookupCode}`, {
    link: {
      link_campaign_id: campaignId,
    },
  });
}

export async function fetchAuditLog(
  jwtToken: string,
  lookupCode: string,
): Promise<AuditLogEntry[]> {
  const data = await req<{ logs: Record<string, unknown>[] }>(
    jwtToken,
    "GET",
    `/api/v1/links/${lookupCode}/governance/audit_log`,
  );
  return (data.logs ?? []).map(mapAuditLog);
}

export async function fetchRoutingRules(
  jwtToken: string,
  lookupCode: string,
): Promise<RoutingRule[]> {
  const data = await req<{ routing_rules: Record<string, unknown>[] }>(
    jwtToken,
    "GET",
    `/api/v1/links/${lookupCode}/routing_rules`,
  );
  return (data.routing_rules ?? []).map(mapRule);
}

export async function deleteRoutingRule(
  jwtToken: string,
  lookupCode: string,
  ruleId: number,
): Promise<void> {
  await req(
    jwtToken,
    "DELETE",
    `/api/v1/links/${lookupCode}/routing_rules/${ruleId}`,
  );
}

export async function createRoutingRule(
  jwtToken: string,
  lookupCode: string,
  payload: CreateRoutingRulePayload,
): Promise<RoutingRule> {
  const data = await req<Record<string, unknown>>(
    jwtToken,
    "POST",
    `/api/v1/links/${lookupCode}/routing_rules`,
    buildRoutingRuleBody(payload),
  );
  return mapRule(data);
}

export async function updateRoutingRule(
  jwtToken: string,
  lookupCode: string,
  ruleId: number,
  payload: Partial<CreateRoutingRulePayload>,
): Promise<RoutingRule> {
  const data = await req<Record<string, unknown>>(
    jwtToken,
    "PATCH",
    `/api/v1/links/${lookupCode}/routing_rules/${ruleId}`,
    buildRoutingRuleBody(payload),
  );
  return mapRule(data);
}

export async function deleteGovernedLink(
  jwtToken: string,
  lookupCode: string,
): Promise<void> {
  await req(jwtToken, "DELETE", `/api/v1/links/${lookupCode}`);
}
