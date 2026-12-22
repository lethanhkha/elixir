import { auditLog } from "../../db/schema/index.js";
import type { DbOrTx } from "./idempotency.js";

export interface AuditEntryInput {
  actorUserId?: string | null;
  actorCustomerId?: string | null;
  action: string;
  objectType: string;
  objectId: string;
  reason?: string | null;
  requestId?: string | null;
  safeChanges?: Record<string, unknown> | null;
}

export async function recordAudit(db: DbOrTx, entry: AuditEntryInput) {
  await db.insert(auditLog).values({
    actorUserId: entry.actorUserId ?? null,
    actorCustomerId: entry.actorCustomerId ?? null,
    action: entry.action,
    objectType: entry.objectType,
    objectId: entry.objectId,
    reason: entry.reason ?? null,
    requestId: entry.requestId ?? null,
    safeChanges: entry.safeChanges ?? null,
  });
}
