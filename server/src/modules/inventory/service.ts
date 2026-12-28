import crypto from "node:crypto";
import {
  CreateGoodsReceiptRequestSchema,
  InventoryItemCreateSchema,
  InventoryItemUpdateSchema,
  SupplierCreateSchema,
  SupplierUpdateSchema,
  type GoodsReceiptDetail,
  type GoodsReceiptListItem,
  type GoodsReceiptResponse,
  type InventoryItemDetail,
  type InventoryItemSummary,
  type LotSummary,
  type SupplierDetail,
  type SupplierDto,
} from "@elixir/contracts";
import {
  allocateFefoLots,
  calculateConsumptionValue,
  type FefoLotCandidate,
  parseStrictDecimal,
} from "@elixir/domain";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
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
  users,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";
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
      perishable: item.perishable,
      active: item.active,
      version: item.version,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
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

export async function listGoodsReceipts(
  db: DbOrTx,
): Promise<GoodsReceiptListItem[]> {
  const rows = await db
    .select({
      receipt: goodsReceipts,
      documentCode: stockDocuments.code,
      supplierName: suppliers.displayName,
      receivedByName: users.displayName,
    })
    .from(goodsReceipts)
    .innerJoin(
      stockDocuments,
      eq(goodsReceipts.stockDocumentId, stockDocuments.id),
    )
    .leftJoin(suppliers, eq(goodsReceipts.supplierId, suppliers.id))
    .innerJoin(users, eq(goodsReceipts.receivedBy, users.id))
    .orderBy(desc(goodsReceipts.receivedAt))
    .limit(50);

  if (rows.length === 0) return [];
  const receiptIds = rows.map((r) => r.receipt.id);
  const lineRows = await db
    .select({
      receiptId: goodsReceiptLines.receiptId,
      qtyBase: goodsReceiptLines.qtyBase,
      totalValue: goodsReceiptLines.totalValue,
    })
    .from(goodsReceiptLines)
    .where(inArray(goodsReceiptLines.receiptId, receiptIds));

  const summaryByReceipt = new Map<
    string,
    { count: number; qty: ReturnType<typeof parseStrictDecimal>; value: ReturnType<typeof parseStrictDecimal> }
  >();
  for (const line of lineRows) {
    const current = summaryByReceipt.get(line.receiptId) ?? {
      count: 0,
      qty: parseStrictDecimal("0"),
      value: parseStrictDecimal("0"),
    };
    current.count += 1;
    current.qty = current.qty.plus(parseStrictDecimal(line.qtyBase));
    current.value = current.value.plus(parseStrictDecimal(line.totalValue));
    summaryByReceipt.set(line.receiptId, current);
  }

  return rows.map(({ receipt, documentCode, supplierName, receivedByName }) => {
    const summary = summaryByReceipt.get(receipt.id);
    return {
      id: receipt.id,
      documentId: receipt.stockDocumentId,
      documentCode,
      source: receipt.source,
      supplierId: receipt.supplierId,
      supplierName,
      note: receipt.note,
      receivedByName,
      receivedAt: receipt.receivedAt.toISOString(),
      lineCount: summary?.count ?? 0,
      totalQty: (summary?.qty ?? parseStrictDecimal("0")).toFixed(6),
      totalValue: (summary?.value ?? parseStrictDecimal("0")).toFixed(6),
    };
  });
}

