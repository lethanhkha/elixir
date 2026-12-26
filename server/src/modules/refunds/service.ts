import {
  CreateRefundRequestSchema,
  type RefundResponse,
} from "@elixir/contracts";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  cashEntries,
  orderUnits,
  paymentIntents,
  refundAllocations,
  refundRequests,
  revenueEntries,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import { withIdempotency } from "../../platform/idempotency.js";
import { consumeApproval } from "../approvals/service.js";
import { getActiveOpenShiftRow } from "../shifts/service.js";

export async function createRefund(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: RefundResponse }> {
  const parsed = CreateRefundRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu hoàn tiền không hợp lệ.");
  }
  const input = parsed.data;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: "POST:/api/v1/refunds",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        await consumeApproval(tx, input.approvalId, "REFUND", input.paymentIntentId);

        await tx.execute(
          sql`SELECT id FROM payment_intents WHERE id = ${input.paymentIntentId} FOR UPDATE`,
        );
        const [intent] = await tx
          .select()
          .from(paymentIntents)
          .where(eq(paymentIntents.id, input.paymentIntentId))
          .limit(1);

        if (!intent || intent.state !== "CAPTURED") {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Chỉ có thể hoàn tiền cho giao dịch đã thu thành công.",
          );
        }

        const orderUnitRows = await tx
          .select()
          .from(orderUnits)
          .where(eq(orderUnits.orderId, intent.orderId));

        const targetUnits = input.unitIds
          ? orderUnitRows.filter((u) => input.unitIds!.includes(u.id))
          : orderUnitRows;

        if (targetUnits.length === 0) {
          throw new AppError(422, "INVALID_INPUT", "Không tìm thấy ly cần hoàn.");
        }

        const amountVnd = targetUnits.reduce((sum, u) => sum + u.netVnd, 0n);
        if (
          intent.refundedVnd + intent.refundReservedVnd + amountVnd >
          intent.capturedVnd
        ) {
          throw new AppError(
            409,
            "REFUND_LIMIT_EXCEEDED",
            "Số tiền hoàn vượt quá số tiền đã thu còn có thể hoàn.",
          );
        }

        let shiftId: string | null = null;
        if (intent.method === "CASH") {
          const activeShift = await getActiveOpenShiftRow(tx);
          if (!activeShift || activeShift.state !== "OPEN") {
            throw new AppError(
              409,
              "SHIFT_NOT_OPEN",
              "Cần mở ca làm việc để hoàn tiền mặt.",
            );
          }
          shiftId = activeShift.id;
        }

        const now = new Date();
        const [refund] = await tx
          .insert(refundRequests)
          .values({
            paymentIntentId: intent.id,
            approvalId: input.approvalId,
            amountVnd,
            method: intent.method,
            state: "COMPLETED",
            reason: input.reason,
            actorUserId,
            resolvedAt: now,
          })
          .returning();

        if (!refund) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo phiếu hoàn.");
        }

        const targetIds = targetUnits.map((u) => u.id);
        const grossRows = await tx
          .select()
          .from(revenueEntries)
          .where(
            and(
              inArray(revenueEntries.orderUnitId, targetIds),
              eq(revenueEntries.kind, "GROSS"),
            ),
          );
        const deliveredUnitSet = new Set(grossRows.map((g) => g.orderUnitId));

        for (const u of targetUnits) {
          const isDelivered = deliveredUnitSet.has(u.id);
          const revReversal = isDelivered ? u.netVnd : 0n;
          await tx.insert(refundAllocations).values({
            refundRequestId: refund.id,
            orderUnitId: u.id,
            amountVnd: u.netVnd,
            revenueReversalVnd: revReversal,
          });
          // Only reverse revenue for delivered units (prepaid undelivered never recognized revenue)
          if (isDelivered) {
            await tx.insert(revenueEntries).values({
              orderUnitId: u.id,
              kind: "REFUND",
              signedVnd: -u.netVnd,
              occurredAt: now,
            });
          }
        }

        await tx
          .update(paymentIntents)
          .set({
            refundedVnd: intent.refundedVnd + amountVnd,
            version: intent.version + 1,
          })
          .where(eq(paymentIntents.id, intent.id));

        if (shiftId) {
          await tx.insert(cashEntries).values({
            shiftId,
            kind: "REFUND",
            signedAmountVnd: -amountVnd,
            paymentIntentId: null,
            reason: `Hoàn tiền mặt: ${input.reason}`,
            actorUserId,
          });
        }

        await recordAudit(tx, {
          actorUserId,
          action: "REFUND_COMPLETED",
          objectType: "refund_request",
          objectId: refund.id,
          reason: input.reason,
          requestId,
          safeChanges: {
            paymentIntentId: intent.id,
            amountVnd: amountVnd.toString(),
          },
        });

        return {
          status: 201,
          body: {
            id: refund.id,
            paymentIntentId: refund.paymentIntentId,
            amountVnd: refund.amountVnd.toString(),
            method: refund.method,
            state: refund.state,
            reason: refund.reason,
            resolvedAt: refund.resolvedAt ? refund.resolvedAt.toISOString() : null,
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export async function getRefundById(
  db: ElixirDb,
  refundId: string,
): Promise<RefundResponse> {
  const [row] = await db
    .select()
    .from(refundRequests)
    .where(eq(refundRequests.id, refundId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiếu hoàn tiền.");
  }
  return {
    id: row.id,
    paymentIntentId: row.paymentIntentId,
    amountVnd: row.amountVnd.toString(),
    method: row.method,
    state: row.state,
    reason: row.reason,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}
