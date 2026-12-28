import crypto from "node:crypto";
import {
  AttemptTransitionRequestSchema,
  CancelUnitRequestSchema,
  DeliverUnitRequestSchema,
  type PreparationProductAvailability,
  type PreparationQueueItem,
  RemakeUnitProposalRequestSchema,
  type RemakeUnitProposalResponse,
  RemakeUnitRequestSchema,
  ToggleProductOutOfStockRequestSchema,
} from "@elixir/contracts";
import {
  assertValidAttemptTransition,
  calculateEarnedPoints,
  parseStrictDecimal,
} from "@elixir/domain";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  costEntries,
  lots,
  loyaltyAccounts,
  loyaltyEntries,
  orderUnits,
  orders,
  preparationAttempts,
  products,
  revenueEntries,
  stockReservations,
  unitEvents,
  unitRecipeComponents,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import {
  consumeApproval,
  createPendingApproval,
} from "../approvals/service.js";
import {
  consumeReservationsForAttempt,
  reserveFefoForUnits,
} from "../inventory/service.js";

export async function getPreparationQueue(
  db: ElixirDb,
): Promise<PreparationQueueItem[]> {
  const rows = await db
    .select({
      attemptId: preparationAttempts.id,
      attemptNo: preparationAttempts.attemptNo,
      kind: preparationAttempts.kind,
      state: preparationAttempts.state,
      attemptVersion: preparationAttempts.version,
      acceptedAt: preparationAttempts.acceptedAt,
      startedAt: preparationAttempts.startedAt,
      readyAt: preparationAttempts.readyAt,
      orderUnitId: orderUnits.id,
      unitOrdinal: orderUnits.ordinal,
      productId: orderUnits.productId,
      variantId: orderUnits.variantId,
      configurationSnapshot: orderUnits.configurationSnapshot,
      orderId: orders.id,
      publicCode: orders.publicCode,
      channel: orders.channel,
    })
    .from(preparationAttempts)
    .innerJoin(orderUnits, eq(preparationAttempts.orderUnitId, orderUnits.id))
    .innerJoin(orders, eq(orderUnits.orderId, orders.id))
    .where(
      inArray(preparationAttempts.state, ["QUEUED", "IN_PROGRESS", "READY"]),
    )
    .orderBy(asc(preparationAttempts.acceptedAt), asc(preparationAttempts.id));

  return rows.map((r) => {
    const cfg = r.configurationSnapshot as {
      productName: string;
      variantName: string;
      options?: string[];
      note?: string | null;
    };
    return {
      attemptId: r.attemptId,
      attemptNo: r.attemptNo,
      kind: r.kind,
      state: r.state,
      attemptVersion: r.attemptVersion,
      orderUnitId: r.orderUnitId,
      unitOrdinal: r.unitOrdinal,
      orderId: r.orderId,
      publicCode: r.publicCode,
      channel: r.channel,
      productId: r.productId,
      variantId: r.variantId,
      productName: cfg.productName,
      variantName: cfg.variantName,
      options: cfg.options ?? [],
      note: cfg.note ?? null,
      acceptedAt: r.acceptedAt.toISOString(),
      startedAt: r.startedAt ? r.startedAt.toISOString() : null,
      readyAt: r.readyAt ? r.readyAt.toISOString() : null,
    };
  });
}

