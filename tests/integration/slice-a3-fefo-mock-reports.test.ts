import "dotenv/config";
import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  inventoryItems,
  lots,
  products,
  productVariants,
  optionValues,
  recipeComponents,
  recipeVersions,
} from "../../server/db/schema/index.js";
import { createApp } from "../../server/src/app.js";
import { createDbPool } from "../../server/src/platform/db.js";

async function loginStaff(
  app: ReturnType<typeof createApp>,
  login: string,
): Promise<{ cookie: string; csrfToken: string }> {
  const res = await app.request("/api/v1/staff/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      login,
      password: process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026",
    }),
  });
  expect(res.status).toBe(200);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
  const json = (await res.json()) as { csrfToken: string };
  return { cookie, csrfToken: json.csrfToken };
}

async function createGuestSession(app: ReturnType<typeof createApp>) {
  const res = await app.request("/api/v1/session");
  expect(res.status).toBe(200);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
  const json = (await res.json()) as {
    data: { customerId: string; csrfToken: string };
  };
  return {
    cookie,
    customerId: json.data.customerId,
    csrfToken: json.data.csrfToken,
  };
}

describe("Slice A3 — FEFO Inventory, MOCK Payment Dedupe, Ledgers (D-01) & Reports RBAC (Real PG16)", () => {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgres://elixir:elixir_dev@localhost:15432/elixir_db";
  const { pool, db } = createDbPool(databaseUrl);
  const app = createApp({
    db,
    pool,
    corsOrigin: "http://localhost:5173",
    sessionCookieName: "elixir_sid",
    isProduction: false,
  });

  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("D-01 + D-03.3: MOCK payment dedupe, unearned prepaid before delivery, FEFO reservation->WIP->COGS (10,100đ) and exact value conservation", async () => {
    const manager = await loginStaff(app, "manager");
    const barista = await loginStaff(app, "barista");
    const guest = await createGuestSession(app);

    const [mangoProd] = await db
      .select()
      .from(products)
      .where(eq(products.code, "DRINK-MANGO"))
      .limit(1);
    const [mangoL] = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, mangoProd!.id),
          eq(productVariants.sizeCode, "L"),
        ),
      )
      .limit(1);
    const [toppingOpt] = await db
      .select()
      .from(optionValues)
      .where(eq(optionValues.code, "TOP-CRYSTAL"))
      .limit(1);

    const [pureeItem] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, "INV-PUREE-MANGO"))
      .limit(1);
    const sumPuree = async () => {
      const rows = await db
        .select()
        .from(lots)
        .where(eq(lots.itemId, pureeItem!.id));
      return {
        reservedQty: rows.reduce((s, r) => s + Number(r.reservedQty), 0),
        remainingQty: rows.reduce((s, r) => s + Number(r.remainingQty), 0),
        remainingValue: rows.reduce((s, r) => s + Number(r.remainingValue), 0),
      };
    };
    const pureeBefore = await sumPuree();

    // Baseline reports
    const baseSales = (await (
      await app.request("/api/v1/reports/sales", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: {
        netRevenueVnd: string;
        capturedMockVnd: string;
        prepaidUnearnedVnd: string;
      };
    };
    const baseCost = (await (
      await app.request("/api/v1/reports/costs", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: { cogsVnd: string; wipVnd: string; grossProfitVnd: string };
    };

    // 1. Guest quotes and orders 1x DRINK-MANGO L + topping = 50,000đ
    const quoteBody = {
      channel: "PICKUP",
      pickupAt: new Date(Date.now() + 20 * 60_000).toISOString(),
      items: [
        {
          variantId: mangoL!.id,
          quantity: 1,
          optionValueIds: [toppingOpt!.id],
        },
      ],
    };
    const qRes = await app.request("/api/v1/quotes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guest.cookie,
        "x-csrf-token": guest.csrfToken,
      },
      body: JSON.stringify(quoteBody),
    });
    expect(qRes.status).toBe(200);
    const { data: quote } = (await qRes.json()) as {
      data: { quoteHash: string; expiresAt: string; netTotalVnd: string };
    };
    expect(quote.netTotalVnd).toBe("50000");

    const oRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guest.cookie,
        "x-csrf-token": guest.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        ...quoteBody,
        contactName: "D-01 Guest",
        quoteHash: quote.quoteHash,
        quoteExpiresAt: quote.expiresAt,
      }),
    });
    expect(oRes.status).toBe(201);
    const { data: order } = (await oRes.json()) as {
      data: { id: string; version: number };
    };

    // 2. Initiate MOCK payment and send IPN 3 times (D-03.3)
    const payRes = await app.request("/api/v1/payment-intents", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guest.cookie,
        "x-csrf-token": guest.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        orderId: order.id,
        method: "MOCK",
        expectedVersion: order.version,
      }),
    });
    expect(payRes.status).toBe(201);
    const { data: intent } = (await payRes.json()) as {
      data: { id: string; txnRef: string; redirectUrl: string };
    };
    expect(intent.redirectUrl).toContain("/mock-gateway/pay");

    const ipnKey = `mock-ipn-${crypto.randomUUID()}`;
    const [ipn1, ipn2, ipn3] = await Promise.all([
      app.request("/api/v1/integrations/mock-payment/notify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intentId: intent.id,
          txnRef: intent.txnRef,
          outcome: "SUCCEEDED",
          providerRequestKey: ipnKey,
        }),
      }),
      app.request("/api/v1/integrations/mock-payment/notify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intentId: intent.id,
          txnRef: intent.txnRef,
          outcome: "SUCCEEDED",
          providerRequestKey: `${ipnKey}-dup2`,
        }),
      }),
      app.request("/api/v1/integrations/mock-payment/notify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intentId: intent.id,
          txnRef: intent.txnRef,
          outcome: "FAILED", // Attempted downgrade MUST be ignored
          providerRequestKey: `${ipnKey}-dup3`,
        }),
      }),
    ]);
    expect(ipn1.status).toBe(200);
    expect(ipn2.status).toBe(200);
    expect(ipn3.status).toBe(200);

    // Before delivery: capturedMock increased by EXACTLY 50,000, netRevenue unchanged
    const midSales = (await (
      await app.request("/api/v1/reports/sales", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: { netRevenueVnd: string; capturedMockVnd: string };
    };
    expect(
      BigInt(midSales.data.capturedMockVnd) -
        BigInt(baseSales.data.capturedMockVnd),
    ).toBe(50000n);
    expect(midSales.data.netRevenueVnd).toBe(baseSales.data.netRevenueVnd);

    // 3. Accept order -> reserves 100g from LOT-PUREE-01
    const accRes = await app.request(`/api/v1/orders/${order.id}/accept`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({ expectedVersion: order.version }),
    });
    expect(accRes.status).toBe(200);
    const { data: accepted } = (await accRes.json()) as {
      data: {
        units: Array<{
          id: string;
          currentAttemptId: string;
          currentAttemptVersion: number;
        }>;
      };
    };
    const pureeAfterAccept = await sumPuree();
    expect(
      pureeAfterAccept.reservedQty - pureeBefore.reservedQty,
    ).toBeCloseTo(100, 4);

    // 4. Start attempt -> consumes 100g puree (5000đ) + others = 10,100đ WIP
    const unit = accepted.units[0]!;
    const startRes = await app.request(
      `/api/v1/attempts/${unit.currentAttemptId}/start`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion }),
      },
    );
    expect(startRes.status).toBe(200);

    const pureeAfterStart = await sumPuree();
    expect(
      pureeBefore.remainingQty - pureeAfterStart.remainingQty,
    ).toBeCloseTo(100, 4);
    expect(
      pureeBefore.remainingValue - pureeAfterStart.remainingValue,
    ).toBeCloseTo(5000, 4);

    const wipCost = (await (
      await app.request("/api/v1/reports/costs", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as { data: { wipVnd: string } };
    expect(Number(wipCost.data.wipVnd) - Number(baseCost.data.wipVnd)).toBeCloseTo(
      10100,
      4,
    );

    // 5. Ready -> Deliver -> revenue +50,000, COGS +10,100, WIP delta = 0, GP +39,900
    await app.request(`/api/v1/attempts/${unit.currentAttemptId}/ready`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion + 1 }),
    });
    const delRes = await app.request(`/api/v1/units/${unit.id}/deliver`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({
        attemptId: unit.currentAttemptId,
        expectedVersion: unit.currentAttemptVersion + 2,
      }),
    });
    expect(delRes.status).toBe(200);

    const finalSales = (await (
      await app.request("/api/v1/reports/sales", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as { data: { netRevenueVnd: string } };
    const finalCost = (await (
      await app.request("/api/v1/reports/costs", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: { cogsVnd: string; wipVnd: string; grossProfitVnd: string };
    };

    expect(
      BigInt(finalSales.data.netRevenueVnd) -
        BigInt(baseSales.data.netRevenueVnd),
    ).toBe(50000n);
    expect(
      Number(finalCost.data.cogsVnd) - Number(baseCost.data.cogsVnd),
    ).toBeCloseTo(10100, 4);
    expect(
      Number(finalCost.data.wipVnd) - Number(baseCost.data.wipVnd),
    ).toBeCloseTo(0, 4);
    expect(
      Number(finalCost.data.grossProfitVnd) -
        Number(baseCost.data.grossProfitVnd),
    ).toBeCloseTo(39900, 4);
  });

  it("D-03.1 & D-03.4: concurrent FEFO acceptance prevents negative stock & reports reject BARISTA/CASHIER", async () => {
    const manager = await loginStaff(app, "manager");
    const barista = await loginStaff(app, "barista");
    const cashier = await loginStaff(app, "cashier");

    // RBAC check D-03.4
    for (const actor of [barista, cashier]) {
      const r1 = await app.request("/api/v1/reports/costs", {
        headers: { cookie: actor.cookie },
      });
      const r2 = await app.request("/api/v1/reports/sales", {
        headers: { cookie: actor.cookie },
      });
      expect(r1.status).toBe(403);
      expect(r2.status).toBe(403);
    }

    // Goods receipt creates a valid lot on manager
    const [pureeItem] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, "INV-PUREE-MANGO"))
      .limit(1);

    const rcpRes = await app.request("/api/v1/inventory/receipts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        source: "SUPPLIER",
        supplierName: "Xoài Đồng Tháp Demo",
        lines: [
          {
            itemId: pureeItem!.id,
            qtyBase: "500.000000",
            totalValue: "25000.000000",
            expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
          },
        ],
      }),
    });
    expect(rcpRes.status).toBe(201);

    // Concurrent contention on a dedicated limited item/lot (100g only)
    const sku = `INV-RACE-${crypto.randomBytes(3).toString("hex")}`;
    const [raceItem] = await db
      .insert(inventoryItems)
      .values({
        sku,
        name: "Race Test Ingredient",
        baseUnit: "G",
        kind: "RAW",
        lowStockThreshold: "10",
      })
      .returning();
    await db.insert(lots).values({
      code: `LOT-RACE-${crypto.randomBytes(3).toString("hex")}`,
      itemId: raceItem!.id,
      receivedAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
      initialQty: "100.000000",
      initialValue: "1000.000000",
      remainingQty: "100.000000",
      remainingValue: "1000.000000",
      reservedQty: "0.000000",
      state: "AVAILABLE",
    });

    const [yuzuProd] = await db
      .select()
      .from(products)
      .where(eq(products.code, "DRINK-YUZU"))
      .limit(1);
    const [yuzuL] = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, yuzuProd!.id),
          eq(productVariants.sizeCode, "L"),
        ),
      )
      .limit(1);

    const [raceRecipe] = await db
      .insert(recipeVersions)
      .values({
        code: `RECIPE-RACE-${crypto.randomBytes(3).toString("hex")}`,
        variantId: yuzuL!.id,
        revision: Math.floor(Math.random() * 10000) + 100,
        state: "PUBLISHED",
        effectiveAt: new Date(),
      })
      .returning();
    await db.insert(recipeComponents).values({
      recipeVersionId: raceRecipe!.id,
      inventoryItemId: raceItem!.id,
      qtyBase: "100.000000",
    });

    const guest = await createGuestSession(app);
    const makeYuzuOrder = async () => {
      const qb = {
        channel: "COUNTER",
        items: [{ variantId: yuzuL!.id, quantity: 1, optionValueIds: [] }],
      };
      const qr = (await (
        await app.request("/api/v1/quotes", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: guest.cookie,
            "x-csrf-token": guest.csrfToken,
          },
          body: JSON.stringify(qb),
        })
      ).json()) as { data: { quoteHash: string; expiresAt: string } };
      const or = (await (
        await app.request("/api/v1/orders", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: guest.cookie,
            "x-csrf-token": guest.csrfToken,
            "idempotency-key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            ...qb,
            quoteHash: qr.data.quoteHash,
            quoteExpiresAt: qr.data.expiresAt,
          }),
        })
      ).json()) as { data: { id: string; version: number } };
      return or.data;
    };

    const ord1 = await makeYuzuOrder();
    const ord2 = await makeYuzuOrder();

    const [a1, a2] = await Promise.all([
      app.request(`/api/v1/orders/${ord1.id}/accept`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cashier.cookie,
          "x-csrf-token": cashier.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: ord1.version }),
      }),
      app.request(`/api/v1/orders/${ord2.id}/accept`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cashier.cookie,
          "x-csrf-token": cashier.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: ord2.version }),
      }),
    ]);

    const statuses = [a1.status, a2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const [raceLotAfter] = await db
      .select()
      .from(lots)
      .where(eq(lots.itemId, raceItem!.id))
      .limit(1);
    expect(Number(raceLotAfter!.reservedQty)).toBeCloseTo(100, 4);
    expect(Number(raceLotAfter!.remainingQty)).toBeCloseTo(100, 4);

    // Cleanup race recipe so subsequent tests on DRINK-YUZU L don't fail
    await db
      .update(recipeVersions)
      .set({ state: "RETIRED" })
      .where(eq(recipeVersions.id, raceRecipe!.id));
  });
});
