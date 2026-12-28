import crypto from "node:crypto";
import {
  CreateProductionBatchRequestSchema,
  CreateStockCountRequestSchema,
  CreateWasteRequestSchema,
  PostStockCountRequestSchema,
  type ProductionBatchDetail,
  type ProductionBatchResponse,
  type StockCountSummary,
  type StockMovementLedgerItem,
  SubmitStockCountRequestSchema,
  type WasteDocumentDetail,
  type WasteDocumentListItem,
  type WasteResponse,
} from "@elixir/contracts";
import {
  calculateConsumptionValue,
  computeProductionValuation,
  computeStockCountAdjustment,
  parseStrictDecimal,
} from "@elixir/domain";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  costEntries,
  goodsReceipts,
  inventoryItems,
  lots,
  productionBatches,
  productionInputs,
  stockCountLines,
  stockCounts,
  stockDocuments,
  stockMovements,
  stockReservations,
  users,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import { withIdempotency } from "../../platform/idempotency.js";
import { consumeApproval } from "../approvals/service.js";

export async function listProductionBatches(
  db: ElixirDb,
): Promise<ProductionBatchResponse[]> {
  const rows = await db
    .select({
      batch: productionBatches,
      outputItemName: inventoryItems.name,
    })
    .from(productionBatches)
    .innerJoin(
      inventoryItems,
      eq(productionBatches.outputItemId, inventoryItems.id),
    )
    .orderBy(desc(productionBatches.occurredAt))
    .limit(30);

  const outputLotIds = rows
    .map((r) => r.batch.outputLotId)
    .filter((id): id is string => id !== null);
  const lotRows =
    outputLotIds.length > 0
      ? await db
          .select({ id: lots.id, code: lots.code })
          .from(lots)
          .where(inArray(lots.id, outputLotIds))
      : [];
  const lotCodeMap = new Map(lotRows.map((l) => [l.id, l.code]));

  return rows.map(({ batch, outputItemName }) => ({
    id: batch.id,
    code: batch.code,
    state: batch.state,
    outputItemId: batch.outputItemId,
    outputItemName,
    outputLotId: batch.outputLotId,
    outputLotCode: batch.outputLotId
      ? (lotCodeMap.get(batch.outputLotId) ?? null)
      : null,
    actualOutputQty: batch.actualOutputQty,
    totalInputValue: batch.totalInputValue,
    occurredAt: batch.occurredAt.toISOString(),
  }));
}

