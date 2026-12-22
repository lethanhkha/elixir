import type { StaffMeResponse } from "@elixir/contracts";
import { apiFetch, getCsrfToken, setCsrfToken } from "./api";

export async function fetchStaffMe(): Promise<StaffMeResponse> {
  const me = await apiFetch<StaffMeResponse>("/api/v1/staff/auth/me");
  setCsrfToken(me.csrfToken);
  return me;
}

export async function staffFetch<T>(
  path: string,
  init: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && !getCsrfToken()) {
    await fetchStaffMe();
  }
  const headers = new Headers(init.headers);
  if (init.idempotencyKey) {
    headers.set("idempotency-key", init.idempotencyKey);
  }
  const res = await apiFetch<{ data: T }>(path, { ...init, headers });
  return res.data;
}
