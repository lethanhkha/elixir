import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { idempotencyRecords } from "../../db/schema/index.js";
import type { ElixirDb } from "./db.js";
import { AppError, isPgUniqueViolation } from "./errors.js";

export type DbOrTx =
  | ElixirDb
  | Parameters<Parameters<ElixirDb["transaction"]>[0]>[0];

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

export function hashRequestPayload(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(stableStringify(payload))
    .digest("hex");
}

export async function withIdempotency<T>(
  tx: DbOrTx,
  params: {
    actorScope: string;
    operation: string;
    key: string;
    requestBody: unknown;
  },
  fn: () => Promise<{ status: number; body: T }>,
): Promise<{ replayed: boolean; status: number; body: T }> {
  const requestHash = hashRequestPayload(params.requestBody);

  const [existing] = await tx
    .select()
    .from(idempotencyRecords)
    .where(
      and(
        eq(idempotencyRecords.actorScope, params.actorScope),
        eq(idempotencyRecords.operation, params.operation),
        eq(idempotencyRecords.key, params.key),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new AppError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "Idempotency-Key đã được dùng cho một yêu cầu khác.",
      );
    }
    return {
      replayed: true,
      status: existing.resultCode,
      body: existing.safeResult as T,
    };
  }

  const outcome = await fn();

  try {
    await tx.insert(idempotencyRecords).values({
      actorScope: params.actorScope,
      operation: params.operation,
      key: params.key,
      requestHash,
      resultCode: outcome.status,
      safeResult: outcome.body as Record<string, unknown>,
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "RESOURCE_BUSY",
        "Yêu cầu trùng lặp đang được xử lý, vui lòng thử lại.",
      );
    }
    throw err;
  }

  return {
    replayed: false,
    status: outcome.status,
    body: outcome.body,
  };
}
