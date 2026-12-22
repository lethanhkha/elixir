import "dotenv/config";
import crypto from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { shifts } from "../../server/db/schema/index.js";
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

describe("Slice A2 — Guest Session, Orders, Shifts, Cash Payment & KDS (Real PG16)", () => {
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

  let variantId = "";
  let optionValueId = "";

  beforeAll(async () => {
    await pool.query("SELECT 1");
    // Close any leftover open shift from interrupted runs so tests start clean
    await db
      .update(shifts)
      .set({
        state: "CLOSED",
        closedAt: new Date(),
        closeReason: "integration-test-reset",
      })
      .where(inArray(shifts.state, ["OPEN", "CLOSING"]));

    const menuRes = await app.request("/api/v1/catalog/menu");
    expect(menuRes.status).toBe(200);
    const menu = (await menuRes.json()) as {
      categories: Array<{
        products: Array<{
          variants: Array<{ id: string }>;
          optionGroups: Array<{ values: Array<{ id: string }> }>;
        }>;
      }>;
    };
    const firstProduct = menu.categories[0]!.products[0]!;
    variantId = firstProduct.variants[0]!.id;
    optionValueId = firstProduct.optionGroups[0]?.values[0]?.id ?? "";
  });

  afterAll(async () => {
    await db
      .update(shifts)
      .set({
        state: "CLOSED",
        closedAt: new Date(),
        closeReason: "integration-test-cleanup",
      })
      .where(inArray(shifts.state, ["OPEN", "CLOSING"]));
    await pool.end();
  });

  it("enforces quote integrity, idempotency replay/reuse, quantity->N units split, and guest isolation", async () => {
    const guestA = await createGuestSession(app);
    const guestB = await createGuestSession(app);

    const quoteBody = {
      channel: "PICKUP",
      pickupAt: new Date(Date.now() + 20 * 60_000).toISOString(),
      items: [
        {
          variantId,
          quantity: 3,
          optionValueIds: optionValueId ? [optionValueId] : [],
          note: "Ít đá",
        },
      ],
    };

    const quoteRes = await app.request("/api/v1/quotes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guestA.cookie,
        "x-csrf-token": guestA.csrfToken,
      },
      body: JSON.stringify(quoteBody),
    });
    expect(quoteRes.status).toBe(200);
    const { data: quote } = (await quoteRes.json()) as {
      data: { quoteHash: string; expiresAt: string; netTotalVnd: string };
    };

    // Tampered quote hash -> 409 QUOTE_CHANGED
    const tamperedRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guestA.cookie,
        "x-csrf-token": guestA.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        ...quoteBody,
        contactName: "Khách A",
        quoteHash: "0".repeat(64),
        quoteExpiresAt: quote.expiresAt,
      }),
    });
    expect(tamperedRes.status).toBe(409);

    // Valid create order with Idempotency-Key
    const idemKey = crypto.randomUUID();
    const orderPayload = {
      ...quoteBody,
      contactName: "Khách A",
      quoteHash: quote.quoteHash,
      quoteExpiresAt: quote.expiresAt,
    };

    const createRes1 = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guestA.cookie,
        "x-csrf-token": guestA.csrfToken,
        "idempotency-key": idemKey,
      },
      body: JSON.stringify(orderPayload),
    });
    expect(createRes1.status).toBe(201);
    const created1 = (await createRes1.json()) as {
      data: { id: string; publicCode: string; units: Array<{ ordinal: number }> };
    };
    expect(created1.data.units).toHaveLength(3);
    expect(created1.data.units.map((u) => u.ordinal)).toEqual([1, 2, 3]);

    // Replay same key + same payload -> returns same order ID
    const createRes2 = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guestA.cookie,
        "x-csrf-token": guestA.csrfToken,
        "idempotency-key": idemKey,
      },
      body: JSON.stringify(orderPayload),
    });
    expect(createRes2.status).toBe(201);
    const created2 = (await createRes2.json()) as { data: { id: string } };
    expect(created2.data.id).toBe(created1.data.id);

    // Reuse same key with different payload -> 409 IDEMPOTENCY_KEY_REUSED
    const reuseRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guestA.cookie,
        "x-csrf-token": guestA.csrfToken,
        "idempotency-key": idemKey,
      },
      body: JSON.stringify({ ...orderPayload, contactName: "Khách Khác" }),
    });
    expect(reuseRes.status).toBe(409);
    const reuseJson = (await reuseRes.json()) as { error: { code: string } };
    expect(reuseJson.error.code).toBe("IDEMPOTENCY_KEY_REUSED");

    // Guest isolation: Guest B cannot read Guest A's order -> 404
    const guestBGet = await app.request(`/api/v1/orders/${created1.data.id}`, {
      headers: { cookie: guestB.cookie },
    });
    expect(guestBGet.status).toBe(404);
  });

  it("enforces single open shift, cash payment shift requirement, RBAC shift close, KDS optimistic concurrency, and zero cost leak", async () => {
    const cashier = await loginStaff(app, "cashier");
    const barista = await loginStaff(app, "barista");
    const manager = await loginStaff(app, "manager");
    const guest = await createGuestSession(app);

    // Guest places a 1-unit order
    const quoteRes = await app.request("/api/v1/quotes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guest.cookie,
        "x-csrf-token": guest.csrfToken,
      },
      body: JSON.stringify({
        channel: "COUNTER",
        items: [{ variantId, quantity: 1, optionValueIds: [] }],
      }),
    });
    const { data: quote } = (await quoteRes.json()) as {
      data: { quoteHash: string; expiresAt: string; netTotalVnd: string };
    };

    const orderRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: guest.cookie,
        "x-csrf-token": guest.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        channel: "COUNTER",
        items: [{ variantId, quantity: 1, optionValueIds: [] }],
        quoteHash: quote.quoteHash,
        quoteExpiresAt: quote.expiresAt,
      }),
    });
    expect(orderRes.status).toBe(201);
    const { data: order } = (await orderRes.json()) as {
      data: { id: string; version: number };
    };

    // Cashier accepts order
    const acceptRes = await app.request(`/api/v1/orders/${order.id}/accept`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({ expectedVersion: order.version }),
    });
    expect(acceptRes.status).toBe(200);
    const { data: acceptedOrder } = (await acceptRes.json()) as {
      data: {
        version: number;
        units: Array<{
          id: string;
          currentAttemptId: string;
          currentAttemptVersion: number;
        }>;
      };
    };

    // Cash payment WITHOUT open shift -> 409 SHIFT_NOT_OPEN
    const noShiftPay = await app.request("/api/v1/payment-intents", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        orderId: order.id,
        method: "CASH",
        expectedVersion: acceptedOrder.version,
        cashTenderedVnd: quote.netTotalVnd,
      }),
    });
    expect(noShiftPay.status).toBe(409);
    const noShiftJson = (await noShiftPay.json()) as { error: { code: string } };
    expect(noShiftJson.error.code).toBe("SHIFT_NOT_OPEN");

    // Cashier opens shift
    const openShiftRes = await app.request("/api/v1/shifts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
      },
      body: JSON.stringify({ registerCode: "MAIN", openingCashVnd: "500000" }),
    });
    expect(openShiftRes.status).toBe(201);
    const { data: shift } = (await openShiftRes.json()) as {
      data: { id: string; version: number };
    };

    // Opening a second shift on MAIN fails -> 409
    const dupShiftRes = await app.request("/api/v1/shifts", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({ registerCode: "MAIN", openingCashVnd: "100000" }),
    });
    expect(dupShiftRes.status).toBe(409);

    // Cash payment WITH open shift -> 201 CAPTURED
    const payRes = await app.request("/api/v1/payment-intents", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        orderId: order.id,
        method: "CASH",
        expectedVersion: acceptedOrder.version,
        cashTenderedVnd: (BigInt(quote.netTotalVnd) + 10000n).toString(),
      }),
    });
    expect(payRes.status).toBe(201);
    const { data: payment } = (await payRes.json()) as {
      data: { state: string; changeVnd: string };
    };
    expect(payment.state).toBe("CAPTURED");
    expect(payment.changeVnd).toBe("10000");

    // KDS queue must not leak cost/recipe fields
    const queueRes = await app.request("/api/v1/preparation/queue", {
      headers: { cookie: barista.cookie },
    });
    expect(queueRes.status).toBe(200);
    const queueText = await queueRes.text();
    expect(queueText).not.toMatch(/unitCost|recipe|inventoryItemId|netVnd/i);

    // Concurrent KDS start with same expectedVersion -> 1 succeeds (200), 1 fails (409)
    const unit = acceptedOrder.units[0]!;
    const [start1, start2] = await Promise.all([
      app.request(`/api/v1/attempts/${unit.currentAttemptId}/start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion }),
      }),
      app.request(`/api/v1/attempts/${unit.currentAttemptId}/start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: unit.currentAttemptVersion }),
      }),
    ]);
    const statuses = [start1.status, start2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Ready -> Deliver
    const readyRes = await app.request(
      `/api/v1/attempts/${unit.currentAttemptId}/ready`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({
          expectedVersion: unit.currentAttemptVersion + 1,
        }),
      },
    );
    expect(readyRes.status).toBe(200);

    const deliverRes = await app.request(`/api/v1/units/${unit.id}/deliver`, {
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
    expect(deliverRes.status).toBe(200);

    // Guest sees DELIVERED + PAID
    const guestCheck = await app.request(`/api/v1/orders/${order.id}`, {
      headers: { cookie: guest.cookie },
    });
    expect(guestCheck.status).toBe(200);
    const { data: tracked } = (await guestCheck.json()) as {
      data: {
        paymentSummary: { paymentStatus: string };
        units: Array<{ status: string }>;
      };
    };
    expect(tracked.paymentSummary.paymentStatus).toBe("PAID");
    expect(tracked.units[0]!.status).toBe("DELIVERED");

    // Cashier cannot close shift -> 403 FORBIDDEN
    const cashierClose = await app.request(`/api/v1/shifts/${shift.id}/close`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
      },
      body: JSON.stringify({
        actualCashVnd: "500000",
        expectedVersion: shift.version,
      }),
    });
    expect(cashierClose.status).toBe(403);

    // Manager closes shift -> 200 with accurate expectedCashVnd & varianceVnd
    const expectedTotal = (500000n + BigInt(quote.netTotalVnd)).toString();
    const managerClose = await app.request(`/api/v1/shifts/${shift.id}/close`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({
        actualCashVnd: expectedTotal,
        reason: "Chốt ca kiểm thử",
        expectedVersion: shift.version,
      }),
    });
    expect(managerClose.status).toBe(200);
    const { data: closedShift } = (await managerClose.json()) as {
      data: { state: string; expectedCashVnd: string; varianceVnd: string };
    };
    expect(closedShift.state).toBe("CLOSED");
    expect(closedShift.expectedCashVnd).toBe(expectedTotal);
    expect(closedShift.varianceVnd).toBe("0");

    // Verify DB check sanity
    const dbCheck = await pool.query(
      "SELECT count(*)::int AS cnt FROM unit_events WHERE order_unit_id = $1",
      [unit.id],
    );
    expect((dbCheck.rows[0] as { cnt: number }).cnt).toBeGreaterThanOrEqual(4);
    void sql;
  });
});
