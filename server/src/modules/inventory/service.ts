import crypto from "node:crypto";
import {
  CreateGoodsReceiptRequestSchema,
  type GoodsReceiptResponse,
  type InventoryItemSummary,
  type LotSummary,
} from "@elixir/contracts";
import {
  allocateFefoLots,
  calculateConsumptionValue,
  type FefoLotCandidate,
  parseStrictDecimal,
} from "@elixir/domain";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  costEntries,
  goodsReceiptLines,
  goodsReceipts,
  inventoryItems,
  lots,
  stockDocuments,
  stockMovements,
  stockReservations,
  suppliers,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import { type DbOrTx, withIdempotency } from "../../platform/idempotency.js";

function toFefoCandidate(lot: typeof lots.$inferSelect): FefoLotCandidate {
  return {
    id: lot.id,
    code: lot.code,
    remainingQty: lot.remainingQty,
    reservedQty: lot.reservedQty,
    remainingValue: lot.remainingValue,
    expiresAt: lot.expiresAt ? lot.expiresAt.toISOString() : null,
    receivedAt: lot.receivedAt.toISOString(),
    state: lot.state,
  };
}

export async function listInventoryItems(
  db: DbOrTx,
): Promise<InventoryItemSummary[]> {
  const items = await db
    .select()
    .from(inventoryItems)
    .orderBy(asc(inventoryItems.sku));
  const allLots = await db.select().from(lots);

  return items.map((item) => {
    const itemLots = allLots.filter((l) => l.itemId === item.id);
    let totalRem = parseStrictDecimal("0");
    let totalRes = parseStrictDecimal("0");
    let totalVal = parseStrictDecimal("0");
    for (const l of itemLots) {
      totalRem = totalRem.plus(parseStrictDecimal(l.remainingQty));
      totalRes = totalRes.plus(parseStrictDecimal(l.reservedQty));
      totalVal = totalVal.plus(parseStrictDecimal(l.remainingValue));
    }
    const avail = totalRem.minus(totalRes);
    const threshold = parseStrictDecimal(item.lowStockThreshold);

    return {
      id: item.id,
      sku: item.sku,
      name: item.name,
      baseUnit: item.baseUnit,
      kind: item.kind,
      lowStockThreshold: item.lowStockThreshold,
      totalRemainingQty: totalRem.toFixed(6),
      totalReservedQty: totalRes.toFixed(6),
      totalAvailableQty: avail.toFixed(6),
      totalRemainingValue: totalVal.toFixed(6),
      isLowStock: avail.lte(threshold),
    };
  });
}

