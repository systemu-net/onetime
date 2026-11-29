// API client for the sales cockpit (sales and admin roles only).

import type { Cockpit, Contacted } from "@/types/sales";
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
    const message = (data as { error?: string } | null)?.error ?? `Something went wrong (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

export function fetchCockpit(token: string): Promise<Cockpit> {
  return call<Cockpit>("GET", "/api/v1/sales/cockpit", token);
}

export async function markContacted(
  token: string,
  userId: number,
  kind: "save" | "lead",
  note?: string,
): Promise<Contacted> {
  const result = await call<{ contacted: Contacted }>("POST", "/api/v1/sales/contacts", token, {
    user_id: userId,
    kind,
    note,
  });
  return result.contacted;
}
