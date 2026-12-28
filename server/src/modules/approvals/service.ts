import {
  type ApprovalQueueItem,
  type ApprovalResponse,
  type ApprovalStatus,
  ApproveApprovalRequestSchema,
  CreateApprovalRequestSchema,
  RejectApprovalRequestSchema,
} from "@elixir/contracts";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  approvals,
  inventoryItems,
  lots,
  orderUnits,
  orders,
  paymentIntents,
  stockCounts,
  users,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import type { DbOrTx } from "../../platform/idempotency.js";

const requesterUsers = alias(users, "requester_user");
const approverUsers = alias(users, "approver_user");

type ApprovalRow = typeof approvals.$inferSelect;

async function resolveTargets(
  db: DbOrTx,
  rows: ApprovalRow[],
): Promise<Map<string, ApprovalQueueItem["target"]>> {
  const result = new Map<string, ApprovalQueueItem["target"]>();

  const wasteIds = rows
    .filter((r) => r.action === "WASTE")
    .map((r) => r.targetId);
  if (wasteIds.length > 0) {
    const lotRows = await db
      .select({
        lotId: lots.id,
        lotCode: lots.code,
        itemId: inventoryItems.id,
        itemName: inventoryItems.name,
      })
      .from(lots)
      .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
      .where(inArray(lots.id, wasteIds));
    for (const l of lotRows) {
      result.set(`WASTE:${l.lotId}`, {
        type: "LOT",
        label: `Hủy nguyên liệu · ${l.itemName}`,
        reference: l.lotCode,
        link: `/staff/inventory/items/${l.itemId}`,
      });
    }
  }

  const unitIds = rows
    .filter(
      (r) => r.action === "UNIT_REMAKE" || r.action === "UNIT_CANCEL",
    )
    .map((r) => r.targetId);
  if (unitIds.length > 0) {
    const unitRows = await db
      .select({
        unitId: orderUnits.id,
        ordinal: orderUnits.ordinal,
        snapshot: orderUnits.configurationSnapshot,
        orderId: orders.id,
        publicCode: orders.publicCode,
      })
      .from(orderUnits)
      .innerJoin(orders, eq(orderUnits.orderId, orders.id))
      .where(inArray(orderUnits.id, unitIds));
    for (const u of unitRows) {
      const cfg = u.snapshot as { productName?: string; variantName?: string };
      const productLabel = [cfg.productName, cfg.variantName]
        .filter(Boolean)
        .join(" · ");
      result.set(`UNIT:${u.unitId}`, {
        type: "ORDER_UNIT",
        label: `Ly #${u.ordinal}${productLabel ? ` · ${productLabel}` : ""}`,
        reference: u.publicCode,
        link: `/staff/orders/${u.orderId}`,
      });
    }
  }

  const countIds = rows
    .filter((r) => r.action === "STOCK_COUNT_POST")
    .map((r) => r.targetId);
  if (countIds.length > 0) {
    const countRows = await db
      .select({ id: stockCounts.id, code: stockCounts.code })
      .from(stockCounts)
      .where(inArray(stockCounts.id, countIds));
    for (const c of countRows) {
      result.set(`STOCK_COUNT_POST:${c.id}`, {
        type: "STOCK_COUNT",
        label: "Chốt phiên kiểm kê kho",
        reference: c.code,
        link: `/staff/inventory/counts/${c.id}`,
      });
    }
  }

  const intentIds = rows
    .filter((r) => r.action === "REFUND")
    .map((r) => r.targetId);
  if (intentIds.length > 0) {
    const intentRows = await db
      .select({
        id: paymentIntents.id,
        txnRef: paymentIntents.txnRef,
        amountVnd: paymentIntents.amountVnd,
        orderId: orders.id,
        publicCode: orders.publicCode,
      })
      .from(paymentIntents)
      .innerJoin(orders, eq(paymentIntents.orderId, orders.id))
      .where(inArray(paymentIntents.id, intentIds));
    for (const i of intentRows) {
      result.set(`REFUND:${i.id}`, {
        type: "PAYMENT_INTENT",
        label: `Hoàn tiền giao dịch ${Number(i.amountVnd).toLocaleString("vi-VN")}đ`,
        reference: `${i.publicCode} · ${i.txnRef}`,
        link: `/staff/orders/${i.orderId}`,
      });
    }
  }

  return result;
}