export async function getGoodsReceiptDetail(
  db: DbOrTx,
  receiptId: string,
): Promise<GoodsReceiptDetail> {
  const [row] = await db
    .select({
      receipt: goodsReceipts,
      documentCode: stockDocuments.code,
      supplierName: suppliers.displayName,
      receivedByName: users.displayName,
    })
    .from(goodsReceipts)
    .innerJoin(
      stockDocuments,
      eq(goodsReceipts.stockDocumentId, stockDocuments.id),
    )
    .leftJoin(suppliers, eq(goodsReceipts.supplierId, suppliers.id))
    .innerJoin(users, eq(goodsReceipts.receivedBy, users.id))
    .where(eq(goodsReceipts.id, receiptId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiếu nhập kho.");
  }

  const lineRows = await db
    .select({
      line: goodsReceiptLines,
      lotCode: lots.code,
      itemSku: inventoryItems.sku,
      itemName: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(goodsReceiptLines)
    .innerJoin(lots, eq(goodsReceiptLines.lotId, lots.id))
    .innerJoin(inventoryItems, eq(goodsReceiptLines.itemId, inventoryItems.id))
    .where(eq(goodsReceiptLines.receiptId, receiptId))
    .orderBy(asc(goodsReceiptLines.id));

  let totalQty = parseStrictDecimal("0");
  let totalValue = parseStrictDecimal("0");
  const lines = lineRows.map(({ line, lotCode, itemSku, itemName, baseUnit }) => {
    totalQty = totalQty.plus(parseStrictDecimal(line.qtyBase));
    totalValue = totalValue.plus(parseStrictDecimal(line.totalValue));
    return {
      id: line.id,
      itemId: line.itemId,
      itemSku,
      itemName,
      baseUnit,
      lotId: line.lotId,
      lotCode,
      qtyBase: line.qtyBase,
      totalValue: line.totalValue,
      expiresAt: line.expiresAt ? line.expiresAt.toISOString() : null,
    };
  });

  return {
    id: row.receipt.id,
    documentId: row.receipt.stockDocumentId,
    documentCode: row.documentCode,
    source: row.receipt.source,
    supplierId: row.receipt.supplierId,
    supplierName: row.supplierName,
    note: row.receipt.note,
    receivedByName: row.receivedByName,
    receivedAt: row.receipt.receivedAt.toISOString(),
    lineCount: lines.length,
    totalQty: totalQty.toFixed(6),
    totalValue: totalValue.toFixed(6),
    lines,
  };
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

/* -------------------------------------------------------------------------- */
/*                     Phase 8 — Inventory item CRUD/detail                   */
/* -------------------------------------------------------------------------- */

function parseInput<T>(
  parser: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  rawInput: unknown,
  message: string,
): T {
  const parsed = parser.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", message);
  }
  return parsed.data;
}

async function getInventoryItemSummaryRow(
  db: DbOrTx,
  itemId: string,
): Promise<InventoryItemSummary> {
  const items = await listInventoryItems(db);
  const found = items.find((item) => item.id === itemId);
  if (!found) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy nguyên liệu.");
  }
  return found;
}

export async function createInventoryItem(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<InventoryItemSummary> {
  const input = parseInput(
    InventoryItemCreateSchema,
    rawInput,
    "Dữ liệu nguyên liệu không hợp lệ.",
  );
  try {
    const itemId = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(inventoryItems)
        .values({
          sku: input.sku,
          name: input.name,
          baseUnit: input.baseUnit,
          kind: input.kind,
          lowStockThreshold: String(input.lowStockThreshold),
          perishable: input.perishable,
          active: input.active,
        })
        .returning();
      if (!row) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo nguyên liệu.");
      }
      await recordAudit(tx, {
        actorUserId,
        action: "INVENTORY_ITEM_CREATED",
        objectType: "inventory_item",
        objectId: row.id,
        requestId,
        safeChanges: {
          sku: row.sku,
          name: row.name,
          baseUnit: row.baseUnit,
          kind: row.kind,
        },
      });
      return row.id;
    });
    return getInventoryItemSummaryRow(db, itemId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "SKU_EXISTS", "Mã SKU nguyên liệu đã tồn tại.");
    }
    throw err;
  }
}

export async function updateInventoryItem(
  db: ElixirDb,
  actorUserId: string,
  itemId: string,
  rawInput: unknown,
  requestId: string,
): Promise<InventoryItemSummary> {
  const input = parseInput(
    InventoryItemUpdateSchema,
    rawInput,
    "Dữ liệu cập nhật nguyên liệu không hợp lệ.",
  );
  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.id, itemId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nguyên liệu.");
      }
      await tx
        .update(inventoryItems)
        .set({
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.baseUnit !== undefined ? { baseUnit: input.baseUnit } : {}),
          ...(input.kind !== undefined ? { kind: input.kind } : {}),
          ...(input.lowStockThreshold !== undefined
            ? { lowStockThreshold: String(input.lowStockThreshold) }
            : {}),
          ...(input.perishable !== undefined
            ? { perishable: input.perishable }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.id, itemId));
      await recordAudit(tx, {
        actorUserId,
        action: "INVENTORY_ITEM_UPDATED",
        objectType: "inventory_item",
        objectId: itemId,
        requestId,
        safeChanges: input as Record<string, unknown>,
      });
    });
    return getInventoryItemSummaryRow(db, itemId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "SKU_EXISTS", "Mã SKU nguyên liệu đã tồn tại.");
    }
    throw err;
  }
}

