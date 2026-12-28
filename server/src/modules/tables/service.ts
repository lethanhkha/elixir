import {
  CloseTableSessionRequestSchema,
  MoveTableSessionRequestSchema,
  OpenTableSessionRequestSchema,
  type TableWithSession,
  TransferTableSessionRequestSchema,
  type TransferTableSessionResponse,
} from "@elixir/contracts";
import { and, asc, eq, gte, isNull, ne } from "drizzle-orm";
import {
  diningTables,
  orders,
  tableSessionEvents,
  tableSessions,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";

export async function getPublicTableByQr(db: ElixirDb, qrPublicId: string) {
  const [table] = await db
    .select({ code: diningTables.code, label: diningTables.label })
    .from(diningTables)
    .where(
      and(
        eq(diningTables.qrPublicId, qrPublicId),
        eq(diningTables.active, true),
      ),
    )
    .limit(1);
  if (!table) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy bàn.");
  }
  return table;
}

export async function listTablesWithSessions(
  db: ElixirDb,
): Promise<TableWithSession[]> {
  const tables = await db
    .select()
    .from(diningTables)
    .where(eq(diningTables.active, true))
    .orderBy(asc(diningTables.code));

  const openSessions = await db
    .select()
    .from(tableSessions)
    .where(isNull(tableSessions.closedAt));

  const sessByTable = new Map(openSessions.map((s) => [s.tableId, s]));

  return tables.map((t) => {
    const s = sessByTable.get(t.id);
    return {
      id: t.id,
      code: t.code,
      label: t.label,
      qrPublicId: t.qrPublicId,
      active: t.active,
      openSession: s
        ? {
            id: s.id,
            openedAt: s.openedAt.toISOString(),
            version: s.version,
          }
        : null,
    };
  });
}

export async function openTableSession(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
) {
  const parsed = OpenTableSessionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Mã bàn không hợp lệ.");
  }

  try {
    return await db.transaction(async (tx) => {
      const [table] = await tx
        .select()
        .from(diningTables)
        .where(
          and(
            eq(diningTables.id, parsed.data.tableId),
            eq(diningTables.active, true),
          ),
        )
        .limit(1);
      if (!table) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy bàn.");
      }

      const [session] = await tx
        .insert(tableSessions)
        .values({
          tableId: table.id,
          openedBy: actorUserId,
        })
        .returning();

      if (!session) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể mở phiên bàn.");
      }

      await tx.insert(tableSessionEvents).values({
        sessionId: session.id,
        eventType: "OPEN",
        toTableId: table.id,
        actorUserId,
      });

      return {
        id: session.id,
        tableId: session.tableId,
        openedAt: session.openedAt.toISOString(),
        version: session.version,
      };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "TABLE_OCCUPIED",
        "Bàn này hiện đang có khách.",
      );
    }
    throw err;
  }
}

export async function moveTableSession(
  db: ElixirDb,
  sessionId: string,
  actorUserId: string,
  rawInput: unknown,
) {
  const parsed = MoveTableSessionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu chuyển bàn không hợp lệ.");
  }

  try {
    return await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(tableSessions)
        .where(eq(tableSessions.id, sessionId))
        .for("update");
      if (!session || session.closedAt !== null) {
        throw new AppError(404, "NOT_FOUND", "Phiên bàn không còn mở.");
      }
      if (session.version !== parsed.data.expectedVersion) {
        throw new AppError(409, "VERSION_CONFLICT", "Phiên bàn đã thay đổi.");
      }

      const [destTable] = await tx
        .select()
        .from(diningTables)
        .where(
          and(
            eq(diningTables.id, parsed.data.toTableId),
            eq(diningTables.active, true),
          ),
        )
        .limit(1);
      if (!destTable) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy bàn đích.");
      }

      const [occupied] = await tx
        .select()
        .from(tableSessions)
        .where(
          and(
            eq(tableSessions.tableId, destTable.id),
            isNull(tableSessions.closedAt),
          ),
        )
        .limit(1);
      if (occupied) {
        throw new AppError(409, "TABLE_OCCUPIED", "Bàn đích đang có khách.");
      }

      const [updated] = await tx
        .update(tableSessions)
        .set({ tableId: destTable.id, version: session.version + 1 })
        .where(eq(tableSessions.id, sessionId))
        .returning();

      await tx.insert(tableSessionEvents).values({
        sessionId,
        eventType: "MOVE",
        fromTableId: session.tableId,
        toTableId: destTable.id,
        actorUserId,
      });

      return {
        id: updated!.id,
        tableId: updated!.tableId,
        version: updated!.version,
      };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "TABLE_OCCUPIED", "Bàn đích đang có khách.");
    }
    throw err;
  }
}

