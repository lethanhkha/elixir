import {
  CashEntryRequestSchema,
  CloseShiftRequestSchema,
  OpenShiftRequestSchema,
  type ShiftSummary,
} from "@elixir/contracts";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { cashEntries, shiftMembers, shifts } from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";
import type { DbOrTx } from "../../platform/idempotency.js";

function toShiftSummary(
  shift: typeof shifts.$inferSelect,
  entries: Array<typeof cashEntries.$inferSelect>,
): ShiftSummary {
  const expected = entries.reduce(
    (sum, e) => sum + e.signedAmountVnd,
    0n,
  );
  return {
    id: shift.id,
    registerCode: shift.registerCode,
    state: shift.state,
    openingCashVnd: shift.openingCashVnd.toString(),
    expectedCashVnd: (shift.expectedCashVnd ?? expected).toString(),
    actualCashVnd:
      shift.actualCashVnd !== null ? shift.actualCashVnd.toString() : null,
    varianceVnd:
      shift.varianceVnd !== null ? shift.varianceVnd.toString() : null,
    openedAt: shift.openedAt.toISOString(),
    closedAt: shift.closedAt ? shift.closedAt.toISOString() : null,
    version: shift.version,
    entries: entries.map((e) => ({
      id: e.id,
      kind: e.kind,
      signedAmountVnd: e.signedAmountVnd.toString(),
      paymentIntentId: e.paymentIntentId,
      reason: e.reason,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

export async function getActiveOpenShiftRow(db: DbOrTx) {
  const [row] = await db
    .select()
    .from(shifts)
    .where(inArray(shifts.state, ["OPEN", "CLOSING"]))
    .orderBy(desc(shifts.openedAt))
    .limit(1);
  return row ?? null;
}

export async function getActiveShiftSummary(
  db: ElixirDb,
): Promise<ShiftSummary | null> {
  const shift = await getActiveOpenShiftRow(db);
  if (!shift) return null;
  const entries = await db
    .select()
    .from(cashEntries)
    .where(eq(cashEntries.shiftId, shift.id))
    .orderBy(asc(cashEntries.createdAt));
  return toShiftSummary(shift, entries);
}

export async function listShifts(db: ElixirDb): Promise<ShiftSummary[]> {
  const rows = await db
    .select()
    .from(shifts)
    .orderBy(desc(shifts.openedAt))
    .limit(20);
  const result: ShiftSummary[] = [];
  for (const row of rows) {
    const entries = await db
      .select()
      .from(cashEntries)
      .where(eq(cashEntries.shiftId, row.id))
      .orderBy(asc(cashEntries.createdAt));
    result.push(toShiftSummary(row, entries));
  }
  return result;
}

export async function openShift(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ShiftSummary> {
  const parsed = OpenShiftRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu mở ca không hợp lệ.");
  }
  const openingCashVnd = BigInt(parsed.data.openingCashVnd);
  const registerCode = parsed.data.registerCode;

  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(shifts)
        .where(
          and(
            eq(shifts.registerCode, registerCode),
            inArray(shifts.state, ["OPEN", "CLOSING"]),
          ),
        )
        .limit(1);

      if (existing) {
        throw new AppError(
          409,
          "SHIFT_ALREADY_OPEN",
          "Quầy đang có ca mở, vui lòng đóng ca hiện tại trước.",
        );
      }

      const [shift] = await tx
        .insert(shifts)
        .values({
          registerCode,
          openingCashVnd,
          state: "OPEN",
          openedBy: actorUserId,
        })
        .returning();

      if (!shift) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo ca làm việc.");
      }

      await tx.insert(shiftMembers).values({
        shiftId: shift.id,
        userId: actorUserId,
      });

      const [openingEntry] = await tx
        .insert(cashEntries)
        .values({
          shiftId: shift.id,
          kind: "OPENING",
          signedAmountVnd: openingCashVnd,
          reason: "Tiền đầu ca",
          actorUserId,
        })
        .returning();

      if (!openingEntry) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể ghi sổ đầu ca.");
      }

      await recordAudit(tx, {
        actorUserId,
        action: "SHIFT_OPENED",
        objectType: "shift",
        objectId: shift.id,
        requestId,
        safeChanges: {
          registerCode,
          openingCashVnd: openingCashVnd.toString(),
        },
      });

      return toShiftSummary(shift, [openingEntry]);
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "SHIFT_ALREADY_OPEN",
        "Quầy đang có ca mở, vui lòng đóng ca hiện tại trước.",
      );
    }
    throw err;
  }
}

