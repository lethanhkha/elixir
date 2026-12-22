import type { GuestSessionResponse } from "@elixir/contracts";

let cachedSession: GuestSessionResponse | null = null;
let inflightSession: Promise<GuestSessionResponse> | null = null;

export async function ensureGuestSession(): Promise<GuestSessionResponse> {
  if (cachedSession) return cachedSession;
  if (inflightSession) return inflightSession;

  inflightSession = (async () => {
    const res = await fetch("/api/v1/session", { credentials: "include" });
    if (!res.ok) {
      throw new Error("Không thể khởi tạo phiên khách hàng.");
    }
    const json = (await res.json()) as { data: GuestSessionResponse };
    cachedSession = json.data;
    return json.data;
  })();

  try {
    return await inflightSession;
  } finally {
    inflightSession = null;
  }
}

export async function guestFetch<T>(
  url: string,
  init: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const session = await ensureGuestSession();
  const headers = new Headers(init.headers);
  headers.set("x-csrf-token", session.csrfToken);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (init.idempotencyKey) {
    headers.set("idempotency-key", init.idempotencyKey);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: "include",
  });

  const payload = (await res.json().catch(() => null)) as
    | { data: T }
    | { error: { code: string; message: string } }
    | null;

  if (!res.ok) {
    const msg =
      payload && "error" in payload
        ? payload.error.message
        : `Lỗi máy chủ (${res.status})`;
    throw new Error(msg);
  }

  return (payload as { data: T }).data;
}