export async function getInventoryItemDetail(
  db: DbOrTx,
  itemId: string,
  canViewCosts: boolean,
): Promise<InventoryItemDetail> {
  const [item] = await db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.id, itemId))
    .limit(1);
  if (!item) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy nguyên liệu.");
  }

  const nowMs = Date.now();
  const itemLots = await db
    .select()
    .from(lots)
    .where(eq(lots.itemId, itemId))
    .orderBy(
      sql`${lots.expiresAt} ASC NULLS LAST`,
      asc(lots.receivedAt),
      asc(lots.id),
    );

  let onHand = parseStrictDecimal("0");
  let reserved = parseStrictDecimal("0");
  let totalValue = parseStrictDecimal("0");
  for (const lot of itemLots) {
    onHand = onHand.plus(parseStrictDecimal(lot.remainingQty));
    reserved = reserved.plus(parseStrictDecimal(lot.reservedQty));
    totalValue = totalValue.plus(parseStrictDecimal(lot.remainingValue));
  }
  const available = onHand.minus(reserved);
  const threshold = parseStrictDecimal(item.lowStockThreshold);

  const movementRows = await db
    .select({
      movement: stockMovements,
      documentCode: stockDocuments.code,
      documentType: stockDocuments.type,
      lotCode: lots.code,
    })
    .from(stockMovements)
    .innerJoin(stockDocuments, eq(stockMovements.documentId, stockDocuments.id))
    .innerJoin(lots, eq(stockMovements.lotId, lots.id))
    .where(eq(lots.itemId, itemId))
    .orderBy(desc(stockMovements.occurredAt), desc(stockMovements.id))
    .limit(50);

  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    baseUnit: item.baseUnit,
    kind: item.kind,
    lowStockThreshold: item.lowStockThreshold,
    perishable: item.perishable,
    active: item.active,
    version: item.version,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    onHandQty: onHand.toFixed(6),
    reservedQty: reserved.toFixed(6),
    availableQty: available.toFixed(6),
    isLowStock: available.lte(threshold),
    canViewCosts,
    ...(canViewCosts
      ? { totalRemainingValue: totalValue.toFixed(6) }
      : {}),
    lots: itemLots.map((lot) => {
      const lotAvailable = parseStrictDecimal(lot.remainingQty).minus(
        parseStrictDecimal(lot.reservedQty),
      );
      const isExpired =
        lot.expiresAt !== null && lot.expiresAt.getTime() <= nowMs;
      const remainingQtyNum = Number(lot.remainingQty);
      const unitCostVnd =
        remainingQtyNum > 0
          ? Number(lot.remainingValue) / remainingQtyNum
          : 0;
      return {
        id: lot.id,
        code: lot.code,
        receivedAt: lot.receivedAt.toISOString(),
        expiresAt: lot.expiresAt ? lot.expiresAt.toISOString() : null,
        initialQty: lot.initialQty,
        remainingQty: lot.remainingQty,
        reservedQty: lot.reservedQty,
        availableQty: lotAvailable.toFixed(6),
        state: lot.state,
        isExpired,
        ...(canViewCosts
          ? {
              unitCostVnd: Math.round(unitCostVnd * 100) / 100,
              remainingValue: lot.remainingValue,
            }
          : {}),
      };
    }),
    recentMovements: movementRows.map(({ movement, documentCode, documentType, lotCode }) => ({
      id: movement.id,
      occurredAt: movement.occurredAt.toISOString(),
      documentId: movement.documentId,
      documentCode,
      documentType,
      lotId: movement.lotId,
      lotCode,
      qtyDelta: movement.qtyDelta,
      ...(canViewCosts ? { valueDelta: movement.valueDelta } : {}),
    })),
  };
}

/* -------------------------------------------------------------------------- */
/*                             Supplier CRUD/detail                           */
/* -------------------------------------------------------------------------- */

export async function listSuppliers(db: DbOrTx): Promise<SupplierDto[]> {
  const rows = await db
    .select()
    .from(suppliers)
    .orderBy(asc(suppliers.displayName), asc(suppliers.code));
  const receiptRows = await db
    .select({ supplierId: goodsReceipts.supplierId })
    .from(goodsReceipts);
  const countBySupplier = new Map<string, number>();
  for (const receipt of receiptRows) {
    if (!receipt.supplierId) continue;
    countBySupplier.set(
      receipt.supplierId,
      (countBySupplier.get(receipt.supplierId) ?? 0) + 1,
    );
  }
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    displayName: row.displayName,
    active: row.active,
    contactNote: row.contactNote,
    createdAt: row.createdAt.toISOString(),
    receiptCount: countBySupplier.get(row.id) ?? 0,
  }));
}