async function buildQueueItems(
  db: DbOrTx,
  rows: Array<{
    approval: ApprovalRow;
    requesterName: string | null;
    approverName: string | null;
  }>,
): Promise<ApprovalQueueItem[]> {
  const targets = await resolveTargets(
    db,
    rows.map((r) => r.approval),
  );
  return rows.map(({ approval, requesterName, approverName }) => {
    const target = targets.get(`${approval.action}:${approval.targetId}`);
    const status = (
      ["PENDING", "APPROVED", "REJECTED"].includes(approval.status)
        ? approval.status
        : "APPROVED"
    ) as ApprovalStatus;
    return {
      id: approval.id,
      action: approval.action,
      targetId: approval.targetId,
      reason: approval.reason,
      status,
      requesterId: approval.approvedBy,
      requesterName: requesterName ?? "Không xác định",
      approverId: approval.decidedBy,
      approverName: approval.decidedBy ? (approverName ?? "Không xác định") : null,
      expectedVersion: approval.expectedVersion,
      consumedAt: approval.consumedAt
        ? approval.consumedAt.toISOString()
        : null,
      decidedAt: approval.decidedAt ? approval.decidedAt.toISOString() : null,
      decisionNote: approval.decisionNote,
      createdAt: approval.createdAt.toISOString(),
      target: target ?? {
        type: approval.action,
        label: "Đối tượng phê duyệt",
        reference: approval.targetId,
        link: null,
      },
    };
  });
}

export async function listApprovals(
  db: ElixirDb,
  status?: string,
): Promise<ApprovalQueueItem[]> {
  if (
    status !== undefined &&
    status !== "" &&
    !["PENDING", "APPROVED", "REJECTED"].includes(status)
  ) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Bộ lọc trạng thái phê duyệt không hợp lệ.",
    );
  }

  const rows = await db
    .select({
      approval: approvals,
      requesterName: requesterUsers.displayName,
      approverName: approverUsers.displayName,
    })
    .from(approvals)
    .leftJoin(requesterUsers, eq(approvals.approvedBy, requesterUsers.id))
    .leftJoin(approverUsers, eq(approvals.decidedBy, approverUsers.id))
    .where(
      status && status !== "" ? eq(approvals.status, status) : undefined,
    )
    .orderBy(desc(approvals.createdAt))
    .limit(100);

  return buildQueueItems(db, rows);
}