export async function startAttempt(
  db: ElixirDb,
  attemptId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = AttemptTransitionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Thiếu expectedVersion.");
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM preparation_attempts WHERE id = ${attemptId} FOR UPDATE`,
    );
    const [attempt] = await tx
      .select()
      .from(preparationAttempts)
      .where(eq(preparationAttempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy lượt pha chế.");
    }
    if (attempt.version !== parsed.data.expectedVersion) {
      throw new AppError(
        409,
        "VERSION_CONFLICT",
        "Trạng thái pha chế đã được cập nhật ở thiết bị khác.",
      );
    }

    try {
      assertValidAttemptTransition(attempt.state, "IN_PROGRESS");
    } catch {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Không thể bắt đầu pha từ trạng thái hiện tại.",
      );
    }

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, attempt.orderUnitId))
      .limit(1);

    const isPostDeliveryRemake =
      attempt.kind === "REMAKE" && Boolean(unit?.deliveredAt);

    const now = new Date();
    // Consume FEFO reservations and post +WIP (or +REMAKE_LOSS if post-delivery remake) (TX-02)
    await consumeReservationsForAttempt(tx, attemptId, actorUserId, requestId, {
      isPostDeliveryRemake,
    });

    const [updatedAttempt] = await tx
      .update(preparationAttempts)
      .set({
        state: "IN_PROGRESS",
        startedAt: now,
        version: attempt.version + 1,
      })
      .where(eq(preparationAttempts.id, attemptId))
      .returning();

    if (!updatedAttempt) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật lượt pha chế.");
    }

    if (unit && !isPostDeliveryRemake) {
      await tx
        .update(orderUnits)
        .set({ status: "IN_PROGRESS", version: unit.version + 1 })
        .where(eq(orderUnits.id, unit.id));

      await tx.insert(unitEvents).values({
        orderUnitId: unit.id,
        eventType: "PREPARATION_STARTED",
        oldState: unit.status,
        newState: "IN_PROGRESS",
        actorUserId,
      });
    }

    await recordAudit(tx, {
      actorUserId,
      action: "ATTEMPT_STARTED",
      objectType: "preparation_attempt",
      objectId: attemptId,
      requestId,
    });

    return {
      attemptId: updatedAttempt.id,
      state: updatedAttempt.state,
      version: updatedAttempt.version,
    };
  });
}

export async function markAttemptReady(
  db: ElixirDb,
  attemptId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = AttemptTransitionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Thiếu expectedVersion.");
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM preparation_attempts WHERE id = ${attemptId} FOR UPDATE`,
    );
    const [attempt] = await tx
      .select()
      .from(preparationAttempts)
      .where(eq(preparationAttempts.id, attemptId))
      .limit(1);

    if (!attempt) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy lượt pha chế.");
    }
    if (attempt.version !== parsed.data.expectedVersion) {
      throw new AppError(
        409,
        "VERSION_CONFLICT",
        "Trạng thái pha chế đã được cập nhật ở thiết bị khác.",
      );
    }

    try {
      assertValidAttemptTransition(attempt.state, "READY");
    } catch {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể hoàn thành ly đang pha.",
      );
    }

    const now = new Date();
    const [updatedAttempt] = await tx
      .update(preparationAttempts)
      .set({
        state: "READY",
        readyAt: now,
        version: attempt.version + 1,
      })
      .where(eq(preparationAttempts.id, attemptId))
      .returning();

    if (!updatedAttempt) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật lượt pha chế.");
    }

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, attempt.orderUnitId))
      .limit(1);

    if (unit) {
      await tx
        .update(orderUnits)
        .set({ status: "READY", version: unit.version + 1 })
        .where(eq(orderUnits.id, unit.id));

      await tx.insert(unitEvents).values({
        orderUnitId: unit.id,
        eventType: "PREPARATION_READY",
        oldState: unit.status,
        newState: "READY",
        actorUserId,
      });
    }

    await recordAudit(tx, {
      actorUserId,
      action: "ATTEMPT_READY",
      objectType: "preparation_attempt",
      objectId: attemptId,
      requestId,
    });

    return {
      attemptId: updatedAttempt.id,
      state: updatedAttempt.state,
      version: updatedAttempt.version,
    };
  });
}

