import type { ApiErrorResponse, StaffMeResponse } from "@elixir/contracts";
import {
  ApiClientError,
  apiFetch,
  getCsrfToken,
  setCsrfToken,
} from "./api";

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

export interface StaffMediaUploadResult {
  url: string;
  filename: string;
  size: number;
}

export async function uploadStaffImage(
  file: File,
): Promise<StaffMediaUploadResult> {
  if (!getCsrfToken()) {
    await fetchStaffMe();
  }
  const form = new FormData();
  form.append("file", file);
  const base = import.meta.env.VITE_API_BASE_URL ?? "";
  const res = await fetch(`${base}/api/v1/staff/media/upload`, {
    method: "POST",
    credentials: "include",
    headers: { "x-csrf-token": getCsrfToken() ?? "" },
    body: form,
  });
  if (!res.ok) {
    let message = `Tải ảnh thất bại (${res.status})`;
    let code = "HTTP_ERROR";
    let requestId: string | undefined;
    try {
      const errBody = (await res.json()) as ApiErrorResponse;
      message = errBody?.error?.message ?? message;
      code = errBody?.error?.code ?? code;
      requestId = errBody?.error?.requestId;
    } catch {
      // ignore non-json
    }
    throw new ApiClientError(res.status, code, message, requestId);
  }
  return (await res.json()) as StaffMediaUploadResult;
}
