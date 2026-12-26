import {
  type ApprovalResponse,
  CreateApprovalRequestSchema,
} from "@elixir/contracts";
import { eq, sql } from "drizzle-orm";
import { approvals } from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import type { DbOrTx } from "../../platform/idempotency.js";

export async function createApproval(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ApprovalResponse> {
  const parsed = CreateApprovalRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu phê duyệt không hợp lệ.");
  }
  const input = parsed.data;

  const [row] = await db
    .insert(approvals)
    .values({
      action: input.action,
      targetId: input.targetId,
      expectedVersion: input.expectedVersion ?? null,
      reason: input.reason,
      approvedBy: actorUserId,
    })
    .returning();

  if (!row) {
    throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo phê duyệt.");
  }

  await recordAudit(db, {
    actorUserId,
    action: "APPROVAL_CREATED",
    objectType: "approval",
    objectId: row.id,
    reason: input.reason,
    requestId,
    safeChanges: { action: input.action, targetId: input.targetId },
  });

  return {
    id: row.id,
    action: row.action,
    targetId: row.targetId,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function consumeApproval(
  tx: DbOrTx,
  approvalId: string,
  expectedAction: string,
  expectedTargetId: string,
) {
  await tx.execute(
    sql`SELECT id FROM approvals WHERE id = ${approvalId} FOR UPDATE`,
  );
  const [row] = await tx
    .select()
    .from(approvals)
    .where(eq(approvals.id, approvalId))
    .limit(1);

  if (!row) {
    throw new AppError(404, "APPROVAL_REQUIRED", "Không tìm thấy phê duyệt.");
  }
  if (row.action !== expectedAction || row.targetId !== expectedTargetId) {
    throw new AppError(
      409,
      "APPROVAL_REQUIRED",
      "Phê duyệt không khớp hành động hoặc đối tượng.",
    );
  }
  if (row.consumedAt !== null) {
    throw new AppError(
      409,
      "APPROVAL_CONSUMED",
      "Phê duyệt này đã được sử dụng.",
    );
  }

  await tx
    .update(approvals)
    .set({ consumedAt: new Date() })
    .where(eq(approvals.id, approvalId));

  return row;
}
