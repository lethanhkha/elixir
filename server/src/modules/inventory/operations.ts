import crypto from "node:crypto";
import {
  CreateProductionBatchRequestSchema,
  CreateStockCountRequestSchema,
  CreateWasteRequestSchema,
  PostStockCountRequestSchema,
  type ProductionBatchResponse,
  type StockCountSummary,
  SubmitStockCountRequestSchema,
  type WasteResponse,
} from "@elixir/contracts";
import {
  calculateConsumptionValue,
  computeProductionValuation,
  computeStockCountAdjustment,
  parseStrictDecimal,
} from "@elixir/domain";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import {
  costEntries,
  inventoryItems,
  lots,
  productionBatches,
  productionInputs,
  stockCountLines,
  stockCounts,
  stockDocuments,
  stockMovements,
  stockReservations,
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
