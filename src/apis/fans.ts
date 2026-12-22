// Fan accounts (CREATOR_PAGES.md, phase 1): sign in or up with an emailed
// 6-digit code, no password; a fan's own corner; reports and blocks.
import type { User } from "@/types";
import { API_URL } from "./config";

export class FanApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<{ data: T; response: Response }> {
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
    throw new FanApiError("We couldn't reach thin.ly. Check your connection and try again.", 0);
  }
  const data = response.status === 204 ? ({} as T) : await response.json().catch(() => ({}) as T);
  if (!response.ok) {
    const body = data as { error?: string; errors?: string[] };
    throw new FanApiError(body.error || body.errors?.join(" ") || "Something went wrong. Try again.", response.status);
  }
  return { data, response };
}

const bearer = (header: string | null) => (header ? (header.toLowerCase().startsWith("bearer ") ? header : `Bearer ${header}`) : null);

// ── Signing in ──────────────────────────────────────────────────────────────

export async function requestSignInCode(input: {
  email: string;
  name?: string;
  returnTo?: string;
  attribution?: unknown;
}): Promise<void> {
  await call("/api/v1/fans/sign_in_link", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      name: input.name || undefined,
      return_to: input.returnTo,
      attribution: input.attribution,
      terms_accepted: true,
    }),
  });
}

export type FanUser = Pick<User, "id" | "email" | "handle" | "name" | "onboarding" | "avatar_url">;

export interface SignedIn {
  jwt: string;
  user: FanUser;
  returnTo: string | null;
}

export async function signIn(input: { email: string; code: string } | { token: string }): Promise<SignedIn> {
  const { data, response } = await call<{ user: FanUser; return_to: string | null }>("/api/v1/fans/sign_in", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const jwt = bearer(response.headers.get("Authorization"));
  if (!jwt) throw new FanApiError("Signed in, but no session came back. Try again.", 500);
  return { jwt, user: data.user, returnTo: data.return_to };
}

// ── A fan's corner ──────────────────────────────────────────────────────────

export interface SupportedCreator {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  accent: string;
  supports: number;
  last_supported_at: string | null;
}

export type FanHome = {
  user: FanUser;
  creators: SupportedCreator[];
  /** Phase 4: the pages they follow, newest follow first. */
  following: import("@/types/social").FollowedCreator[];
};

export async function fetchFanHome(token: string): Promise<FanHome> {
  return (await call<FanHome>("/api/v1/fan/home", { token })).data;
}

export async function becomeCreator(token: string): Promise<FanUser> {
  return (await call<{ user: FanUser }>("/api/v1/fan/become_creator", { method: "POST", token })).data.user;
}

// ── Reports and blocks ──────────────────────────────────────────────────────

export const REPORT_REASONS = [
  { value: "spam", label: "Spam or fake links" },
  { value: "scam", label: "A scam, or asking for money falsely" },
  { value: "harassment", label: "Bullying or harassment" },
  { value: "hate", label: "Hate speech or symbols" },
  { value: "violence", label: "Violence or threats" },
  { value: "sexual", label: "Nudity or sexual content" },
  { value: "child_safety", label: "Puts a child at risk" },
  { value: "self_harm", label: "Self-harm or suicide" },
  { value: "impersonation", label: "Pretending to be someone else" },
  { value: "copyright", label: "Uses my work without permission" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export async function reportPage(token: string | undefined, input: { handle: string; post_code?: string; reason: ReportReason; details?: string }): Promise<void> {
  await call("/api/v1/reports", { method: "POST", token, body: JSON.stringify(input) });
}

export interface BlockRow {
  id: number;
  user_id: number;
  handle: string | null;
  name: string | null;
  created_at: string;
}

export async function listBlocks(token: string): Promise<BlockRow[]> {
  return (await call<{ blocks: BlockRow[] }>("/api/v1/blocks", { token })).data.blocks;
}

export async function block(token: string, target: { handle: string } | { support_id: number }): Promise<BlockRow> {
  return (await call<{ block: BlockRow }>("/api/v1/blocks", { method: "POST", token, body: JSON.stringify(target) })).data.block;
}

export async function unblock(token: string, id: number): Promise<void> {
  await call(`/api/v1/blocks/${id}`, { method: "DELETE", token });
}

// ── thin.ly staff: the reports queue ────────────────────────────────────────

export interface AdminReport {
  id: number;
  reason: ReportReason;
  urgent: boolean;
  details: string | null;
  status: "open" | "actioned" | "dismissed";
  created_at: string;
  subject: {
    type: string;
    id: number;
    label: string;
    href: string | null;
    public: boolean | null;
    /** A comment's own state (phase 4): visible, held (by hidden words) or removed. */
    state?: "visible" | "held" | "removed" | null;
  };
  reporter: string | null;
  open_reports_on_subject: number;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
}

export async function fetchAdminReports(token: string, status: AdminReport["status"]): Promise<{ reports: AdminReport[]; open: number }> {
  return (await call<{ reports: AdminReport[]; open: number }>(`/api/v1/admin/reports?status=${status}`, { token })).data;
}

export async function resolveReport(
  token: string,
  id: number,
  input: { status: AdminReport["status"]; note?: string; make_page_private?: boolean },
): Promise<AdminReport> {
  return (await call<{ report: AdminReport }>(`/api/v1/admin/reports/${id}`, { method: "PATCH", token, body: JSON.stringify(input) })).data
    .report;
}