export async function deliverOrderUnit(
  db: ElixirDb,
  unitId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = DeliverUnitRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Thiếu attemptId hoặc expectedVersion.",
    );
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM order_units WHERE id = ${unitId} FOR UPDATE`,
    );
    await tx.execute(
      sql`SELECT id FROM preparation_attempts WHERE id = ${parsed.data.attemptId} FOR UPDATE`,
    );

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, unitId))
      .limit(1);
    const [attempt] = await tx
      .select()
      .from(preparationAttempts)
      .where(eq(preparationAttempts.id, parsed.data.attemptId))
      .limit(1);

    if (!unit || !attempt || attempt.orderUnitId !== unit.id) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ly hoặc lượt pha.");
    }
    if (attempt.version !== parsed.data.expectedVersion) {
      throw new AppError(
        409,
        "VERSION_CONFLICT",
        "Trạng thái đã thay đổi, vui lòng tải lại.",
      );
    }

    try {
      assertValidAttemptTransition(attempt.state, "DELIVERED");
    } catch {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể giao ly đã sẵn sàng.",
      );
    }

    const isPostDeliveryRemake =
      attempt.kind === "REMAKE" && unit.deliveredAt !== null;

    const now = new Date();
    const [updatedAttempt] = await tx
      .update(preparationAttempts)
      .set({
        state: "DELIVERED",
        deliveredAt: now,
        version: attempt.version + 1,
      })
      .where(eq(preparationAttempts.id, attempt.id))
      .returning();

    let updatedUnit = unit;
    if (!isPostDeliveryRemake) {
      const [u] = await tx
        .update(orderUnits)
        .set({
          status: "DELIVERED",
          deliveredAt: now,
          servingAttemptId: attempt.id,
          version: unit.version + 1,
        })
        .where(eq(orderUnits.id, unit.id))
        .returning();
      if (!u) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật giao ly.");
      }
      updatedUnit = u;

      await tx.insert(unitEvents).values({
        orderUnitId: unit.id,
        eventType: "DELIVERED",
        oldState: unit.status,
        newState: "DELIVERED",
        actorUserId,
      });

      // TX-03: Recognize revenue ONLY on first delivery, and reclassify WIP -> COGS with shared groupId
      await tx
        .insert(revenueEntries)
        .values({
          orderUnitId: unit.id,
          kind: "GROSS",
          signedVnd: unit.grossVnd,
          occurredAt: now,
        })
        .onConflictDoNothing();

      if (unit.discountVnd > 0n) {
        await tx
          .insert(revenueEntries)
          .values({
            orderUnitId: unit.id,
            kind: "DISCOUNT",
            signedVnd: -unit.discountVnd,
            occurredAt: now,
          })
          .onConflictDoNothing();
      }

      const [wipEntry] = await tx
        .select()
        .from(costEntries)
        .where(
          and(
            eq(costEntries.attemptId, attempt.id),
            eq(costEntries.eventKind, "WIP_INCURRED"),
            eq(costEntries.classification, "WIP"),
          ),
        )
        .limit(1);

      if (wipEntry && parseStrictDecimal(wipEntry.signedValue).gt(0)) {
        const groupId = crypto.randomUUID();
        const val = parseStrictDecimal(wipEntry.signedValue);
        await tx
          .insert(costEntries)
          .values([
            {
              attemptId: attempt.id,
              stockMovementId: wipEntry.stockMovementId,
              eventKind: "DELIVERED_TO_COGS",
              classification: "WIP",
              signedValue: val.negated().toFixed(6),
              groupId,
              reason: "Kết chuyển WIP sang giá vốn khi giao ly",
              occurredAt: now,
            },
            {
              attemptId: attempt.id,
              stockMovementId: wipEntry.stockMovementId,
              eventKind: "DELIVERED_TO_COGS",
              classification: "COGS",
              signedValue: val.toFixed(6),
              groupId,
              reason: "Giá vốn ly đã giao",
              occurredAt: now,
            },
          ])
          .onConflictDoNothing();
      }
    }

    if (!updatedAttempt) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật giao ly.");
    }

    // Release C: Earn loyalty points once when all non-cancelled units of the order are delivered
    if (!isPostDeliveryRemake) {
      const [ord] = await tx
        .select({ id: orders.id, customerId: orders.customerId, publicCode: orders.publicCode })
        .from(orders)
        .where(eq(orders.id, unit.orderId))
        .limit(1);
      if (ord?.customerId) {
        const [acct] = await tx
          .select()
          .from(loyaltyAccounts)
          .where(eq(loyaltyAccounts.customerId, ord.customerId))
          .for("update");
        if (acct) {
          const allUnits = await tx
            .select()
            .from(orderUnits)
            .where(eq(orderUnits.orderId, ord.id));
          const activeUnits = allUnits.filter((u) => u.status !== "CANCELLED");
          const allDelivered =
            activeUnits.length > 0 &&
            activeUnits.every((u) => u.status === "DELIVERED");
          if (allDelivered) {
            const netTotal = activeUnits.reduce((sum, u) => sum + u.netVnd, 0n);
            const points = calculateEarnedPoints(netTotal);
            if (points > 0) {
              const inserted = await tx
                .insert(loyaltyEntries)
                .values({
                  accountId: acct.id,
                  orderId: ord.id,
                  kind: "EARN",
                  signedPoints: points,
                  note: `Tích điểm đơn ${ord.publicCode}`,
                })
                .onConflictDoNothing()
                .returning();
              if (inserted.length > 0) {
                await tx
                  .update(loyaltyAccounts)
                  .set({
                    balancePoints: acct.balancePoints + points,
                    version: acct.version + 1,
                  })
                  .where(eq(loyaltyAccounts.id, acct.id));
              }
            }
          }
        }
      }
    }

    await recordAudit(tx, {
      actorUserId,
      action: isPostDeliveryRemake ? "REMAKE_DELIVERED" : "UNIT_DELIVERED",
      objectType: "order_unit",
      objectId: unit.id,
      requestId,
    });

    return {
      orderUnitId: updatedUnit.id,
      attemptId: updatedAttempt.id,
      status: updatedUnit.status,
      deliveredAt: updatedUnit.deliveredAt?.toISOString() ?? null,
    };
  });
}

async function releaseActiveReservations(
  tx: Parameters<Parameters<ElixirDb["transaction"]>[0]>[0],
  attemptId: string,
  now: Date,
) {
  const activeRes = await tx
    .select()
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.attemptId, attemptId),
        eq(stockReservations.state, "ACTIVE"),
      ),
    )
    .orderBy(asc(stockReservations.lotId));

  for (const res of activeRes) {
    const [lot] = await tx
      .select()
      .from(lots)
      .where(eq(lots.id, res.lotId))
      .for("update");
    if (lot) {
      const nextRes = parseStrictDecimal(lot.reservedQty).minus(
        parseStrictDecimal(res.qty),
      );
      await tx
        .update(lots)
        .set({ reservedQty: (nextRes.isNegative() ? parseStrictDecimal("0") : nextRes).toFixed(6) })
        .where(eq(lots.id, lot.id));
    }
    await tx
      .update(stockReservations)
      .set({ state: "RELEASED", updatedAt: now })
      .where(eq(stockReservations.id, res.id));
  }
}

async function reclassifyWipToLoss(
  tx: Parameters<Parameters<ElixirDb["transaction"]>[0]>[0],
  attemptId: string,
  eventKind: "CANCEL_TO_LOSS" | "REMAKE_LOSS",
  reason: string,
  now: Date,
) {
  const [wipEntry] = await tx
    .select()
    .from(costEntries)
    .where(
      and(
        eq(costEntries.attemptId, attemptId),
        eq(costEntries.eventKind, "WIP_INCURRED"),
        eq(costEntries.classification, "WIP"),
      ),
    )
    .limit(1);

  if (wipEntry && parseStrictDecimal(wipEntry.signedValue).gt(0)) {
    const groupId = crypto.randomUUID();
    const val = parseStrictDecimal(wipEntry.signedValue);
    await tx
      .insert(costEntries)
      .values([
        {
          attemptId,
          stockMovementId: wipEntry.stockMovementId,
          eventKind,
          classification: "WIP",
          signedValue: val.negated().toFixed(6),
          groupId,
          reason,
          occurredAt: now,
        },
        {
          attemptId,
          stockMovementId: wipEntry.stockMovementId,
          eventKind,
          classification: "LOSS",
          signedValue: val.toFixed(6),
          groupId,
          reason,
          occurredAt: now,
        },
      ])
      .onConflictDoNothing();
  }
}

export async function cancelOrderUnit(
  db: ElixirDb,
  unitId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = CancelUnitRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu hủy ly không hợp lệ.");
  }

  return await db.transaction(async (tx) => {
    await consumeApproval(tx, parsed.data.approvalId, "UNIT_CANCEL", unitId);

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, unitId))
      .for("update");
    if (!unit) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ly.");
    }
    if (unit.status === "DELIVERED" || unit.status === "CANCELLED") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Không thể hủy ly đã giao hoặc đã hủy.",
      );
    }

    const attempts = await tx
      .select()
      .from(preparationAttempts)
      .where(eq(preparationAttempts.orderUnitId, unitId))
      .orderBy(desc(preparationAttempts.attemptNo));
    const latest = attempts[0];
    const now = new Date();

    if (latest && latest.state !== "DISCARDED" && latest.state !== "DELIVERED") {
      if (latest.state === "QUEUED") {
        await releaseActiveReservations(tx, latest.id, now);
      } else {
        await reclassifyWipToLoss(
          tx,
          latest.id,
          "CANCEL_TO_LOSS",
          `Hủy ly sau khi bắt đầu pha: ${parsed.data.reason}`,
          now,
        );
      }
      await tx
        .update(preparationAttempts)
        .set({ state: "DISCARDED", version: latest.version + 1 })
        .where(eq(preparationAttempts.id, latest.id));
    }

    await tx
      .update(orderUnits)
      .set({ status: "CANCELLED", version: unit.version + 1 })
      .where(eq(orderUnits.id, unitId));

    await tx.insert(unitEvents).values({
      orderUnitId: unitId,
      eventType: "CANCELLED",
      oldState: unit.status,
      newState: "CANCELLED",
      actorUserId,
      reason: parsed.data.reason,
    });

    await recordAudit(tx, {
      actorUserId,
      action: "UNIT_CANCELLED",
      objectType: "order_unit",
      objectId: unitId,
      reason: parsed.data.reason,
      requestId,
    });

    return { orderUnitId: unitId, status: "CANCELLED" };
  });
}

export async function remakeOrderUnit(
  db: ElixirDb,
  unitId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
) {
  const parsed = RemakeUnitRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu làm lại không hợp lệ.");
  }

  return await db.transaction(async (tx) => {
    await consumeApproval(tx, parsed.data.approvalId, "UNIT_REMAKE", unitId);

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, unitId))
      .for("update");
    if (!unit) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ly.");
    }
    if (unit.status === "CANCELLED" || unit.status === "PENDING") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể làm lại ly đã tiếp nhận.",
      );
    }

    const attempts = await tx
      .select()
      .from(preparationAttempts)
      .where(eq(preparationAttempts.orderUnitId, unitId))
      .orderBy(desc(preparationAttempts.attemptNo));
    const latest = attempts[0];
    const nextAttemptNo = (latest?.attemptNo ?? 0) + 1;
    const now = new Date();

    // BR-17: If undelivered attempt is discarded during remake, release or move WIP->LOSS
    if (
      unit.deliveredAt === null &&
      latest &&
      latest.state !== "DISCARDED" &&
      latest.state !== "DELIVERED"
    ) {
      if (latest.state === "QUEUED") {
        await releaseActiveReservations(tx, latest.id, now);
      } else {
        await reclassifyWipToLoss(
          tx,
          latest.id,
          "REMAKE_LOSS",
          `Hỏng tại quầy trước giao: ${parsed.data.reason}`,
          now,
        );
      }
      await tx
        .update(preparationAttempts)
        .set({ state: "DISCARDED", version: latest.version + 1 })
        .where(eq(preparationAttempts.id, latest.id));
    }

    const [newAttempt] = await tx
      .insert(preparationAttempts)
      .values({
        orderUnitId: unitId,
        attemptNo: nextAttemptNo,
        kind: "REMAKE",
        state: "QUEUED",
        acceptedAt: now,
      })
      .returning();

    if (!newAttempt) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo lượt làm lại.");
    }

    const bom = await tx
      .select()
      .from(unitRecipeComponents)
      .where(eq(unitRecipeComponents.orderUnitId, unitId));

    if (bom.length > 0) {
      await reserveFefoForUnits(tx, [
        {
          attemptId: newAttempt.id,
          components: bom.map((b) => ({
            inventoryItemId: b.inventoryItemId,
            qtyBase: b.qtyBase,
          })),
        },
      ]);
    }

    if (unit.deliveredAt === null) {
      await tx
        .update(orderUnits)
        .set({ status: "QUEUED", version: unit.version + 1 })
        .where(eq(orderUnits.id, unitId));
    }

    await tx.insert(unitEvents).values({
      orderUnitId: unitId,
      eventType: "REMAKE_CREATED",
      oldState: unit.status,
      newState: unit.status,
      actorUserId,
      reason: parsed.data.reason,
    });

    await recordAudit(tx, {
      actorUserId,
      action: "UNIT_REMAKE_CREATED",
      objectType: "order_unit",
      objectId: unitId,
      reason: parsed.data.reason,
      requestId,
      safeChanges: { attemptId: newAttempt.id, attemptNo: nextAttemptNo },
    });

    return {
      orderUnitId: unitId,
      attemptId: newAttempt.id,
      attemptNo: newAttempt.attemptNo,
      kind: newAttempt.kind,
      state: newAttempt.state,
    };
  });
}

export async function listProductAvailability(
  db: ElixirDb,
): Promise<PreparationProductAvailability[]> {
  const rows = await db
    .select({
      id: products.id,
      code: products.code,
      name: products.name,
      temporarilyUnavailable: products.temporarilyUnavailable,
    })
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.sortOrder), asc(products.name));

  return rows;
}

export async function toggleProductOutOfStock(
  db: ElixirDb,
  productId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<PreparationProductAvailability> {
  const parsed = ToggleProductOutOfStockRequestSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Dữ liệu báo hết món không hợp lệ.",
    );
  }

  return await db.transaction(async (tx) => {
    const [product] = await tx
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1)
      .for("update");
    if (!product) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy sản phẩm.");
    }

    const nextValue =
      parsed.data.temporarilyUnavailable ?? !product.temporarilyUnavailable;
    const now = new Date();
    await tx
      .update(products)
      .set({ temporarilyUnavailable: nextValue, updatedAt: now })
      .where(eq(products.id, productId));

    await recordAudit(tx, {
      actorUserId,
      action: nextValue
        ? "PRODUCT_OUT_OF_STOCK"
        : "PRODUCT_BACK_IN_STOCK",
      objectType: "product",
      objectId: productId,
      requestId,
      safeChanges: {
        code: product.code,
        temporarilyUnavailable: nextValue,
      },
    });

    return {
      id: product.id,
      code: product.code,
      name: product.name,
      temporarilyUnavailable: nextValue,
    };
  });
}

const ACTIVE_UNIT_STATUSES = new Set([
  "QUEUED",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
]);

export async function proposeUnitRemake(
  db: ElixirDb,
  unitId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<RemakeUnitProposalResponse> {
  const parsed = RemakeUnitProposalRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Vui lòng nhập lý do đề nghị làm lại (1–240 ký tự).",
    );
  }

  return await db.transaction(async (tx) => {
    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, unitId))
      .limit(1)
      .for("update");
    if (!unit) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ly.");
    }
    if (!ACTIVE_UNIT_STATUSES.has(unit.status)) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể đề nghị làm lại ly đã được tiếp nhận và chưa hủy.",
      );
    }

    const approval = await createPendingApproval(tx, actorUserId, {
      action: "UNIT_REMAKE",
      targetId: unitId,
      expectedVersion: unit.version,
      reason: parsed.data.reason.trim(),
      requestId,
    });

    await tx.insert(unitEvents).values({
      orderUnitId: unitId,
      eventType: "REMAKE_REQUESTED",
      oldState: unit.status,
      newState: unit.status,
      actorUserId,
      reason: parsed.data.reason.trim(),
    });

    return {
      orderUnitId: unitId,
      approvalId: approval.id,
      status: "PENDING",
      message: "Đã gửi đề nghị làm lại tới quản lý để phê duyệt.",
    };
  });
}