export async function listInventoryLots(db: DbOrTx): Promise<LotSummary[]> {
  const nowMs = Date.now();
  const rows = await db
    .select({
      lot: lots,
      sku: inventoryItems.sku,
      name: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(lots)
    .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
    .orderBy(
      asc(inventoryItems.sku),
      sql`${lots.expiresAt} ASC NULLS LAST`,
      asc(lots.receivedAt),
      asc(lots.id),
    );

  return rows.map(({ lot, sku, name, baseUnit }) => {
    const avail = parseStrictDecimal(lot.remainingQty).minus(
      parseStrictDecimal(lot.reservedQty),
    );
    const isExpired =
      lot.expiresAt !== null && lot.expiresAt.getTime() <= nowMs;
    return {
      id: lot.id,
      code: lot.code,
      itemId: lot.itemId,
      itemSku: sku,
      itemName: name,
      baseUnit,
      receivedAt: lot.receivedAt.toISOString(),
      expiresAt: lot.expiresAt ? lot.expiresAt.toISOString() : null,
      initialQty: lot.initialQty,
      remainingQty: lot.remainingQty,
      reservedQty: lot.reservedQty,
      availableQty: avail.toFixed(6),
      remainingValue: lot.remainingValue,
      state: lot.state,
      isExpired,
    };
  });
}

export async function createGoodsReceipt(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: GoodsReceiptResponse }> {
  const parsed = CreateGoodsReceiptRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu phiếu nhập kho không hợp lệ.");
  }
  const input = parsed.data;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: "POST:/api/v1/inventory/receipts",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        const itemIds = Array.from(
          new Set(input.lines.map((l) => l.itemId)),
        ).sort();
        // Lock inventory items in ascending ID order per transactions.md
        const lockedItems = await tx
          .select()
          .from(inventoryItems)
          .where(inArray(inventoryItems.id, itemIds))
          .orderBy(asc(inventoryItems.id))
          .for("update");

        if (lockedItems.length !== itemIds.length) {
          throw new AppError(
            422,
            "INVALID_INPUT",
            "Một hoặc nhiều nguyên liệu không tồn tại.",
          );
        }

        let supplierId: string | null = null;
        if (input.supplierName?.trim()) {
          const code = `SUP-${crypto
            .createHash("sha256")
            .update(input.supplierName.trim().toLowerCase())
            .digest("hex")
            .slice(0, 8)
            .toUpperCase()}`;
          await tx
            .insert(suppliers)
            .values({
              code,
              displayName: input.supplierName.trim(),
            })
            .onConflictDoNothing();
          const [sup] = await tx
            .select()
            .from(suppliers)
            .where(eq(suppliers.code, code))
            .limit(1);
          supplierId = sup?.id ?? null;
        }

        const now = new Date();
        const docCode = `DOC-RCP-${Date.now()}-${crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase()}`;

        const [doc] = await tx
          .insert(stockDocuments)
          .values({
            code: docCode,
            type: "RECEIPT",
            state: "POSTED",
            note: input.note?.trim() || "Nhập kho",
            postedAt: now,
          })
          .returning();

        if (!doc) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo chứng từ kho.");
        }

        const [receipt] = await tx
          .insert(goodsReceipts)
          .values({
            supplierId,
            source: input.source,
            stockDocumentId: doc.id,
            note: input.note?.trim() || null,
            receivedBy: actorUserId,
            receivedAt: now,
          })
          .returning();

        if (!receipt) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo phiếu nhập.");
        }

        const lotsCreated: GoodsReceiptResponse["lotsCreated"] = [];

        for (let i = 0; i < input.lines.length; i++) {
          const line = input.lines[i]!;
          const qtyDec = parseStrictDecimal(line.qtyBase);
          const valDec = parseStrictDecimal(line.totalValue);
          if (qtyDec.lte(0)) {
            throw new AppError(
              422,
              "INVALID_INPUT",
              "Số lượng nhập phải lớn hơn 0.",
            );
          }

          const lotCode =
            line.lotCode?.trim() ||
            `LOT-RCP-${Date.now()}-${i + 1}-${crypto
              .randomBytes(2)
              .toString("hex")
              .toUpperCase()}`;

          const [lot] = await tx
            .insert(lots)
            .values({
              code: lotCode,
              itemId: line.itemId,
              receivedAt: now,
              expiresAt: line.expiresAt ? new Date(line.expiresAt) : null,
              initialQty: qtyDec.toFixed(6),
              initialValue: valDec.toFixed(6),
              remainingQty: qtyDec.toFixed(6),
              remainingValue: valDec.toFixed(6),
              reservedQty: "0.000000",
              state: "AVAILABLE",
            })
            .returning();

          if (!lot) {
            throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo lô tồn.");
          }

          await tx.insert(goodsReceiptLines).values({
            receiptId: receipt.id,
            itemId: line.itemId,
            lotId: lot.id,
            qtyBase: qtyDec.toFixed(6),
            totalValue: valDec.toFixed(6),
            expiresAt: line.expiresAt ? new Date(line.expiresAt) : null,
          });

          await tx.insert(stockMovements).values({
            documentId: doc.id,
            lotId: lot.id,
            lineNo: i + 1,
            qtyDelta: qtyDec.toFixed(6),
            valueDelta: valDec.toFixed(6),
            occurredAt: now,
          });

          lotsCreated.push({
            lotId: lot.id,
            code: lot.code,
            itemId: line.itemId,
            qtyBase: qtyDec.toFixed(6),
            totalValue: valDec.toFixed(6),
          });
        }

        await recordAudit(tx, {
          actorUserId,
          action: "GOODS_RECEIPT_POSTED",
          objectType: "goods_receipt",
          objectId: receipt.id,
          requestId,
          safeChanges: {
            documentCode: doc.code,
            lotCount: lotsCreated.length,
          },
        });

        return {
          status: 201,
          body: {
            receiptId: receipt.id,
            documentCode: doc.code,
            receivedAt: receipt.receivedAt.toISOString(),
            lotsCreated,
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export interface AttemptReservationInput {
  attemptId: string;
  components: Array<{ inventoryItemId: string; qtyBase: string }>;
}

/**
 * Reserve stock via FEFO for all units in an accepted batch.
 * Locks inventory_items ascending, then lots ascending to avoid deadlocks.
 */
export async function reserveFefoForUnits(
  tx: DbOrTx,
  inputs: readonly AttemptReservationInput[],
): Promise<void> {
  const itemIds = Array.from(
    new Set(
      inputs.flatMap((u) => u.components.map((c) => c.inventoryItemId)),
    ),
  ).sort();

  if (itemIds.length === 0) {
    return;
  }

  // Serialize stock allocation per inventory item in ascending ID order
  await tx
    .select({ id: inventoryItems.id })
    .from(inventoryItems)
    .where(inArray(inventoryItems.id, itemIds))
    .orderBy(asc(inventoryItems.id))
    .for("update");

  // Lock all AVAILABLE lots for those items in ascending ID order
  const lockedLots = await tx
    .select()
    .from(lots)
    .where(
      and(inArray(lots.itemId, itemIds), eq(lots.state, "AVAILABLE")),
    )
    .orderBy(asc(lots.id))
    .for("update");

  const lotMap = new Map<string, FefoLotCandidate>();
  const lotsByItem = new Map<string, FefoLotCandidate[]>();
  for (const row of lockedLots) {
    const candidate = toFefoCandidate(row);
    lotMap.set(row.id, candidate);
    const list = lotsByItem.get(row.itemId) ?? [];
    list.push(candidate);
    lotsByItem.set(row.itemId, list);
  }

  const nowMs = Date.now();
  const reservedDeltaByLot = new Map<string, string>();

  for (const unit of inputs) {
    for (const comp of unit.components) {
      const candidates = lotsByItem.get(comp.inventoryItemId) ?? [];
      let allocations;
      try {
        allocations = allocateFefoLots(candidates, comp.qtyBase, nowMs);
      } catch {
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          "Hiện chưa đủ nguyên liệu để tiếp nhận toàn bộ đơn.",
        );
      }

      for (const alloc of allocations) {
        const candidate = lotMap.get(alloc.lotId)!;
        const newReserved = parseStrictDecimal(candidate.reservedQty)
          .plus(parseStrictDecimal(alloc.qty))
          .toFixed(6);
        candidate.reservedQty = newReserved;

        const prevDelta = reservedDeltaByLot.get(alloc.lotId) ?? "0";
        reservedDeltaByLot.set(
          alloc.lotId,
          parseStrictDecimal(prevDelta)
            .plus(parseStrictDecimal(alloc.qty))
            .toFixed(6),
        );

        await tx.insert(stockReservations).values({
          attemptId: unit.attemptId,
          lotId: alloc.lotId,
          qty: alloc.qty,
          state: "ACTIVE",
        });
      }
    }
  }

  const now = new Date();
  for (const [lotId, _delta] of reservedDeltaByLot.entries()) {
    const finalReserved = lotMap.get(lotId)!.reservedQty;
    await tx
      .update(lots)
      .set({ reservedQty: finalReserved })
      .where(eq(lots.id, lotId));
    void now;
  }
}

/**
 * Consume active reservations when a preparation attempt starts (TX-02).
 * Records POSTED CONSUMPTION document, negative stock_movements, and +WIP cost_entry.
 */
export async function consumeReservationsForAttempt(
  tx: DbOrTx,
  attemptId: string,
  actorUserId: string,
  requestId: string,
  options: { isPostDeliveryRemake?: boolean } = {},
): Promise<{ totalCost: string }> {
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

  if (activeRes.length === 0) {
    return { totalCost: "0.000000" };
  }

  const resLotIds = Array.from(new Set(activeRes.map((r) => r.lotId)));
  const resLots = await tx
    .select({ id: lots.id, itemId: lots.itemId })
    .from(lots)
    .where(inArray(lots.id, resLotIds));

  const itemIds = Array.from(new Set(resLots.map((l) => l.itemId))).sort();

  // Lock inventory items ascending, then lots ascending
  await tx
    .select({ id: inventoryItems.id })
    .from(inventoryItems)
    .where(inArray(inventoryItems.id, itemIds))
    .orderBy(asc(inventoryItems.id))
    .for("update");

  const lockedLots = await tx
    .select()
    .from(lots)
    .where(inArray(lots.itemId, itemIds))
    .orderBy(asc(lots.id))
    .for("update");

  const lotById = new Map(lockedLots.map((l) => [l.id, l]));
  const now = new Date();
  const nowMs = now.getTime();

  const docCode = `DOC-CON-${Date.now()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const [doc] = await tx
    .insert(stockDocuments)
    .values({
      code: docCode,
      type: "CONSUMPTION",
      state: "POSTED",
      note: `Xuất pha chế attempt ${attemptId.slice(0, 8)}`,
      postedAt: now,
    })
    .returning();

  if (!doc) {
    throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo chứng từ xuất kho.");
  }

  let totalCostDec = parseStrictDecimal("0");
  let lineNo = 1;
  let lastMovementId: string | null = null;

  for (const res of activeRes) {
    const lot = lotById.get(res.lotId);
    if (!lot) {
      throw new AppError(409, "INSUFFICIENT_STOCK", "Không tìm thấy lô giữ kho.");
    }
    const isExpired =
      lot.expiresAt !== null && lot.expiresAt.getTime() <= nowMs;
    if (lot.state !== "AVAILABLE" || isExpired) {
      throw new AppError(
        409,
        "LOT_EXPIRED",
        `Lô nguyên liệu ${lot.code} đã hết hạn hoặc bị khóa.`,
      );
    }

    const consumeQty = parseStrictDecimal(res.qty);
    const remQty = parseStrictDecimal(lot.remainingQty);
    const resQty = parseStrictDecimal(lot.reservedQty);
    const remVal = parseStrictDecimal(lot.remainingValue);

    const valueStr = calculateConsumptionValue(
      lot.remainingQty,
      lot.remainingValue,
      res.qty,
    );
    const valueDec = parseStrictDecimal(valueStr);

    const newRemQty = remQty.minus(consumeQty).toFixed(6);
    const newResQty = resQty.minus(consumeQty).toFixed(6);
    const newRemVal = remVal.minus(valueDec).toFixed(6);

    await tx
      .update(lots)
      .set({
        remainingQty: newRemQty,
        reservedQty: newResQty,
        remainingValue: newRemVal,
      })
      .where(eq(lots.id, lot.id));

    // Update in-memory snapshot for subsequent lines on same lot
    lot.remainingQty = newRemQty;
    lot.reservedQty = newResQty;
    lot.remainingValue = newRemVal;

    await tx
      .update(stockReservations)
      .set({ state: "CONSUMED", updatedAt: now })
      .where(eq(stockReservations.id, res.id));

    const [mov] = await tx
      .insert(stockMovements)
      .values({
        documentId: doc.id,
        lotId: lot.id,
        lineNo,
        preparationAttemptId: attemptId,
        qtyDelta: consumeQty.negated().toFixed(6),
        valueDelta: valueDec.negated().toFixed(6),
        occurredAt: now,
      })
      .returning();

    lastMovementId = mov?.id ?? lastMovementId;
    lineNo += 1;
    totalCostDec = totalCostDec.plus(valueDec);
  }

  const totalCost = totalCostDec.toFixed(6);
  if (totalCostDec.gt(0)) {
    if (options.isPostDeliveryRemake) {
      await tx.insert(costEntries).values({
        attemptId,
        stockMovementId: lastMovementId,
        eventKind: "REMAKE_LOSS",
        classification: "LOSS",
        signedValue: totalCost,
        groupId: crypto.randomUUID(),
        reason: "Tổn thất nguyên liệu làm lại sau khi đã giao ly",
        occurredAt: now,
      });
    } else {
      await tx.insert(costEntries).values({
        attemptId,
        stockMovementId: lastMovementId,
        eventKind: "WIP_INCURRED",
        classification: "WIP",
        signedValue: totalCost,
        groupId: crypto.randomUUID(),
        reason: "Chi phí nguyên liệu bắt đầu pha chế",
        occurredAt: now,
      });
    }
  }

  await recordAudit(tx, {
    actorUserId,
    action: "STOCK_CONSUMED_FOR_ATTEMPT",
    objectType: "preparation_attempt",
    objectId: attemptId,
    requestId,
    safeChanges: {
      documentCode: doc.code,
      totalCost,
    },
  });

  return { totalCost };
}
