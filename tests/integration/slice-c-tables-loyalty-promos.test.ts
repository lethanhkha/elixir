import "dotenv/config";
import crypto from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  diningTables,
  orderUnits,
  products,
  productVariants,
  tableSessions,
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

describe("Slice C — Table Sessions/QR, Promotions (Largest Remainder + Race), Member Auth & Loyalty", () => {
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
    await db
      .update(tableSessions)
      .set({ closedAt: new Date() })
      .where(isNull(tableSessions.closedAt));
  });

  afterAll(async () => {
    await db
      .update(tableSessions)
      .set({ closedAt: new Date() })
      .where(isNull(tableSessions.closedAt));
    await pool.end();
  });

  it("manages table sessions safely (open, duplicate 409, move, close) and public QR exposes only code/label", async () => {
    const cashier = await loginStaff(app, "cashier");

    const qrRes = await app.request("/api/v1/tables/public/elixir-table-b01");
    expect(qrRes.status).toBe(200);
    const qrJson = (await qrRes.json()) as { data: Record<string, unknown> };
    expect(Object.keys(qrJson.data).sort()).toEqual(["code", "label"]);

    const [b01] = await db
      .select()
      .from(diningTables)
      .where(eq(diningTables.code, "B01"));
    const [b02] = await db
      .select()
      .from(diningTables)
      .where(eq(diningTables.code, "B02"));

    // Open B01
    const open1 = await app.request("/api/v1/table-sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
      },
      body: JSON.stringify({ tableId: b01!.id }),
    });
    expect(open1.status).toBe(201);
    const { data: sess } = (await open1.json()) as {
      data: { id: string; version: number };
    };

    // Duplicate open on B01 -> 409 TABLE_OCCUPIED
    const openDup = await app.request("/api/v1/table-sessions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
      },
      body: JSON.stringify({ tableId: b01!.id }),
    });
    expect(openDup.status).toBe(409);

    // Move B01 -> B02
    const moveRes = await app.request(`/api/v1/table-sessions/${sess.id}/move`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cashier.cookie,
        "x-csrf-token": cashier.csrfToken,
      },
      body: JSON.stringify({
        toTableId: b02!.id,
        expectedVersion: sess.version,
      }),
    });
    expect(moveRes.status).toBe(200);
    const { data: moved } = (await moveRes.json()) as {
      data: { version: number };
    };

    // Close session
    const closeRes = await app.request(
      `/api/v1/table-sessions/${sess.id}/close`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cashier.cookie,
          "x-csrf-token": cashier.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: moved.version }),
      },
    );
    expect(closeRes.status).toBe(200);
  });

  it("enforces promo largest-remainder discount split, usageLimit=1 concurrency race, and member loyalty earn", async () => {
    const manager = await loginStaff(app, "manager");
    const barista = await loginStaff(app, "barista");

    // 1. Member registration enforces >=12 char password
    const shortRes = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: `m_${crypto.randomBytes(3).toString("hex")}`,
        password: "short",
        displayName: "Short Pass",
      }),
    });
    expect(shortRes.status).toBe(422);

    const username = `mem_${crypto.randomBytes(4).toString("hex")}`;
    const regRes = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username,
        password: "MemberStrongPassword#2026",
        displayName: "Thành Viên C",
      }),
    });
    expect(regRes.status).toBe(201);
    const memberCookie = (regRes.headers.get("set-cookie") ?? "").split(";")[0]!;
    const { data: member } = (await regRes.json()) as {
      data: { csrfToken: string; recoveryCode: string };
    };
    expect(member.recoveryCode).toMatch(/^ELX-REC-/);

    // Member cannot access staff endpoint
    const staffDenied = await app.request("/api/v1/reports/sales", {
      headers: { cookie: memberCookie },
    });
    expect(staffDenied.status).toBe(401);

    // 2. Promo largest-remainder split across 3 equal cups using ELIXIR10K (10,000đ)
    const [coldBrew] = await db
      .select()
      .from(products)
      .where(eq(products.code, "DRINK-COLD-BREW"))
      .limit(1);
    const [cbM] = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, coldBrew!.id),
          eq(productVariants.sizeCode, "M"),
        ),
      )
      .limit(1);

    const qb = {
      channel: "PICKUP",
      promoCode: "ELIXIR10K",
      items: [{ variantId: cbM!.id, quantity: 3, optionValueIds: [] }],
    };
    const qr = (await (
      await app.request("/api/v1/quotes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: memberCookie,
          "x-csrf-token": member.csrfToken,
        },
        body: JSON.stringify(qb),
      })
    ).json()) as {
      data: { quoteHash: string; expiresAt: string; discountTotalVnd: string };
    };
    expect(qr.data.discountTotalVnd).toBe("10000");

    const orderRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: memberCookie,
        "x-csrf-token": member.csrfToken,
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        ...qb,
        quoteHash: qr.data.quoteHash,
        quoteExpiresAt: qr.data.expiresAt,
      }),
    });
    expect(orderRes.status).toBe(201);
    const { data: order } = (await orderRes.json()) as {
      data: { id: string; version: number };
    };

    const unitRows = await db
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.orderId, order.id));
    unitRows.sort((a, b) => a.ordinal - b.ordinal);
    expect(unitRows.map((u) => u.discountVnd)).toEqual([3334n, 3333n, 3333n]);

    // 3. Accept -> start -> ready -> deliver all 3 units -> loyalty points earned!
    const acc = (await (
      await app.request(`/api/v1/orders/${order.id}/accept`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: manager.cookie,
          "x-csrf-token": manager.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ expectedVersion: order.version }),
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

    for (const u of acc.data.units) {
      await app.request(`/api/v1/attempts/${u.currentAttemptId}/start`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: u.currentAttemptVersion }),
      });
      await app.request(`/api/v1/attempts/${u.currentAttemptId}/ready`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({ expectedVersion: u.currentAttemptVersion + 1 }),
      });
      await app.request(`/api/v1/units/${u.id}/deliver`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: barista.cookie,
          "x-csrf-token": barista.csrfToken,
        },
        body: JSON.stringify({
          attemptId: u.currentAttemptId,
          expectedVersion: u.currentAttemptVersion + 2,
        }),
      });
    }

    const loyaltyRes = await app.request("/api/v1/me/loyalty", {
      headers: { cookie: memberCookie },
    });
    expect(loyaltyRes.status).toBe(200);
    const { data: loyalty } = (await loyaltyRes.json()) as {
      data: { balancePoints: number; entries: unknown[] };
    };
    expect(loyalty.balancePoints).toBeGreaterThan(0);
    expect(loyalty.entries).toHaveLength(1);

    // 4. Concurrency race: promo with usageLimit = 1
    const raceCode = `ONE${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    await app.request("/api/v1/promotions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: manager.cookie,
        "x-csrf-token": manager.csrfToken,
      },
      body: JSON.stringify({
        code: raceCode,
        name: "1 lượt duy nhất",
        type: "FIXED",
        value: "5000",
        minOrderVnd: "10000",
        usageLimit: 1,
      }),
    });

    const raceQb = {
      channel: "PICKUP",
      promoCode: raceCode,
      items: [{ variantId: cbM!.id, quantity: 1, optionValueIds: [] }],
    };
    const rq = (await (
      await app.request("/api/v1/quotes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: memberCookie,
          "x-csrf-token": member.csrfToken,
        },
        body: JSON.stringify(raceQb),
      })
    ).json()) as { data: { quoteHash: string; expiresAt: string } };

    const [r1, r2] = await Promise.all([
      app.request("/api/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: memberCookie,
          "x-csrf-token": member.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...raceQb,
          quoteHash: rq.data.quoteHash,
          quoteExpiresAt: rq.data.expiresAt,
        }),
      }),
      app.request("/api/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: memberCookie,
          "x-csrf-token": member.csrfToken,
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...raceQb,
          quoteHash: rq.data.quoteHash,
          quoteExpiresAt: rq.data.expiresAt,
        }),
      }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
  });
});
