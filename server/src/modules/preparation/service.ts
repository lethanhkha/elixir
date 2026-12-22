import {
  AttemptTransitionRequestSchema,
  DeliverUnitRequestSchema,
  type PreparationQueueItem,
} from "@elixir/contracts";
import { assertValidAttemptTransition } from "@elixir/domain";
import { asc, eq, inArray, sql } from "drizzle-orm";
import {
  orderUnits,
  orders,
  preparationAttempts,
  unitEvents,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";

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

    const now = new Date();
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

    const [unit] = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.id, attempt.orderUnitId))
      .limit(1);

    if (unit) {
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

    const [updatedUnit] = await tx
      .update(orderUnits)
      .set({
        status: "DELIVERED",
        deliveredAt: now,
        servingAttemptId: attempt.id,
        version: unit.version + 1,
      })
      .where(eq(orderUnits.id, unit.id))
      .returning();

    if (!updatedAttempt || !updatedUnit) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật giao ly.");
    }

    await tx.insert(unitEvents).values({
      orderUnitId: unit.id,
      eventType: "DELIVERED",
      oldState: unit.status,
      newState: "DELIVERED",
      actorUserId,
    });

    await recordAudit(tx, {
      actorUserId,
      action: "UNIT_DELIVERED",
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