async function getApprovalQueueItem(
  db: DbOrTx,
  approvalId: string,
): Promise<ApprovalQueueItem> {
  const [row] = await db
    .select({
      approval: approvals,
      requesterName: requesterUsers.displayName,
      approverName: approverUsers.displayName,
    })
    .from(approvals)
    .leftJoin(requesterUsers, eq(approvals.approvedBy, requesterUsers.id))
    .leftJoin(approverUsers, eq(approvals.decidedBy, approverUsers.id))
    .where(eq(approvals.id, approvalId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy phê duyệt.");
  }
  const items = await buildQueueItems(db, [row]);
  return items[0]!;
}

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
  const now = new Date();

  const [row] = await db
    .insert(approvals)
    .values({
      action: input.action,
      targetId: input.targetId,
      expectedVersion: input.expectedVersion ?? null,
      reason: input.reason,
      approvedBy: actorUserId,
      status: "APPROVED",
      decidedBy: actorUserId,
      decidedAt: now,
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
    status: "APPROVED",
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createPendingApproval(
  tx: DbOrTx,
  actorUserId: string,
  input: {
    action: "WASTE" | "STOCK_COUNT_POST" | "UNIT_CANCEL" | "UNIT_REMAKE" | "REFUND";
    targetId: string;
    expectedVersion?: number | null;
    reason: string;
    requestId: string;
  },
): Promise<ApprovalRow> {
  const [row] = await tx
    .insert(approvals)
    .values({
      action: input.action,
      targetId: input.targetId,
      expectedVersion: input.expectedVersion ?? null,
      reason: input.reason,
      approvedBy: actorUserId,
      status: "PENDING",
      decidedBy: null,
      decidedAt: null,
    })
    .returning();
  if (!row) {
    throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo đề nghị phê duyệt.");
  }
  await recordAudit(tx, {
    actorUserId,
    action: "APPROVAL_REQUESTED",
    objectType: "approval",
    objectId: row.id,
    reason: input.reason,
    requestId: input.requestId,
    safeChanges: { action: input.action, targetId: input.targetId },
  });
  return row;
}

export async function approveApproval(
  db: ElixirDb,
  approvalId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ApprovalQueueItem> {
  const parsed = ApproveApprovalRequestSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Ghi chú phê duyệt không hợp lệ.");
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM approvals WHERE id = ${approvalId} FOR UPDATE`,
    );
    const [row] = await tx
      .select()
      .from(approvals)
      .where(eq(approvals.id, approvalId))
      .limit(1);
    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phê duyệt.");
    }
    if (row.consumedAt !== null) {
      throw new AppError(
        409,
        "APPROVAL_CONSUMED",
        "Phê duyệt này đã được sử dụng.",
      );
    }
    if (row.status !== "PENDING") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Phê duyệt này đã được xử lý trước đó.",
      );
    }

    const now = new Date();
    await tx
      .update(approvals)
      .set({
        status: "APPROVED",
        decidedBy: actorUserId,
        decidedAt: now,
        decisionNote: parsed.data.note?.trim() ? parsed.data.note.trim() : null,
      })
      .where(eq(approvals.id, approvalId));

    await recordAudit(tx, {
      actorUserId,
      action: "APPROVAL_APPROVED",
      objectType: "approval",
      objectId: approvalId,
      reason: parsed.data.note?.trim() || row.reason,
      requestId,
      safeChanges: { action: row.action, targetId: row.targetId },
    });

    return await getApprovalQueueItem(tx, approvalId);
  });
}

export async function rejectApproval(
  db: ElixirDb,
  approvalId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ApprovalQueueItem> {
  const parsed = RejectApprovalRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Vui lòng nhập lý do từ chối (1–240 ký tự).",
    );
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM approvals WHERE id = ${approvalId} FOR UPDATE`,
    );
    const [row] = await tx
      .select()
      .from(approvals)
      .where(eq(approvals.id, approvalId))
      .limit(1);
    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phê duyệt.");
    }
    if (row.consumedAt !== null) {
      throw new AppError(
        409,
        "APPROVAL_CONSUMED",
        "Phê duyệt này đã được sử dụng.",
      );
    }
    if (row.status !== "PENDING") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Phê duyệt này đã được xử lý trước đó.",
      );
    }

    const now = new Date();
    const reason = parsed.data.reason.trim();
    await tx
      .update(approvals)
      .set({
        status: "REJECTED",
        decidedBy: actorUserId,
        decidedAt: now,
        decisionNote: reason,
      })
      .where(eq(approvals.id, approvalId));

    await recordAudit(tx, {
      actorUserId,
      action: "APPROVAL_REJECTED",
      objectType: "approval",
      objectId: approvalId,
      reason,
      requestId,
      safeChanges: { action: row.action, targetId: row.targetId },
    });

    return await getApprovalQueueItem(tx, approvalId);
  });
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
  if (row.status === "PENDING") {
    throw new AppError(
      409,
      "APPROVAL_PENDING",
      "Đề nghị này đang chờ quản lý phê duyệt.",
    );
  }
  if (row.status === "REJECTED") {
    throw new AppError(
      409,
      "APPROVAL_REJECTED",
      "Đề nghị này đã bị quản lý từ chối.",
    );
  }

  await tx
    .update(approvals)
    .set({ consumedAt: new Date() })
    .where(eq(approvals.id, approvalId));

  return row;
}
