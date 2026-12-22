import crypto from "node:crypto";

export interface QuoteHashItem {
  variantId: string;
  quantity: number;
  optionValueIds: string[];
  unitGrossVnd: string;
  note: string | null;
}

export interface QuoteHashPayload {
  channel: string;
  tableCode: string | null;
  pickupAt: string | null;
  catalogVersion: number;
  netTotalVnd: string;
  items: QuoteHashItem[];
}

export function canonicalizeQuoteForHash(payload: QuoteHashPayload): string {
  const normalized = {
    channel: payload.channel,
    tableCode: payload.tableCode ?? null,
    pickupAt: payload.pickupAt ?? null,
    catalogVersion: payload.catalogVersion,
    netTotalVnd: payload.netTotalVnd,
    items: payload.items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
      optionValueIds: [...item.optionValueIds].sort(),
      unitGrossVnd: item.unitGrossVnd,
      note: item.note ?? null,
    })),
  };
  return JSON.stringify(normalized);
}

export function signQuoteHash(
  payload: QuoteHashPayload,
  secret: string,
): string {
  const canonical = canonicalizeQuoteForHash(payload);
  return crypto.createHmac("sha256", secret).update(canonical).digest("hex");
}

export function verifyQuoteHash(
  payload: QuoteHashPayload,
  quoteHash: string,
  expiresAtIso: string,
  nowMs: number,
  secret: string,
): { ok: true } | { ok: false; reason: "EXPIRED" | "MISMATCH" } {
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs) || nowMs > expiresMs) {
    return { ok: false, reason: "EXPIRED" };
  }

  const expected = signQuoteHash(payload, secret);
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(quoteHash, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { ok: false, reason: "MISMATCH" };
  }

  return { ok: true };
}