export async function createSupplier(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<SupplierDto> {
  const input = parseInput(
    SupplierCreateSchema,
    rawInput,
    "Dữ liệu nhà cung cấp không hợp lệ.",
  );
  try {
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(suppliers)
        .values({
          code: input.code,
          displayName: input.displayName,
          contactNote: input.contactNote?.trim() ? input.contactNote.trim() : null,
          active: input.active,
        })
        .returning();
      if (!row) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo nhà cung cấp.");
      }
      await recordAudit(tx, {
        actorUserId,
        action: "SUPPLIER_CREATED",
        objectType: "supplier",
        objectId: row.id,
        requestId,
        safeChanges: { code: row.code, displayName: row.displayName },
      });
      return row;
    });
    return {
      id: created.id,
      code: created.code,
      displayName: created.displayName,
      active: created.active,
      contactNote: created.contactNote,
      createdAt: created.createdAt.toISOString(),
      receiptCount: 0,
    };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã nhà cung cấp đã tồn tại.");
    }
    throw err;
  }
}

export async function updateSupplier(
  db: ElixirDb,
  actorUserId: string,
  supplierId: string,
  rawInput: unknown,
  requestId: string,
): Promise<SupplierDto> {
  const input = parseInput(
    SupplierUpdateSchema,
    rawInput,
    "Dữ liệu cập nhật nhà cung cấp không hợp lệ.",
  );
  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(suppliers)
        .where(eq(suppliers.id, supplierId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhà cung cấp.");
      }
      const [row] = await tx
        .update(suppliers)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.displayName !== undefined
            ? { displayName: input.displayName }
            : {}),
          ...(input.contactNote !== undefined
            ? {
                contactNote: input.contactNote?.trim()
                  ? input.contactNote.trim()
                  : null,
              }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        })
        .where(eq(suppliers.id, supplierId))
        .returning();
      if (!row) {
        throw new AppError(
          500,
          "INTERNAL_ERROR",
          "Không thể cập nhật nhà cung cấp.",
        );
      }
      await recordAudit(tx, {
        actorUserId,
        action: "SUPPLIER_UPDATED",
        objectType: "supplier",
        objectId: row.id,
        requestId,
        safeChanges: input as Record<string, unknown>,
      });
      return row;
    });
    const receiptRows = await db
      .select({ id: goodsReceipts.id })
      .from(goodsReceipts)
      .where(eq(goodsReceipts.supplierId, supplierId));
    return {
      id: updated.id,
      code: updated.code,
      displayName: updated.displayName,
      active: updated.active,
      contactNote: updated.contactNote,
      createdAt: updated.createdAt.toISOString(),
      receiptCount: receiptRows.length,
    };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã nhà cung cấp đã tồn tại.");
    }
    throw err;
  }
}

export async function getSupplierDetail(
  db: DbOrTx,
  supplierId: string,
): Promise<SupplierDetail> {
  const [supplier] = await db
    .select()
    .from(suppliers)
    .where(eq(suppliers.id, supplierId))
    .limit(1);
  if (!supplier) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhà cung cấp.");
  }
  const receiptRows = await db
    .select({
      receipt: goodsReceipts,
      documentCode: stockDocuments.code,
      receivedByName: users.displayName,
    })
    .from(goodsReceipts)
    .innerJoin(
      stockDocuments,
      eq(goodsReceipts.stockDocumentId, stockDocuments.id),
    )
    .innerJoin(users, eq(goodsReceipts.receivedBy, users.id))
    .where(eq(goodsReceipts.supplierId, supplierId))
    .orderBy(desc(goodsReceipts.receivedAt));

  const receiptIds = receiptRows.map((r) => r.receipt.id);
  const lineRows =
    receiptIds.length > 0
      ? await db
          .select()
          .from(goodsReceiptLines)
          .where(inArray(goodsReceiptLines.receiptId, receiptIds))
      : [];
  const statsByReceipt = new Map<
    string,
    { count: number; total: ReturnType<typeof parseStrictDecimal> }
  >();
  for (const line of lineRows) {
    const current = statsByReceipt.get(line.receiptId) ?? {
      count: 0,
      total: parseStrictDecimal("0"),
    };
    current.count += 1;
    current.total = current.total.plus(parseStrictDecimal(line.totalValue));
    statsByReceipt.set(line.receiptId, current);
  }

  return {
    id: supplier.id,
    code: supplier.code,
    displayName: supplier.displayName,
    active: supplier.active,
    contactNote: supplier.contactNote,
    createdAt: supplier.createdAt.toISOString(),
    receiptCount: receiptRows.length,
    receipts: receiptRows.map(({ receipt, documentCode, receivedByName }) => {
      const stats = statsByReceipt.get(receipt.id);
      return {
        id: receipt.id,
        source: receipt.source,
        note: receipt.note,
        receivedAt: receipt.receivedAt.toISOString(),
        receivedBy: receipt.receivedBy,
        receivedByName,
        stockDocumentId: receipt.stockDocumentId,
        documentCode,
        lineCount: stats?.count ?? 0,
        totalValue: (stats?.total ?? parseStrictDecimal("0")).toFixed(6),
      };
    }),
  };
}
