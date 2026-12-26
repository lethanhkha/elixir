import "dotenv/config";
import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  inventoryItems,
  lots,
  optionValues,
  products,
  productVariants,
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

async function createApproval(
  app: ReturnType<typeof createApp>,
  staff: { cookie: string; csrfToken: string },
  action: string,
  targetId: string,
  reason = "Kiểm thử Release B",
): Promise<string> {
  const res = await app.request("/api/v1/approvals", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: staff.cookie,
      "x-csrf-token": staff.csrfToken,
    },
    body: JSON.stringify({ action, targetId, reason }),
  });
  expect(res.status).toBe(201);
  const json = (await res.json()) as { data: { id: string } };
  return json.data.id;
}

describe("Slice B — Production, Waste, Stock Counts, Exceptions, Refunds & Traceability S40 (D-02)", () => {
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

  it("TX-04: production transfers exact value (60% yield) and zero-output batch records LOSS with no empty lot", async () => {
    const manager = await loginStaff(app, "manager");
    const [rawMango] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, "INV-MANGO-RAW"))
      .limit(1);
    const [pureeItem] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, "INV-PUREE-MANGO"))
      .limit(1);
    expect(rawMango).toBeDefined();
    expect(pureeItem).toBeDefined();

    // Receipt fresh 1000g raw mango = 30,000đ (30đ/g)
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
        lines: [
          {
            itemId: rawMango!.id,
            qtyBase: "1000.000000",
            totalValue: "30000.000000",
          },
        ],
      }),
    });
    expect(rcpRes.status).toBe(201);
    const { data: rcp } = (await rcpRes.json()) as {
      data: { lotsCreated: Array<{ lotId: string }> };
    };
    const inputLotId = rcp.lotsCreated[0]!.lotId;

    // 1. Produce 600g puree from 1000g? Test with 800g -> 480g puree (24,000đ total, 50đ/g)
    const prodRes = await app.request("/api/v1/inventory/production", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        inputs: [{ lotId: inputLotId, qty: "800.000000" }],
        outputItemId: pureeItem!.id,
        actualOutputQty: "480.000000",
        note: "Test PREP 60% yield",
      }),
    });
    expect(prodRes.status).toBe(201);
    const { data: batch } = (await prodRes.json()) as {
      data: { state: string; outputLotId: string; totalInputValue: string };
    };
    expect(batch.state).toBe("POSTED");
    expect(Number(batch.totalInputValue)).toBeCloseTo(24000, 4);
    expect(batch.outputLotId).toBeTruthy();

    // 2. Zero-output failed batch on remaining 200g (6,000đ) -> no empty lot, LOSS recorded
    const zeroRes = await app.request("/api/v1/inventory/production", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        inputs: [{ lotId: inputLotId, qty: "200.000000" }],
        outputItemId: pureeItem!.id,
        actualOutputQty: "0",
        note: "Zero output failed batch",
      }),
    });
    expect(zeroRes.status).toBe(201);
    const { data: zeroBatch } = (await zeroRes.json()) as {
      data: { state: string; outputLotId: string | null; totalInputValue: string };
    };
    expect(zeroBatch.state).toBe("FAILED_ZERO_OUTPUT");
    expect(zeroBatch.outputLotId).toBeNull();
    expect(Number(zeroBatch.totalInputValue)).toBeCloseTo(6000, 4);
  });

  it("D-02: post-delivery remake, waste, locked stock count shortage, approval single-use, refund guard, and S40 unit trace", async () => {
    const manager = await loginStaff(app, "manager");
    const barista = await loginStaff(app, "barista");

    // Get baseline cost report
    const baseCost = (await (
      await app.request("/api/v1/reports/costs", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: {
        remakeLossVnd: string;
        wasteLossVnd: string;
        countLossVnd: string;
        grossProfitVnd: string;
        afterLossVnd: string;
      };
    };

    // Place & deliver 1x DRINK-MANGO L + TOP-CRYSTAL (50,000đ revenue, 10,100đ COGS)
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

    const qb = {
      channel: "PICKUP",
      items: [
        {
          variantId: mangoL!.id,
          quantity: 1,
          optionValueIds: [toppingOpt!.id],
        },
      ],
    };
    const qr = (await (
      await app.request("/api/v1/quotes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
        },
        body: JSON.stringify(qb),
      })
    ).json()) as { data: { quoteHash: string; expiresAt: string } };

    const or = (await (
      await app.request("/api/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...qb,
          contactName: "D-02 Customer",
          quoteHash: qr.data.quoteHash,
          quoteExpiresAt: qr.data.expiresAt,
        }),
      })
    ).json()) as { data: { id: string; version: number } };

    // MOCK pay 50,000đ
    const payRes = (await (
      await app.request("/api/v1/payment-intents", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          orderId: or.data.id,
          method: "MOCK",
          expectedVersion: or.data.version,
        }),
      })
    ).json()) as { data: { id: string; txnRef: string } };

    await app.request("/api/v1/integrations/mock-payment/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        intentId: payRes.data.id,
        txnRef: payRes.data.txnRef,
        outcome: "SUCCEEDED",
        providerRequestKey: `d02-${crypto.randomUUID()}`,
      }),
    });

    const acc = (await (
      await app.request(`/api/v1/orders/${or.data.id}/accept`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: or.data.version }),
      })
    ).json()) as {
      data: {
        units: Array<{
          id: string;
          currentAttemptId: string;
          currentAttemptVersion: number;
        }>;
      };
    };
    const unit = acc.data.units[0]!;

    // Start -> Ready -> Deliver ORIGINAL attempt
    await app.request(`/api/v1/attempts/${unit.currentAttemptId}/start`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion }),
    });
    await app.request(`/api/v1/attempts/${unit.currentAttemptId}/ready`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion + 1 }),
    });
    await app.request(`/api/v1/units/${unit.id}/deliver`, {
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

    // Post-delivery REMAKE (approval single-use check)
    const remakeApprovalId = await createApproval(
      app,
      manager,
      "UNIT_REMAKE",
      unit.id,
      "Khách phản ánh nhạt vị",
    );
    const remakeRes = await app.request(`/api/v1/units/${unit.id}/remakes`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({
        approvalId: remakeApprovalId,
        reason: "Làm lại miễn phí",
      }),
    });
    expect(remakeRes.status).toBe(201);
    const { data: remakeAttempt } = (await remakeRes.json()) as {
      data: { attemptId: string };
    };

    // Reusing same approvalId -> 409 APPROVAL_CONSUMED
    const reuseAppr = await app.request(`/api/v1/units/${unit.id}/remakes`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({
        approvalId: remakeApprovalId,
        reason: "Thử dùng lại approval",
      }),
    });
    expect(reuseAppr.status).toBe(409);

    // Start -> Ready -> Deliver remake (posts REMAKE_LOSS = 10,100đ, NO extra revenue/COGS)
    await app.request(`/api/v1/attempts/${remakeAttempt.attemptId}/start`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: 1 }),
    });
    await app.request(`/api/v1/attempts/${remakeAttempt.attemptId}/ready`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({ expectedVersion: 2 }),
    });
    await app.request(`/api/v1/units/${unit.id}/deliver`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: barista.cookie,
        "x-csrf-token": barista.csrfToken,
      },
      body: JSON.stringify({
        attemptId: remakeAttempt.attemptId,
        expectedVersion: 3,
      }),
    });

    // Dedicated puree lot (1000g @ 50,000đ = 50đ/g) for clean Waste 300g (15,000đ) + Count shortage 50g (2,500đ)
    const [pureeItem] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.sku, "INV-PUREE-MANGO"))
      .limit(1);
    const [cntLot] = await db
      .insert(lots)
      .values({
        code: `LOT-D02-${crypto.randomBytes(3).toString("hex")}`,
        itemId: pureeItem!.id,
        receivedAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 86_400_000),
        initialQty: "1000.000000",
        initialValue: "50000.000000",
        remainingQty: "1000.000000",
        remainingValue: "50000.000000",
        reservedQty: "0.000000",
        state: "AVAILABLE",
      })
      .returning();

    // Waste 300g = 15,000đ
    const wasteAppr = await createApproval(
      app,
      manager,
      "WASTE",
      cntLot!.id,
      "Hư hỏng bảo quản",
    );
    const wasteRes = await app.request("/api/v1/inventory/waste", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        lotId: cntLot!.id,
        qty: "300.000000",
        approvalId: wasteAppr,
        reason: "Hư hỏng bảo quản",
      }),
    });
    expect(wasteRes.status).toBe(201);

    // Start stock count -> locks lot COUNTING -> blocks waste (409 LOT_COUNTING)
    const cntStart = await app.request("/api/v1/inventory/counts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({ lotIds: [cntLot!.id], note: "Kiểm kê D-02" }),
    });
    expect(cntStart.status).toBe(201);
    const { data: countRow } = (await cntStart.json()) as {
      data: { id: string };
    };

    const blockedAppr = await createApproval(
      app,
      manager,
      "WASTE",
      cntLot!.id,
      "Thử hủy khi đang kiểm kê",
    );
    const blockedWaste = await app.request("/api/v1/inventory/waste", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        lotId: cntLot!.id,
        qty: "10.000000",
        approvalId: blockedAppr,
        reason: "Thử hủy khi đang kiểm kê",
      }),
    });
    expect(blockedWaste.status).toBe(409);

    // Submit shortage 50g (700g -> 650g = -2,500đ) and post
    await app.request(`/api/v1/inventory/counts/${countRow.id}/submit`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({
        lines: [{ lotId: cntLot!.id, countedQty: "650.000000" }],
      }),
    });

    const postAppr = await createApproval(
      app,
      manager,
      "STOCK_COUNT_POST",
      countRow.id,
      "Duyệt kiểm kê thiếu 50g",
    );
    const postRes = await app.request(
      `/api/v1/inventory/counts/${countRow.id}/post`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
        },
        body: JSON.stringify({ approvalId: postAppr }),
      },
    );
    expect(postRes.status).toBe(200);

    // Verify D-02 exact cost report deltas
    const finalCost = (await (
      await app.request("/api/v1/reports/costs", {
        headers: { cookie: manager.cookie },
      })
    ).json()) as {
      data: {
        remakeLossVnd: string;
        wasteLossVnd: string;
        countLossVnd: string;
        grossProfitVnd: string;
        afterLossVnd: string;
      };
    };

    expect(
      Number(finalCost.data.remakeLossVnd) - Number(baseCost.data.remakeLossVnd),
    ).toBeCloseTo(10100, 4);
    expect(
      Number(finalCost.data.wasteLossVnd) - Number(baseCost.data.wasteLossVnd),
    ).toBeCloseTo(15000, 4);
    expect(
      Number(finalCost.data.countLossVnd) - Number(baseCost.data.countLossVnd),
    ).toBeCloseTo(2500, 4);
    expect(
      Number(finalCost.data.grossProfitVnd) -
        Number(baseCost.data.grossProfitVnd),
    ).toBeCloseTo(39900, 4);
    expect(
      Number(finalCost.data.afterLossVnd) - Number(baseCost.data.afterLossVnd),
    ).toBeCloseTo(12300, 4);

    // Verify S40 Unit Traceability returns both ORIGINAL and REMAKE attempts with movements
    const traceRes = await app.request(
      `/api/v1/reports/trace/units/${unit.id}`,
      { headers: { cookie: manager.cookie } },
    );
    expect(traceRes.status).toBe(200);
    const { data: trace } = (await traceRes.json()) as {
      data: {
        attempts: Array<{ kind: string; movements: Array<{ lotCode: string }> }>;
      };
    };
    expect(trace.attempts).toHaveLength(2);
    expect(trace.attempts[0]!.kind).toBe("ORIGINAL");
    expect(trace.attempts[1]!.kind).toBe("REMAKE");
    expect(trace.attempts[0]!.movements.length).toBeGreaterThan(0);

    // Refund full 50,000đ succeeds, second refund hits 409 REFUND_LIMIT_EXCEEDED
    const refAppr1 = await createApproval(
      app,
      manager,
      "REFUND",
      payRes.data.id,
      "Hoàn tiền kiểm thử",
    );
    const ref1 = await app.request("/api/v1/refunds", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        paymentIntentId: payRes.data.id,
        approvalId: refAppr1,
        reason: "Hoàn tiền kiểm thử",
      }),
    });
    expect(ref1.status).toBe(201);

    const refAppr2 = await createApproval(
      app,
      manager,
      "REFUND",
      payRes.data.id,
      "Thử hoàn vượt trần",
    );
    const ref2 = await app.request("/api/v1/refunds", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        paymentIntentId: payRes.data.id,
        approvalId: refAppr2,
        reason: "Thử hoàn vượt trần",
      }),
    });
    expect(ref2.status).toBe(409);
  });
});
