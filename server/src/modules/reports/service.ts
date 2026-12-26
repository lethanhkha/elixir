import type {
  CostReportResponse,
  InventoryReportResponse,
  SalesReportResponse,
  UnitTraceResponse,
} from "@elixir/contracts";
import { parseStrictDecimal } from "@elixir/domain";
import { and, asc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import {
  costEntries,
  inventoryItems,
  lots,
  orderUnits,
  orders,
  paymentIntents,
  preparationAttempts,
  productionBatches,
  productionInputs,
  revenueEntries,
  stockDocuments,
  stockMovements,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import { listInventoryItems } from "../inventory/service.js";

function parseRange(fromRaw?: string, toRaw?: string): { from: Date; to: Date } {
  const now = new Date();
  const to = toRaw && !Number.isNaN(Date.parse(toRaw))
    ? new Date(toRaw)
    : new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const from = fromRaw && !Number.isNaN(Date.parse(fromRaw))
    ? new Date(fromRaw)
    : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return { from, to };
}

export async function getSalesReport(
  db: ElixirDb,
  fromRaw?: string,
  toRaw?: string,
): Promise<SalesReportResponse> {
  const { from, to } = parseRange(fromRaw, toRaw);

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`,
    );

    const revRows = await tx
      .select()
      .from(revenueEntries)
      .where(
        and(
          gte(revenueEntries.occurredAt, from),
          lt(revenueEntries.occurredAt, to),
        ),
      );

    let gross = 0n;
    let discount = 0n;
    let refund = 0n;
    const deliveredUnits = new Set<string>();
    for (const r of revRows) {
      if (r.kind === "GROSS") {
        gross += r.signedVnd;
        deliveredUnits.add(r.orderUnitId);
      } else if (r.kind === "DISCOUNT") {
        discount += r.signedVnd;
      } else if (r.kind === "REFUND") {
        refund += r.signedVnd;
      }
    }
    const net = gross + discount + refund;

    const payRows = await tx
      .select()
      .from(paymentIntents)
      .where(
        and(
          gte(paymentIntents.settledAt, from),
          lt(paymentIntents.settledAt, to),
        ),
      );

    let capturedCash = 0n;
    let capturedMock = 0n;
    for (const p of payRows) {
      if (p.state !== "CAPTURED") continue;
      if (p.method === "CASH") capturedCash += p.capturedVnd;
      if (p.method === "MOCK") capturedMock += p.capturedVnd;
    }
    const totalCaptured = capturedCash + capturedMock;
    const prepaidUnearned = totalCaptured > net ? totalCaptured - net : 0n;

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      grossRevenueVnd: gross.toString(),
      discountVnd: discount.toString(),
      netRevenueVnd: net.toString(),
      capturedCashVnd: capturedCash.toString(),
      capturedMockVnd: capturedMock.toString(),
      totalCapturedVnd: totalCaptured.toString(),
      prepaidUnearnedVnd: prepaidUnearned.toString(),
      deliveredUnitCount: deliveredUnits.size,
      snapshotAt: new Date().toISOString(),
    };
  });
}

export async function getCostReport(
  db: ElixirDb,
  fromRaw?: string,
  toRaw?: string,
): Promise<CostReportResponse> {
  const { from, to } = parseRange(fromRaw, toRaw);

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`,
    );

    const revRows = await tx
      .select()
      .from(revenueEntries)
      .where(
        and(
          gte(revenueEntries.occurredAt, from),
          lt(revenueEntries.occurredAt, to),
        ),
      );
    const netRevenue = revRows.reduce((sum, r) => sum + r.signedVnd, 0n);

    const costRows = await tx
      .select()
      .from(costEntries)
      .where(
        and(gte(costEntries.occurredAt, from), lt(costEntries.occurredAt, to)),
      );

    let cogs = parseStrictDecimal("0");
    let wip = parseStrictDecimal("0");
    let loss = parseStrictDecimal("0");
    let remakeLoss = parseStrictDecimal("0");
    let wasteLoss = parseStrictDecimal("0");
    let countLoss = parseStrictDecimal("0");
    let cancelLoss = parseStrictDecimal("0");

    for (const c of costRows) {
      const val = parseStrictDecimal(c.signedValue);
      if (c.classification === "COGS") cogs = cogs.plus(val);
      if (c.classification === "WIP") wip = wip.plus(val);
      if (c.classification === "LOSS") {
        loss = loss.plus(val);
        if (c.eventKind === "REMAKE_LOSS") remakeLoss = remakeLoss.plus(val);
        if (c.eventKind === "WASTE_LOSS") wasteLoss = wasteLoss.plus(val);
        if (c.eventKind === "COUNT_LOSS") countLoss = countLoss.plus(val);
        if (c.eventKind === "CANCEL_TO_LOSS") cancelLoss = cancelLoss.plus(val);
      }
    }

    const netRevDec = parseStrictDecimal(netRevenue.toString());
    const grossProfit = netRevDec.minus(cogs);
    const afterLoss = grossProfit.minus(loss);

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      netRevenueVnd: netRevenue.toString(),
      cogsVnd: cogs.toFixed(6),
      wipVnd: wip.toFixed(6),
      lossVnd: loss.toFixed(6),
      remakeLossVnd: remakeLoss.toFixed(6),
      wasteLossVnd: wasteLoss.toFixed(6),
      countLossVnd: countLoss.toFixed(6),
      cancelLossVnd: cancelLoss.toFixed(6),
      grossProfitVnd: grossProfit.toFixed(6),
      afterLossVnd: afterLoss.toFixed(6),
      snapshotAt: new Date().toISOString(),
    };
  });
}