export async function transferTableSession(
  db: ElixirDb,
  sessionId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId?: string,
): Promise<TransferTableSessionResponse> {
  const parsed = TransferTableSessionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Dữ liệu chuyển bàn không hợp lệ.",
    );
  }

  try {
    return await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(tableSessions)
        .where(eq(tableSessions.id, sessionId))
        .for("update");
      if (!session || session.closedAt !== null) {
        throw new AppError(404, "NOT_FOUND", "Phiên bàn không còn mở.");
      }

      const previousTableId = session.tableId;
      if (parsed.data.targetTableId === previousTableId) {
        throw new AppError(
          409,
          "INVALID_TRANSITION",
          "Bàn đích phải khác bàn hiện tại.",
        );
      }

      const [targetTable] = await tx
        .select()
        .from(diningTables)
        .where(
          and(
            eq(diningTables.id, parsed.data.targetTableId),
            eq(diningTables.active, true),
          ),
        )
        .limit(1);
      if (!targetTable) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy bàn đích.");
      }

      const [occupied] = await tx
        .select({ id: tableSessions.id })
        .from(tableSessions)
        .where(
          and(
            eq(tableSessions.tableId, targetTable.id),
            isNull(tableSessions.closedAt),
          ),
        )
        .limit(1);
      if (occupied) {
        throw new AppError(409, "TABLE_OCCUPIED", "Bàn đích đang có khách.");
      }

      const now = new Date();
      const [updated] = await tx
        .update(tableSessions)
        .set({ tableId: targetTable.id, version: session.version + 1 })
        .where(eq(tableSessions.id, sessionId))
        .returning();
      if (!updated) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể chuyển bàn.");
      }

      // Move every open order created during this table session to the new table.
      const openOrders = await tx
        .select({ id: orders.id, version: orders.version })
        .from(orders)
        .where(
          and(
            eq(orders.tableId, previousTableId),
            gte(orders.createdAt, session.openedAt),
            ne(orders.admissionStatus, "REJECTED"),
          ),
        )
        .orderBy(asc(orders.createdAt))
        .for("update");

      const movedOrderIds: string[] = [];
      for (const order of openOrders) {
        await tx
          .update(orders)
          .set({
            tableId: targetTable.id,
            version: order.version + 1,
            updatedAt: now,
          })
          .where(eq(orders.id, order.id));
        movedOrderIds.push(order.id);
      }

      await tx.insert(tableSessionEvents).values({
        sessionId,
        eventType: "MOVE",
        fromTableId: previousTableId,
        toTableId: targetTable.id,
        actorUserId,
      });

      await recordAudit(tx, {
        actorUserId,
        action: "TABLE_SESSION_TRANSFERRED",
        objectType: "table_session",
        objectId: sessionId,
        reason: parsed.data.note?.trim() || undefined,
        requestId: requestId ?? "system",
        safeChanges: {
          fromTableId: previousTableId,
          toTableId: targetTable.id,
          movedOrderIds,
        },
      });

      return {
        id: updated.id,
        tableId: updated.tableId,
        previousTableId,
        version: updated.version,
        movedOrderIds,
      };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "TABLE_OCCUPIED", "Bàn đích đang có khách.");
    }
    throw err;
  }
}

export async function closeTableSession(
  db: ElixirDb,
  sessionId: string,
  actorUserId: string,
  rawInput: unknown,
) {
  const parsed = CloseTableSessionRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Thiếu expectedVersion.");
  }

  return await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(tableSessions)
      .where(eq(tableSessions.id, sessionId))
      .for("update");
    if (!session || session.closedAt !== null) {
      throw new AppError(409, "INVALID_TRANSITION", "Phiên bàn đã đóng.");
    }
    if (session.version !== parsed.data.expectedVersion) {
      throw new AppError(409, "VERSION_CONFLICT", "Phiên bàn đã thay đổi.");
    }

    const now = new Date();
    const [updated] = await tx
      .update(tableSessions)
      .set({ closedAt: now, version: session.version + 1 })
      .where(eq(tableSessions.id, sessionId))
      .returning();

    await tx.insert(tableSessionEvents).values({
      sessionId,
      eventType: "CLOSE",
      fromTableId: session.tableId,
      actorUserId,
      occurredAt: now,
    });

    return {
      id: updated!.id,
      closedAt: updated!.closedAt!.toISOString(),
      version: updated!.version,
    };
  });
}
