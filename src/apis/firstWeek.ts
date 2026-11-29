// The getting-started guide, and setting a new password when it's forgotten.

import { ApiError } from "./copilot";
import { API_URL } from "./config";

export interface GuideStep {
  key: string;
  title: string;
  text: string;
  cta: string;
  path: string;
  done: boolean;
}

export interface Guide {
  steps: GuideStep[];
  done: number;
  total: number;
  next: string | null;
  hidden: boolean;
}

async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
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
    const payload = data as { message?: string; error?: string } | null;
    throw new ApiError(payload?.message ?? payload?.error ?? `Something went wrong (${response.status}).`, response.status);
  }
  return data as T;
}

export function fetchGuide(token: string): Promise<Guide> {
  return call<Guide>("GET", "/api/v1/getting_started", token);
}

export function hideGuide(token: string): Promise<Guide> {
  return call<Guide>("POST", "/api/v1/getting_started/hide", token, {});
}

export async function requestPasswordReset(email: string): Promise<string> {
  const { message } = await call<{ message: string }>("POST", "/users/password", undefined, { user: { email } });
  return message;
}

export async function setNewPassword(token: string, password: string): Promise<string> {
  const { message } = await call<{ message: string }>("PUT", "/users/password", undefined, {
    user: { reset_password_token: token, password, password_confirmation: password },
  });
  return message;
}
