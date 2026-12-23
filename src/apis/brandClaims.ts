import { call } from "./posts";

export type ReviewStatus = "pending_review" | "approved" | "rejected" | "revoked" | "expired";
export type Decision = "approve" | "reject" | "revoke";

export interface BrandClaim {
  id: number;
  handle: string;
  brand_name: string;
  domain: string;
  status: ReviewStatus | "pending_dns" | "cancelled";
  created_at: string;
  expires_at: string | null;
  verified_at: string | null;
  renewable: boolean;
  renewal: boolean;
  profile_handle: string;
  dns_name?: string;
  dns_value?: string;
  applicant_email?: string;
  review_note?: string;
}

const claims = "/api/v1/brand_claims";
const admin = "/api/v1/admin/brand_claims";

export type ClaimAccount = { email: string; email_verified: boolean; handle: string };

export const fetchBrandClaims = (token: string) =>
  call<{ account: ClaimAccount; claims: BrandClaim[] }>(claims, { token });

export const createBrandClaim = (token: string, handle: string) =>
  call<{ claim: BrandClaim }>(claims, { token, method: "POST", body: JSON.stringify({ handle }) }).then((data) => data.claim);

export const verifyBrandClaim = (token: string, id: number) =>
  call<{ claim: BrandClaim }>(`${claims}/${id}/verify`, { token, method: "POST" }).then((data) => data.claim);

export const cancelBrandClaim = (token: string, id: number) =>
  call<void>(`${claims}/${id}`, { token, method: "DELETE" });

export const fetchAdminBrandClaims = (token: string, status: ReviewStatus, page: number) =>
  call<{ claims: BrandClaim[]; next_page: number | null }>(`${admin}?status=${status}&page=${page}`, { token });

export const decideBrandClaim = (token: string, id: number, decision: Decision, note: string) =>
  call<{ claim: BrandClaim }>(`${admin}/${id}`, {
    token,
    method: "PATCH",
    body: JSON.stringify({ decision, note }),
  }).then((data) => data.claim);