export async function createProductionBatch(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: ProductionBatchResponse }> {
  const parsed = CreateProductionBatchRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu sơ chế không hợp lệ.");
  }
  const input = parsed.data;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: "POST:/api/v1/inventory/production",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        const inputLotIds = Array.from(
          new Set(input.inputs.map((i) => i.lotId)),
        ).sort();
        const prelimLots = await tx
          .select({ id: lots.id, itemId: lots.itemId })
          .from(lots)
          .where(inArray(lots.id, inputLotIds));

        if (prelimLots.length !== inputLotIds.length) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy lô đầu vào.");
        }

        const itemIds = Array.from(
          new Set([...prelimLots.map((l) => l.itemId), input.outputItemId]),
        ).sort();

        // Lock items ascending, then lots ascending
        const lockedItems = await tx
          .select()
          .from(inventoryItems)
          .where(inArray(inventoryItems.id, itemIds))
          .orderBy(asc(inventoryItems.id))
          .for("update");
        const outputItem = lockedItems.find((i) => i.id === input.outputItemId);
        if (!outputItem) {
          throw new AppError(422, "INVALID_INPUT", "Nguyên liệu đầu ra không tồn tại.");
        }

        const lockedLots = await tx
          .select()
          .from(lots)
          .where(inArray(lots.id, inputLotIds))
          .orderBy(asc(lots.id))
          .for("update");
        const lotById = new Map(lockedLots.map((l) => [l.id, l]));

        const now = new Date();
        const docCode = `DOC-PRD-${Date.now()}-${crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase()}`;
        const batchCode = `PREP-${Date.now()}-${crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase()}`;

        const [doc] = await tx
          .insert(stockDocuments)
          .values({
            code: docCode,
            type: "PRODUCTION",
            state: "POSTED",
            note: input.note?.trim() || "Sơ chế bán thành phẩm",
            postedAt: now,
          })
          .returning();
        if (!doc) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo chứng từ sơ chế.");
        }

        const consumedRecords: Array<{
          lotId: string;
          qty: string;
          value: string;
          movementId: string;
        }> = [];
        let lineNo = 1;

        for (const reqIn of input.inputs) {
          const lot = lotById.get(reqIn.lotId)!;
          if (lot.state === "COUNTING") {
            throw new AppError(
              409,
              "LOT_COUNTING",
              `Lô ${lot.code} đang khóa kiểm kê.`,
            );
          }
          if (lot.state !== "AVAILABLE") {
            throw new AppError(409, "LOT_EXPIRED", `Lô ${lot.code} không khả dụng.`);
          }
          const reqQty = parseStrictDecimal(reqIn.qty);
          const avail = parseStrictDecimal(lot.remainingQty).minus(
            parseStrictDecimal(lot.reservedQty),
          );
          if (reqQty.lte(0) || reqQty.gt(avail)) {
            throw new AppError(
              409,
              "INSUFFICIENT_STOCK",
              `Lô ${lot.code} không đủ số lượng khả dụng để sơ chế.`,
            );
          }

          const valStr = calculateConsumptionValue(
            lot.remainingQty,
            lot.remainingValue,
            reqQty.toFixed(6),
          );
          const valDec = parseStrictDecimal(valStr);

          const newRemQty = parseStrictDecimal(lot.remainingQty)
            .minus(reqQty)
            .toFixed(6);
          const newRemVal = parseStrictDecimal(lot.remainingValue)
            .minus(valDec)
            .toFixed(6);

          await tx
            .update(lots)
            .set({ remainingQty: newRemQty, remainingValue: newRemVal })
            .where(eq(lots.id, lot.id));
          lot.remainingQty = newRemQty;
          lot.remainingValue = newRemVal;

          const [mov] = await tx
            .insert(stockMovements)
            .values({
              documentId: doc.id,
              lotId: lot.id,
              lineNo,
              qtyDelta: reqQty.negated().toFixed(6),
              valueDelta: valDec.negated().toFixed(6),
              occurredAt: now,
            })
            .returning();

          if (!mov) {
            throw new AppError(500, "INTERNAL_ERROR", "Không thể ghi xuất sơ chế.");
          }
          consumedRecords.push({
            lotId: lot.id,
            qty: reqQty.toFixed(6),
            value: valStr,
            movementId: mov.id,
          });
          lineNo += 1;
        }

        const valuation = computeProductionValuation(
          consumedRecords.map((r) => ({ qty: r.qty, value: r.value })),
          input.actualOutputQty,
        );

        let outputLot: typeof lots.$inferSelect | null = null;
        if (!valuation.failedZeroOutput) {
          const outCode =
            input.outputLotCode?.trim() ||
            `LOT-PRD-${Date.now()}-${crypto
              .randomBytes(2)
              .toString("hex")
              .toUpperCase()}`;
          const outQty = parseStrictDecimal(input.actualOutputQty).toFixed(6);
          const [createdLot] = await tx
            .insert(lots)
            .values({
              code: outCode,
              itemId: outputItem.id,
              receivedAt: now,
              expiresAt: input.expiresAt
                ? new Date(input.expiresAt)
                : new Date(now.getTime() + 14 * 86_400_000),
              initialQty: outQty,
              initialValue: valuation.outputValue,
              remainingQty: outQty,
              remainingValue: valuation.outputValue,
              reservedQty: "0.000000",
              state: "AVAILABLE",
            })
            .returning();
          outputLot = createdLot ?? null;

          if (outputLot) {
            await tx.insert(stockMovements).values({
              documentId: doc.id,
              lotId: outputLot.id,
              lineNo,
              qtyDelta: outQty,
              valueDelta: valuation.outputValue,
              occurredAt: now,
            });
          }
        } else {
          // Zero-output failed batch: no empty lot, entire input value becomes LOSS
          await tx.insert(costEntries).values({
            stockMovementId: consumedRecords[0]?.movementId ?? null,
            eventKind: "WASTE_LOSS",
            classification: "LOSS",
            signedValue: valuation.lossValue,
            groupId: crypto.randomUUID(),
            reason: `Mẻ sơ chế hỏng (0 đầu ra) ${batchCode}`,
            occurredAt: now,
          });
        }

        const [batch] = await tx
          .insert(productionBatches)
          .values({
            code: batchCode,
            stockDocumentId: doc.id,
            outputItemId: outputItem.id,
            outputLotId: outputLot?.id ?? null,
            actualOutputQty: parseStrictDecimal(input.actualOutputQty).toFixed(6),
            totalInputValue: valuation.totalInputValue,
            state: valuation.failedZeroOutput ? "FAILED_ZERO_OUTPUT" : "POSTED",
            note: input.note?.trim() || null,
            actorUserId,
            occurredAt: now,
          })
          .returning();

        if (!batch) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể lưu mẻ sơ chế.");
        }

        for (const rec of consumedRecords) {
          await tx.insert(productionInputs).values({
            productionBatchId: batch.id,
            inputLotId: rec.lotId,
            movementId: rec.movementId,
            qty: rec.qty,
            value: rec.value,
          });
        }

        await recordAudit(tx, {
          actorUserId,
          action: "PRODUCTION_BATCH_POSTED",
          objectType: "production_batch",
          objectId: batch.id,
          requestId,
          safeChanges: {
            code: batch.code,
            state: batch.state,
            totalInputValue: valuation.totalInputValue,
            actualOutputQty: batch.actualOutputQty,
          },
        });

        return {
          status: 201,
          body: {
            id: batch.id,
            code: batch.code,
            state: batch.state,
            outputItemId: batch.outputItemId,
            outputItemName: outputItem.name,
            outputLotId: outputLot?.id ?? null,
            outputLotCode: outputLot?.code ?? null,
            actualOutputQty: batch.actualOutputQty,
            totalInputValue: batch.totalInputValue,
            occurredAt: batch.occurredAt.toISOString(),
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export async function createWaste(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: WasteResponse }> {
  const parsed = CreateWasteRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu hủy hàng không hợp lệ.");
  }
  const input = parsed.data;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: "POST:/api/v1/inventory/waste",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        await consumeApproval(tx, input.approvalId, "WASTE", input.lotId);

        const [prelimLot] = await tx
          .select({ id: lots.id, itemId: lots.itemId })
          .from(lots)
          .where(eq(lots.id, input.lotId))
          .limit(1);
        if (!prelimLot) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy lô nguyên liệu.");
        }

        await tx
          .select({ id: inventoryItems.id })
          .from(inventoryItems)
          .where(eq(inventoryItems.id, prelimLot.itemId))
          .for("update");
        const [lot] = await tx
          .select()
          .from(lots)
          .where(eq(lots.id, input.lotId))
          .for("update");

        if (!lot) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy lô nguyên liệu.");
        }
        if (lot.state === "COUNTING") {
          throw new AppError(
            409,
            "LOT_COUNTING",
            `Lô ${lot.code} đang khóa kiểm kê, không thể hủy.`,
          );
        }

        const wasteQty = parseStrictDecimal(input.qty);
        const avail = parseStrictDecimal(lot.remainingQty).minus(
          parseStrictDecimal(lot.reservedQty),
        );
        if (wasteQty.lte(0) || wasteQty.gt(avail)) {
          throw new AppError(
            409,
            "INSUFFICIENT_STOCK",
            "Số lượng hủy vượt quá phần khả dụng của lô.",
          );
        }

        const lossStr = calculateConsumptionValue(
          lot.remainingQty,
          lot.remainingValue,
          wasteQty.toFixed(6),
        );
        const lossDec = parseStrictDecimal(lossStr);
        const now = new Date();
        const docCode = `DOC-WST-${Date.now()}-${crypto
          .randomBytes(2)
          .toString("hex")
          .toUpperCase()}`;

        const [doc] = await tx
          .insert(stockDocuments)
          .values({
            code: docCode,
            type: "WASTE",
            state: "POSTED",
            note: input.reason,
            postedAt: now,
          })
          .returning();
        if (!doc) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo chứng từ hủy.");
        }

        await tx
          .update(lots)
          .set({
            remainingQty: parseStrictDecimal(lot.remainingQty)
              .minus(wasteQty)
              .toFixed(6),
            remainingValue: parseStrictDecimal(lot.remainingValue)
              .minus(lossDec)
              .toFixed(6),
          })
          .where(eq(lots.id, lot.id));

        const [mov] = await tx
          .insert(stockMovements)
          .values({
            documentId: doc.id,
            lotId: lot.id,
            lineNo: 1,
            qtyDelta: wasteQty.negated().toFixed(6),
            valueDelta: lossDec.negated().toFixed(6),
            occurredAt: now,
          })
          .returning();

        await tx.insert(costEntries).values({
          stockMovementId: mov?.id ?? null,
          eventKind: "WASTE_LOSS",
          classification: "LOSS",
          signedValue: lossStr,
          groupId: crypto.randomUUID(),
          reason: `Hủy nguyên liệu: ${input.reason}`,
          occurredAt: now,
        });

        await recordAudit(tx, {
          actorUserId,
          action: "INVENTORY_WASTE_POSTED",
          objectType: "lot",
          objectId: lot.id,
          reason: input.reason,
          requestId,
          safeChanges: { wastedQty: wasteQty.toFixed(6), lossValue: lossStr },
        });

        return {
          status: 201,
          body: {
            documentCode: doc.code,
            lotId: lot.id,
            lotCode: lot.code,
            wastedQty: wasteQty.toFixed(6),
            lossValue: lossStr,
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

async function buildStockCountSummary(
  db: ElixirDb | Parameters<Parameters<ElixirDb["transaction"]>[0]>[0],
  countId: string,
): Promise<StockCountSummary> {
  const [count] = await db
    .select()
    .from(stockCounts)
    .where(eq(stockCounts.id, countId))
    .limit(1);
  if (!count) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên kiểm kê.");
  }

  const lines = await db
    .select({
      line: stockCountLines,
      lotCode: lots.code,
      itemName: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(stockCountLines)
    .innerJoin(lots, eq(stockCountLines.lotId, lots.id))
    .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
    .where(eq(stockCountLines.countId, countId))
    .orderBy(asc(lots.code));

  return {
    id: count.id,
    code: count.code,
    state: count.state,
    note: count.note,
    createdAt: count.createdAt.toISOString(),
    postedAt: count.postedAt ? count.postedAt.toISOString() : null,
    lines: lines.map(({ line, lotCode, itemName, baseUnit }) => ({
      lotId: line.lotId,
      lotCode,
      itemName,
      baseUnit,
      snapshotQty: line.snapshotQty,
      snapshotValue: line.snapshotValue,
      countedQty: line.countedQty,
      qtyVariance: line.qtyVariance,
      valueAdjustment: line.valueAdjustment,
    })),
  };
}

export async function listStockCounts(
  db: ElixirDb,
): Promise<StockCountSummary[]> {
  const rows = await db
    .select({ id: stockCounts.id })
    .from(stockCounts)
    .orderBy(desc(stockCounts.createdAt))
    .limit(20);
  const result: StockCountSummary[] = [];
  for (const r of rows) {
    result.push(await buildStockCountSummary(db, r.id));
  }
  return result;
}

export async function createStockCount(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<StockCountSummary> {
  const parsed = CreateStockCountRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Danh sách lô kiểm kê không hợp lệ.");
  }
  const lotIds = Array.from(new Set(parsed.data.lotIds)).sort();

  return await db.transaction(async (tx) => {
    const lockedLots = await tx
      .select()
      .from(lots)
      .where(inArray(lots.id, lotIds))
      .orderBy(asc(lots.id))
      .for("update");

    if (lockedLots.length !== lotIds.length) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy một hoặc nhiều lô.");
    }

    const activeRes = await tx
      .select()
      .from(stockReservations)
      .where(
        and(
          inArray(stockReservations.lotId, lotIds),
          eq(stockReservations.state, "ACTIVE"),
        ),
      );
    if (activeRes.length > 0) {
      throw new AppError(
        409,
        "LOT_HAS_ACTIVE_RESERVATIONS",
        "Không thể kiểm kê lô đang giữ chỗ cho đơn hàng.",
      );
    }

    for (const lot of lockedLots) {
      if (lot.state === "COUNTING") {
        throw new AppError(
          409,
          "LOT_COUNTING",
          `Lô ${lot.code} đang ở trong một phiên kiểm kê khác.`,
        );
      }
    }

    const code = `CNT-${Date.now()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const [count] = await tx
      .insert(stockCounts)
      .values({
        code,
        state: "COUNTING",
        actorUserId,
        note: parsed.data.note?.trim() || null,
      })
      .returning();

    if (!count) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo phiên kiểm kê.");
    }

    for (const lot of lockedLots) {
      await tx
        .update(lots)
        .set({ state: "COUNTING" })
        .where(eq(lots.id, lot.id));
      await tx.insert(stockCountLines).values({
        countId: count.id,
        lotId: lot.id,
        snapshotQty: lot.remainingQty,
        snapshotValue: lot.remainingValue,
      });
    }

    await recordAudit(tx, {
      actorUserId,
      action: "STOCK_COUNT_STARTED",
      objectType: "stock_count",
      objectId: count.id,
      requestId,
    });

    return buildStockCountSummary(tx, count.id);
  });
}

export async function submitStockCount(
  db: ElixirDb,
  countId: string,
  rawInput: unknown,
): Promise<StockCountSummary> {
  const parsed = SubmitStockCountRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Số lượng kiểm đếm không hợp lệ.");
  }

  return await db.transaction(async (tx) => {
    const [count] = await tx
      .select()
      .from(stockCounts)
      .where(eq(stockCounts.id, countId))
      .for("update");
    if (!count) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên kiểm kê.");
    }
    if (count.state !== "COUNTING" && count.state !== "SUBMITTED") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Không thể cập nhật số đếm cho phiên đã kết thúc.",
      );
    }

    const lines = await tx
      .select()
      .from(stockCountLines)
      .where(eq(stockCountLines.countId, countId));
    const lineByLot = new Map(lines.map((l) => [l.lotId, l]));

    for (const item of parsed.data.lines) {
      const line = lineByLot.get(item.lotId);
      if (!line) continue;
      const adj = computeStockCountAdjustment(
        line.snapshotQty,
        line.snapshotValue,
        item.countedQty,
      );
      await tx
        .update(stockCountLines)
        .set({
          countedQty: parseStrictDecimal(item.countedQty).toFixed(6),
          qtyVariance: adj.qtyVariance,
          valueAdjustment: adj.valueAdjustment,
        })
        .where(eq(stockCountLines.id, line.id));
    }

    await tx
      .update(stockCounts)
      .set({ state: "SUBMITTED" })
      .where(eq(stockCounts.id, countId));

    return buildStockCountSummary(tx, countId);
  });
}

export async function postStockCount(
  db: ElixirDb,
  countId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<StockCountSummary> {
  const parsed = PostStockCountRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Thiếu approvalId duyệt kiểm kê.");
  }

  return await db.transaction(async (tx) => {
    await consumeApproval(
      tx,
      parsed.data.approvalId,
      "STOCK_COUNT_POST",
      countId,
    );

    const [count] = await tx
      .select()
      .from(stockCounts)
      .where(eq(stockCounts.id, countId))
      .for("update");
    if (!count || count.state !== "SUBMITTED") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể chốt phiên kiểm kê đã gửi số đếm.",
      );
    }

    const lines = await tx
      .select()
      .from(stockCountLines)
      .where(eq(stockCountLines.countId, countId))
      .orderBy(asc(stockCountLines.lotId));
    const lotIds = lines.map((l) => l.lotId).sort();

    const lockedLots = await tx
      .select()
      .from(lots)
      .where(inArray(lots.id, lotIds))
      .orderBy(asc(lots.id))
      .for("update");
    const lotById = new Map(lockedLots.map((l) => [l.id, l]));

    const now = new Date();
    const docCode = `DOC-CNT-${Date.now()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;
    const [doc] = await tx
      .insert(stockDocuments)
      .values({
        code: docCode,
        type: "COUNT",
        state: "POSTED",
        note: `Chốt kiểm kê ${count.code}`,
        postedAt: now,
      })
      .returning();

    let lineNo = 1;
    for (const line of lines) {
      const lot = lotById.get(line.lotId)!;
      if (lot.state !== "COUNTING") {
        throw new AppError(
          409,
          "INVALID_TRANSITION",
          `Lô ${lot.code} không còn ở trạng thái khóa kiểm kê.`,
        );
      }

      const countedQty = line.countedQty ?? line.snapshotQty;
      const adj = computeStockCountAdjustment(
        line.snapshotQty,
        line.snapshotValue,
        countedQty,
      );
      const newRemVal = parseStrictDecimal(line.snapshotValue)
        .plus(parseStrictDecimal(adj.valueAdjustment))
        .toFixed(6);

      await tx
        .update(lots)
        .set({
          remainingQty: countedQty,
          remainingValue: newRemVal,
          state: "AVAILABLE",
        })
        .where(eq(lots.id, lot.id));

      if (!parseStrictDecimal(adj.qtyVariance).eq(0)) {
        const [mov] = await tx
          .insert(stockMovements)
          .values({
            documentId: doc!.id,
            lotId: lot.id,
            lineNo,
            qtyDelta: adj.qtyVariance,
            valueDelta: adj.valueAdjustment,
            occurredAt: now,
          })
          .returning();
        lineNo += 1;

        if (parseStrictDecimal(adj.lossValue).gt(0)) {
          await tx.insert(costEntries).values({
            stockMovementId: mov?.id ?? null,
            eventKind: "COUNT_LOSS",
            classification: "LOSS",
            signedValue: adj.lossValue,
            groupId: crypto.randomUUID(),
            reason: `Thiếu kiểm kê ${count.code}`,
            occurredAt: now,
          });
        }
      }
    }

    await tx
      .update(stockCounts)
      .set({
        state: "POSTED",
        stockDocumentId: doc!.id,
        approvalId: parsed.data.approvalId,
        approverUserId: actorUserId,
        postedAt: now,
      })
      .where(eq(stockCounts.id, countId));

    await recordAudit(tx, {
      actorUserId,
      action: "STOCK_COUNT_POSTED",
      objectType: "stock_count",
      objectId: countId,
      requestId,
    });

    return buildStockCountSummary(tx, countId);
  });
}

export async function cancelStockCount(
  db: ElixirDb,
  countId: string,
  actorUserId: string,
  requestId: string,
): Promise<StockCountSummary> {
  return await db.transaction(async (tx) => {
    const [count] = await tx
      .select()
      .from(stockCounts)
      .where(eq(stockCounts.id, countId))
      .for("update");
    if (!count || (count.state !== "COUNTING" && count.state !== "SUBMITTED")) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể hủy phiên kiểm kê đang mở.",
      );
    }

    const lines = await tx
      .select()
      .from(stockCountLines)
      .where(eq(stockCountLines.countId, countId));
    const lotIds = lines.map((l) => l.lotId).sort();
    if (lotIds.length > 0) {
      await tx
        .update(lots)
        .set({ state: "AVAILABLE" })
        .where(and(inArray(lots.id, lotIds), eq(lots.state, "COUNTING")));
    }

    await tx
      .update(stockCounts)
      .set({ state: "CANCELLED" })
      .where(eq(stockCounts.id, countId));

    await recordAudit(tx, {
      actorUserId,
      action: "STOCK_COUNT_CANCELLED",
      objectType: "stock_count",
      objectId: countId,
      requestId,
    });

    return buildStockCountSummary(tx, countId);
  });
}

export async function getStockCountDetail(
  db: ElixirDb,
  countId: string,
): Promise<StockCountSummary> {
  return buildStockCountSummary(db, countId);
}

export async function getProductionBatchDetail(
  db: ElixirDb,
  batchId: string,
): Promise<ProductionBatchDetail> {
  const [row] = await db
    .select({
      batch: productionBatches,
      outputItemName: inventoryItems.name,
      documentCode: stockDocuments.code,
      actorName: users.displayName,
    })
    .from(productionBatches)
    .innerJoin(
      inventoryItems,
      eq(productionBatches.outputItemId, inventoryItems.id),
    )
    .innerJoin(
      stockDocuments,
      eq(productionBatches.stockDocumentId, stockDocuments.id),
    )
    .innerJoin(users, eq(productionBatches.actorUserId, users.id))
    .where(eq(productionBatches.id, batchId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy mẻ sơ chế.");
  }

  let outputLotCode: string | null = null;
  if (row.batch.outputLotId) {
    const [lot] = await db
      .select({ code: lots.code })
      .from(lots)
      .where(eq(lots.id, row.batch.outputLotId))
      .limit(1);
    outputLotCode = lot?.code ?? null;
  }

  const inputRows = await db
    .select({
      input: productionInputs,
      lotCode: lots.code,
      itemId: inventoryItems.id,
      itemSku: inventoryItems.sku,
      itemName: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(productionInputs)
    .innerJoin(lots, eq(productionInputs.inputLotId, lots.id))
    .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
    .where(eq(productionInputs.productionBatchId, batchId))
    .orderBy(asc(productionInputs.id));

  return {
    id: row.batch.id,
    code: row.batch.code,
    state: row.batch.state,
    outputItemId: row.batch.outputItemId,
    outputItemName: row.outputItemName,
    outputLotId: row.batch.outputLotId,
    outputLotCode,
    actualOutputQty: row.batch.actualOutputQty,
    totalInputValue: row.batch.totalInputValue,
    occurredAt: row.batch.occurredAt.toISOString(),
    documentId: row.batch.stockDocumentId,
    documentCode: row.documentCode,
    note: row.batch.note,
    actorName: row.actorName,
    inputs: inputRows.map((r) => ({
      id: r.input.id,
      inputLotId: r.input.inputLotId,
      inputLotCode: r.lotCode,
      inputItemId: r.itemId,
      inputItemName: r.itemName,
      inputItemSku: r.itemSku,
      baseUnit: r.baseUnit,
      qty: r.input.qty,
      value: r.input.value,
    })),
  };
}

async function buildWasteDocumentSummaries(
  db: ElixirDb,
  documents: Array<typeof stockDocuments.$inferSelect>,
): Promise<WasteDocumentListItem[]> {
  if (documents.length === 0) return [];
  const docIds = documents.map((d) => d.id);
  const movementRows = await db
    .select({
      id: stockMovements.id,
      documentId: stockMovements.documentId,
      qtyDelta: stockMovements.qtyDelta,
      valueDelta: stockMovements.valueDelta,
    })
    .from(stockMovements)
    .where(inArray(stockMovements.documentId, docIds));
  const movementIds = movementRows.map((m) => m.id);
  const costRows =
    movementIds.length > 0
      ? await db
          .select({
            stockMovementId: costEntries.stockMovementId,
            signedValue: costEntries.signedValue,
          })
          .from(costEntries)
          .where(inArray(costEntries.stockMovementId, movementIds))
      : [];
  const lossByMovement = new Map<string, ReturnType<typeof parseStrictDecimal>>();
  for (const c of costRows) {
    if (!c.stockMovementId) continue;
    lossByMovement.set(
      c.stockMovementId,
      (lossByMovement.get(c.stockMovementId) ?? parseStrictDecimal("0")).plus(
        parseStrictDecimal(c.signedValue),
      ),
    );
  }

  const summaryByDoc = new Map<
    string,
    {
      lineCount: number;
      totalQty: ReturnType<typeof parseStrictDecimal>;
      lossValue: ReturnType<typeof parseStrictDecimal>;
    }
  >();
  for (const doc of documents) {
    summaryByDoc.set(doc.id, {
      lineCount: 0,
      totalQty: parseStrictDecimal("0"),
      lossValue: parseStrictDecimal("0"),
    });
  }
  for (const m of movementRows) {
    const summary = summaryByDoc.get(m.documentId);
    if (!summary) continue;
    summary.lineCount += 1;
    summary.totalQty = summary.totalQty.plus(
      parseStrictDecimal(m.qtyDelta).abs(),
    );
    const costLoss = lossByMovement.get(m.id);
    summary.lossValue = summary.lossValue.plus(
      costLoss ?? parseStrictDecimal(m.valueDelta).abs(),
    );
  }

  return documents.map((doc) => {
    const summary = summaryByDoc.get(doc.id)!;
    return {
      id: doc.id,
      documentCode: doc.code,
      state: doc.state,
      reason: doc.note,
      postedAt: doc.postedAt ? doc.postedAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
      lineCount: summary.lineCount,
      totalQty: summary.totalQty.toFixed(6),
      lossValue: summary.lossValue.toFixed(6),
    };
  });
}

export async function listWasteDocuments(
  db: ElixirDb,
): Promise<WasteDocumentListItem[]> {
  const documents = await db
    .select()
    .from(stockDocuments)
    .where(eq(stockDocuments.type, "WASTE"))
    .orderBy(desc(stockDocuments.createdAt), desc(stockDocuments.id))
    .limit(50);
  return buildWasteDocumentSummaries(db, documents);
}

export async function getWasteDocumentDetail(
  db: ElixirDb,
  documentId: string,
): Promise<WasteDocumentDetail> {
  const [doc] = await db
    .select()
    .from(stockDocuments)
    .where(
      and(
        eq(stockDocuments.id, documentId),
        eq(stockDocuments.type, "WASTE"),
      ),
    )
    .limit(1);
  if (!doc) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy chứng từ hủy hàng.");
  }

  const summary = (await buildWasteDocumentSummaries(db, [doc]))[0]!;
  const movementRows = await db
    .select({
      movement: stockMovements,
      lotCode: lots.code,
      itemId: inventoryItems.id,
      itemSku: inventoryItems.sku,
      itemName: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(stockMovements)
    .innerJoin(lots, eq(stockMovements.lotId, lots.id))
    .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
    .where(eq(stockMovements.documentId, documentId))
    .orderBy(asc(stockMovements.lineNo), asc(stockMovements.id));

  const movementIds = movementRows.map((r) => r.movement.id);
  const costRows =
    movementIds.length > 0
      ? await db
          .select({
            stockMovementId: costEntries.stockMovementId,
            signedValue: costEntries.signedValue,
          })
          .from(costEntries)
          .where(inArray(costEntries.stockMovementId, movementIds))
      : [];
  const lossByMovement = new Map<string, ReturnType<typeof parseStrictDecimal>>();
  for (const c of costRows) {
    if (!c.stockMovementId) continue;
    lossByMovement.set(
      c.stockMovementId,
      (lossByMovement.get(c.stockMovementId) ?? parseStrictDecimal("0")).plus(
        parseStrictDecimal(c.signedValue),
      ),
    );
  }

  return {
    ...summary,
    lines: movementRows.map(({ movement, lotCode, itemId, itemSku, itemName, baseUnit }) => ({
      id: movement.id,
      lineNo: movement.lineNo,
      lotId: movement.lotId,
      lotCode,
      itemId,
      itemSku,
      itemName,
      baseUnit,
      qty: parseStrictDecimal(movement.qtyDelta).abs().toFixed(6),
      lossValue: (
        lossByMovement.get(movement.id) ??
        parseStrictDecimal(movement.valueDelta).abs()
      ).toFixed(6),
      occurredAt: movement.occurredAt.toISOString(),
    })),
  };
}

const MOVEMENT_TYPE_FILTER_MAP: Record<
  string,
  {
    docType?: "RECEIPT" | "CONSUMPTION" | "PRODUCTION" | "WASTE" | "COUNT" | "REVERSAL";
    deltaSign?: "POSITIVE" | "NEGATIVE";
  }
> = {
  OPENING: { docType: "RECEIPT" },
  PURCHASE_RECEIPT: { docType: "RECEIPT" },
  PRODUCTION_IN: { docType: "PRODUCTION", deltaSign: "POSITIVE" },
  PRODUCTION_OUT: { docType: "PRODUCTION", deltaSign: "NEGATIVE" },
  ORDER_CONSUMPTION: { docType: "CONSUMPTION", deltaSign: "NEGATIVE" },
  WASTE: { docType: "WASTE" },
  COUNT_ADJUSTMENT: { docType: "COUNT" },
  RETURN: { docType: "REVERSAL" },
  RECEIPT: { docType: "RECEIPT" },
  CONSUMPTION: { docType: "CONSUMPTION" },
  PRODUCTION: { docType: "PRODUCTION" },
  COUNT: { docType: "COUNT" },
  REVERSAL: { docType: "REVERSAL" },
};

export async function listStockMovementsLedger(
  db: ElixirDb,
  filters: {
    inventoryItemId?: string;
    lotId?: string;
    movementType?: string;
  },
): Promise<StockMovementLedgerItem[]> {
  const conditions = [];
  if (filters.inventoryItemId) {
    conditions.push(eq(lots.itemId, filters.inventoryItemId));
  }
  if (filters.lotId) {
    conditions.push(eq(stockMovements.lotId, filters.lotId));
  }
  if (filters.movementType) {
    const mapping = MOVEMENT_TYPE_FILTER_MAP[filters.movementType];
    if (!mapping) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Loại biến động kho không hợp lệ.",
      );
    }
    if (mapping.docType) {
      conditions.push(eq(stockDocuments.type, mapping.docType));
    }
    if (mapping.deltaSign === "POSITIVE") {
      conditions.push(sql`${stockMovements.qtyDelta} > 0`);
    } else if (mapping.deltaSign === "NEGATIVE") {
      conditions.push(sql`${stockMovements.qtyDelta} < 0`);
    }
  }

  const rows = await db
    .select({
      movement: stockMovements,
      documentCode: stockDocuments.code,
      documentType: stockDocuments.type,
      documentNote: stockDocuments.note,
      lotCode: lots.code,
      itemId: inventoryItems.id,
      itemSku: inventoryItems.sku,
      itemName: inventoryItems.name,
      baseUnit: inventoryItems.baseUnit,
    })
    .from(stockMovements)
    .innerJoin(stockDocuments, eq(stockMovements.documentId, stockDocuments.id))
    .innerJoin(lots, eq(stockMovements.lotId, lots.id))
    .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(stockMovements.occurredAt), desc(stockMovements.id))
    .limit(200);

  const receiptDocIds = Array.from(
    new Set(
      rows
        .filter((r) => r.documentType === "RECEIPT")
        .map((r) => r.movement.documentId),
    ),
  );
  const receiptRows =
    receiptDocIds.length > 0
      ? await db
          .select({
            id: goodsReceipts.id,
            stockDocumentId: goodsReceipts.stockDocumentId,
          })
          .from(goodsReceipts)
          .where(inArray(goodsReceipts.stockDocumentId, receiptDocIds))
      : [];
  const receiptByDocId = new Map(
    receiptRows.map((r) => [r.stockDocumentId, r.id]),
  );

  const productionDocIds = Array.from(
    new Set(
      rows
        .filter((r) => r.documentType === "PRODUCTION")
        .map((r) => r.movement.documentId),
    ),
  );
  const productionRows =
    productionDocIds.length > 0
      ? await db
          .select({
            id: productionBatches.id,
            stockDocumentId: productionBatches.stockDocumentId,
          })
          .from(productionBatches)
          .where(inArray(productionBatches.stockDocumentId, productionDocIds))
      : [];
  const productionByDocId = new Map(
    productionRows.map((r) => [r.stockDocumentId, r.id]),
  );

  const countDocIds = Array.from(
    new Set(
      rows
        .filter((r) => r.documentType === "COUNT")
        .map((r) => r.movement.documentId),
    ),
  );
  const countRows =
    countDocIds.length > 0
      ? await db
          .select({
            id: stockCounts.id,
            stockDocumentId: stockCounts.stockDocumentId,
          })
          .from(stockCounts)
          .where(inArray(stockCounts.stockDocumentId, countDocIds))
      : [];
  const countByDocId = new Map(
    countRows
      .filter((r) => r.stockDocumentId !== null)
      .map((r) => [r.stockDocumentId!, r.id]),
  );

  return rows.map((r) => {
    let sourceLink: string | null = null;
    const docId = r.movement.documentId;
    switch (r.documentType) {
      case "RECEIPT": {
        const receiptId = receiptByDocId.get(docId);
        sourceLink = receiptId ? `/staff/inventory/receipts/${receiptId}` : null;
        break;
      }
      case "PRODUCTION": {
        const batchId = productionByDocId.get(docId);
        sourceLink = batchId
          ? `/staff/inventory/production/${batchId}`
          : null;
        break;
      }
      case "WASTE":
        sourceLink = `/staff/inventory/waste/${docId}`;
        break;
      case "COUNT": {
        const countId = countByDocId.get(docId);
        sourceLink = countId ? `/staff/inventory/counts/${countId}` : null;
        break;
      }
      case "CONSUMPTION":
        sourceLink = "/staff/kds";
        break;
      default:
        sourceLink = null;
    }
    return {
      id: r.movement.id,
      occurredAt: r.movement.occurredAt.toISOString(),
      documentId: docId,
      documentCode: r.documentCode,
      documentType: r.documentType,
      documentNote: r.documentNote,
      lineNo: r.movement.lineNo,
      lotId: r.movement.lotId,
      lotCode: r.lotCode,
      inventoryItemId: r.itemId,
      itemSku: r.itemSku,
      itemName: r.itemName,
      baseUnit: r.baseUnit,
      qtyDelta: r.movement.qtyDelta,
      valueDelta: r.movement.valueDelta,
      preparationAttemptId: r.movement.preparationAttemptId,
      sourceLink,
    };
  });
}