export async function addShiftCashEntry(
  db: ElixirDb,
  shiftId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ShiftSummary> {
  const parsed = CashEntryRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Số tiền hoặc lý do thu/chi không hợp lệ.",
    );
  }
  const amount = BigInt(parsed.data.amountVnd);
  const signedAmount =
    parsed.data.kind === "OTHER_IN" ? amount : -amount;

  return await db.transaction(async (tx) => {
    const locked = await tx.execute(
      sql`SELECT * FROM shifts WHERE id = ${shiftId} FOR UPDATE`,
    );
    if (locked.rows.length === 0) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ca làm việc.");
    }
    const [shift] = await tx
      .select()
      .from(shifts)
      .where(eq(shifts.id, shiftId));
    if (!shift || shift.state !== "OPEN") {
      throw new AppError(
        409,
        "SHIFT_NOT_OPEN",
        "Chỉ có thể ghi thu/chi khi ca đang mở.",
      );
    }

    await tx.insert(cashEntries).values({
      shiftId,
      kind: parsed.data.kind,
      signedAmountVnd: signedAmount,
      reason: parsed.data.reason,
      actorUserId,
    });

    await recordAudit(tx, {
      actorUserId,
      action: "SHIFT_CASH_ENTRY",
      objectType: "shift",
      objectId: shiftId,
      reason: parsed.data.reason,
      requestId,
      safeChanges: {
        kind: parsed.data.kind,
        signedAmountVnd: signedAmount.toString(),
      },
    });

    const entries = await tx
      .select()
      .from(cashEntries)
      .where(eq(cashEntries.shiftId, shiftId))
      .orderBy(asc(cashEntries.createdAt));

    return toShiftSummary(shift, entries);
  });
}

export async function closeShift(
  db: ElixirDb,
  shiftId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<ShiftSummary> {
  const parsed = CloseShiftRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu đóng ca không hợp lệ.");
  }
  const actualCashVnd = BigInt(parsed.data.actualCashVnd);

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM shifts WHERE id = ${shiftId} FOR UPDATE`,
    );
    const [shift] = await tx
      .select()
      .from(shifts)
      .where(eq(shifts.id, shiftId));

    if (!shift) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy ca làm việc.");
    }
    if (shift.version !== parsed.data.expectedVersion) {
      throw new AppError(
        409,
        "VERSION_CONFLICT",
        "Thông tin ca đã thay đổi, vui lòng tải lại trước khi đóng ca.",
      );
    }
    if (shift.state !== "OPEN") {
      throw new AppError(409, "INVALID_TRANSITION", "Ca làm việc đã đóng.");
    }

    const entries = await tx
      .select()
      .from(cashEntries)
      .where(eq(cashEntries.shiftId, shiftId))
      .orderBy(asc(cashEntries.createdAt));

    const expectedCashVnd = entries.reduce(
      (sum, e) => sum + e.signedAmountVnd,
      0n,
    );
    const varianceVnd = actualCashVnd - expectedCashVnd;

    const [updated] = await tx
      .update(shifts)
      .set({
        state: "CLOSED",
        actualCashVnd,
        expectedCashVnd,
        varianceVnd,
        closeReason: parsed.data.reason ?? null,
        closedBy: actorUserId,
        closedAt: new Date(),
        version: shift.version + 1,
      })
      .where(eq(shifts.id, shiftId))
      .returning();

    if (!updated) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật ca làm việc.");
    }

    await recordAudit(tx, {
      actorUserId,
      action: "SHIFT_CLOSED",
      objectType: "shift",
      objectId: shiftId,
      reason: parsed.data.reason ?? null,
      requestId,
      safeChanges: {
        expectedCashVnd: expectedCashVnd.toString(),
        actualCashVnd: actualCashVnd.toString(),
        varianceVnd: varianceVnd.toString(),
      },
    });

    return toShiftSummary(updated, entries);
  });
}
