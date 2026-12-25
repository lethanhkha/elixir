import type {
  CostReportResponse,
  InventoryReportResponse,
  SalesReportResponse,
} from "@elixir/contracts";
import { parseStrictDecimal } from "@elixir/domain";
import { and, gte, lt, sql } from "drizzle-orm";
import {
  costEntries,
  paymentIntents,
  revenueEntries,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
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

    for (const c of costRows) {
      const val = parseStrictDecimal(c.signedValue);
      if (c.classification === "COGS") cogs = cogs.plus(val);
      if (c.classification === "WIP") wip = wip.plus(val);
      if (c.classification === "LOSS") loss = loss.plus(val);
    }

    const netRevDec = parseStrictDecimal(netRevenue.toString());
    const grossProfit = netRevDec.minus(cogs);

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      netRevenueVnd: netRevenue.toString(),
      cogsVnd: cogs.toFixed(6),
      wipVnd: wip.toFixed(6),
      lossVnd: loss.toFixed(6),
      grossProfitVnd: grossProfit.toFixed(6),
      snapshotAt: new Date().toISOString(),
    };
  });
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
