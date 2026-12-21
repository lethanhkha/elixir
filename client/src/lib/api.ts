import type { ApiErrorResponse } from "@elixir/contracts";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

let csrfTokenMemory: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenMemory = token;
}

export function getCsrfToken(): string | null {
  return csrfTokenMemory;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (
    method !== "GET" &&
    method !== "HEAD" &&
    method !== "OPTIONS" &&
    csrfTokenMemory &&
    !headers.has("x-csrf-token")
  ) {
    headers.set("x-csrf-token", csrfTokenMemory);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let errBody: ApiErrorResponse | null = null;
    try {
      errBody = (await res.json()) as ApiErrorResponse;
    } catch {
      // ignore non-json
    }
    throw new ApiClientError(
      res.status,
      errBody?.error?.code ?? "HTTP_ERROR",
      errBody?.error?.message ?? `Yêu cầu thất bại (${res.status})`,
      errBody?.error?.requestId,
    );
  }

  return (await res.json()) as T;
}