export async function getUnitTrace(
  db: ElixirDb,
  unitId: string,
): Promise<UnitTraceResponse> {
  const [unitRow] = await db
    .select({
      unit: orderUnits,
      orderId: orders.id,
      publicCode: orders.publicCode,
    })
    .from(orderUnits)
    .innerJoin(orders, eq(orderUnits.orderId, orders.id))
    .where(eq(orderUnits.id, unitId))
    .limit(1);

  if (!unitRow) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy ly cần truy vết.");
  }

  const attempts = await db
    .select()
    .from(preparationAttempts)
    .where(eq(preparationAttempts.orderUnitId, unitId))
    .orderBy(asc(preparationAttempts.attemptNo));

  const attemptIds = attempts.map((a) => a.id);
  const movRows =
    attemptIds.length > 0
      ? await db
          .select({
            mov: stockMovements,
            docCode: stockDocuments.code,
            lotCode: lots.code,
            itemSku: inventoryItems.sku,
            itemName: inventoryItems.name,
          })
          .from(stockMovements)
          .innerJoin(
            stockDocuments,
            eq(stockMovements.documentId, stockDocuments.id),
          )
          .innerJoin(lots, eq(stockMovements.lotId, lots.id))
          .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
          .where(inArray(stockMovements.preparationAttemptId, attemptIds))
          .orderBy(asc(stockMovements.occurredAt))
      : [];

  const lotIds = Array.from(new Set(movRows.map((m) => m.mov.lotId)));
  const prodBatches =
    lotIds.length > 0
      ? await db
          .select()
          .from(productionBatches)
          .where(inArray(productionBatches.outputLotId, lotIds))
      : [];
  const prodByOutLot = new Map(
    prodBatches
      .filter((b) => b.outputLotId !== null)
      .map((b) => [b.outputLotId!, b]),
  );

  const batchIds = prodBatches.map((b) => b.id);
  const prodInRows =
    batchIds.length > 0
      ? await db
          .select({
            inp: productionInputs,
            inputLotCode: lots.code,
            inputItemName: inventoryItems.name,
          })
          .from(productionInputs)
          .innerJoin(lots, eq(productionInputs.inputLotId, lots.id))
          .innerJoin(inventoryItems, eq(lots.itemId, inventoryItems.id))
          .where(inArray(productionInputs.productionBatchId, batchIds))
      : [];

  const cfg = unitRow.unit.configurationSnapshot as {
    productName: string;
    variantName: string;
  };

  return {
    orderUnitId: unitRow.unit.id,
    orderId: unitRow.orderId,
    publicCode: unitRow.publicCode,
    ordinal: unitRow.unit.ordinal,
    productName: cfg.productName,
    variantName: cfg.variantName,
    status: unitRow.unit.status,
    deliveredAt: unitRow.unit.deliveredAt
      ? unitRow.unit.deliveredAt.toISOString()
      : null,
    attempts: attempts.map((a) => ({
      attemptId: a.id,
      attemptNo: a.attemptNo,
      kind: a.kind,
      state: a.state,
      movements: movRows
        .filter((m) => m.mov.preparationAttemptId === a.id)
        .map((m) => {
          const prod = prodByOutLot.get(m.mov.lotId) ?? null;
          return {
            movementId: m.mov.id,
            documentCode: m.docCode,
            lotId: m.mov.lotId,
            lotCode: m.lotCode,
            itemSku: m.itemSku,
            itemName: m.itemName,
            qtyDelta: m.mov.qtyDelta,
            valueDelta: m.mov.valueDelta,
            occurredAt: m.mov.occurredAt.toISOString(),
            productionBatch: prod
              ? {
                  code: prod.code,
                  state: prod.state,
                  inputs: prodInRows
                    .filter((i) => i.inp.productionBatchId === prod.id)
                    .map((i) => ({
                      inputLotCode: i.inputLotCode,
                      inputItemName: i.inputItemName,
                      qty: i.inp.qty,
                      value: i.inp.value,
                    })),
                }
              : null,
          };
        }),
    })),
  };
}

export async function getInventoryReport(
  db: ElixirDb,
): Promise<InventoryReportResponse> {
  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`,
    );
    const items = await listInventoryItems(tx);
    let totalValue = parseStrictDecimal("0");
    let lowStockCount = 0;
    for (const item of items) {
      totalValue = totalValue.plus(parseStrictDecimal(item.totalRemainingValue));
      if (item.isLowStock) lowStockCount += 1;
    }
    return {
      snapshotAt: new Date().toISOString(),
      totalInventoryValue: totalValue.toFixed(6),
      lowStockCount,
      items,
    };
  });
}
