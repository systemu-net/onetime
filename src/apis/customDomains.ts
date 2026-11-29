// Own domains for short links (go.yourbrand.com) — thin.ly's CUSTOM_DOMAINS.md.

import { ApiError } from "./copilot";
import { API_URL } from "./config";

export type DomainStatus = "pending" | "securing" | "live" | "broken";

export type DomainProblem =
  | "not_found"
  | "wrong_target"
  | "needs_txt"
  | "wrong_address"
  | "proxied"
  | "taken"
  | "securing"
  | "certificate_blocked"
  | "certificate_failed"
  | "connected_elsewhere"
  | null;

export interface DnsRecord {
  type: "CNAME" | "A" | "TXT" | "CAA";
  name: string;
  value: string;
}

export interface DomainCaa {
  /** Where the CAA records were found, e.g. "brand.com". */
  name: string;
  /** The same name as a DNS provider writes it: "@" for the domain itself. */
  record_name: string;
  /** Who those records let issue certificates (empty: nobody). */
  issuers: string[];
  /** The issuer to add, e.g. "amazon.com". */
  allow: string;
}

export interface DnsProvider {
  key: string;
  name: string;
  url: string | null;
  tip: string;
}

export interface CustomDomain {
  id: number;
  hostname: string;
  status: DomainStatus;
  default: boolean;
  apex: boolean;
  records: DnsRecord[];
  root_url: string | null;
  not_found_url: string | null;
  owned_at: string | null;
  pointed_at: string | null;
  secured_at: string | null;
  live_since: string | null;
  created_at: string;
  last_checked_at: string | null;
  next_check_at: string | null;
  check: {
    owned: boolean | null;
    pointing: boolean | null;
    secure: boolean | null;
    problem: DomainProblem;
    cname: string | null;
    addresses: string[] | null;
    provider: DnsProvider | null;
    /** The edge's word for the certificate ("pending-validation", "issued", …), or "blocked" by a CAA record. */
    certificate: string | null;
    /** Set when a CAA record shuts out the certificate's issuer: where it lives and who it allows. */
    caa: DomainCaa | null;
  };
  links_count: number;
}

export interface DomainsOverview {
  enabled: boolean;
  domains: CustomDomain[];
  plan: { tier: string; limit: number; used: number; first_tier: string };
  target: string;
  apex_supported: boolean;
  suggestion: string | null;
  example_code: string;
  links_total: number;
}

/** A refused request comes back as ApiError: the message to show, and whether an upgrade is the way through. */
async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/custom_domains${path}`, {
      method,
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: token },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data.errors as string[] | undefined)?.join(" ") || (data.error as string | undefined) || `Something went wrong (${response.status}).`;
    throw new ApiError(message, response.status, Boolean(data.upgrade));
  }
  return data as T;
}

export const fetchDomains = (token: string) => call<DomainsOverview>(token, "GET", "");

export const addDomain = (token: string, hostname: string) =>
  call<{ domain: CustomDomain }>(token, "POST", "", { custom_domain: { hostname } }).then((d) => d.domain);

export const checkDomain = (token: string, id: number) =>
  call<{ domain: CustomDomain }>(token, "POST", `/${id}/check`).then((d) => d.domain);

export const updateDomain = (
  token: string,
  id: number,
  changes: Partial<Pick<CustomDomain, "root_url" | "not_found_url" | "default">>,
) => call<{ domain: CustomDomain }>(token, "PATCH", `/${id}`, { custom_domain: changes }).then((d) => d.domain);

export const applyDomainToAllLinks = (token: string, id: number) =>
  call<{ moved: number; domain: CustomDomain }>(token, "POST", `/${id}/apply`);

export const removeDomain = (token: string, id: number) => call<void>(token, "DELETE", `/${id}`);
