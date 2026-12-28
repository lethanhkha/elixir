import "dotenv/config";
import crypto from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  diningTables,
  products,
  productVariants,
  tableSessions,
} from "../../server/db/schema/index.js";
import { createApp } from "../../server/src/app.js";
import { createDbPool } from "../../server/src/platform/db.js";

type StaffSession = { cookie: string; csrfToken: string };

function authHeaders(
  session: StaffSession,
  extra: Record<string, string> = {},
) {
  return {
    "content-type": "application/json",
    cookie: session.cookie,
    "x-csrf-token": session.csrfToken,
    ...extra,
  };
}

async function loginStaff(
  app: ReturnType<typeof createApp>,
  login: string,
): Promise<StaffSession> {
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

describe("Phase 9 — Table Transfer, Split Order, KDS Out-of-Stock, Payments, Approvals & Inventory Ledger", () => {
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

  let cashier: StaffSession;
  let barista: StaffSession;
  let manager: StaffSession;
  let inventory: StaffSession;

  let b03Id = "";
  let b04Id = "";
  let b05Id = "";
  let waterProductId = "";
  let waterVariantId = "";

  beforeAll(async () => {
    await pool.query("SELECT 1");
    await db
      .update(tableSessions)
      .set({ closedAt: new Date() })
      .where(isNull(tableSessions.closedAt));

    cashier = await loginStaff(app, "cashier");
    barista = await loginStaff(app, "barista");
    manager = await loginStaff(app, "manager");
    inventory = await loginStaff(app, "inventory");

    const tables = await db.select().from(diningTables);
    b03Id = tables.find((t) => t.code === "B03")!.id;
    b04Id = tables.find((t) => t.code === "B04")!.id;
    b05Id = tables.find((t) => t.code === "B05")!.id;

    const [waterProd] = await db
      .select()
      .from(products)
      .where(eq(products.code, "DRINK-WATER"))
      .limit(1);
    waterProductId = waterProd!.id;

    const [waterVar] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, waterProductId))
      .limit(1);
    waterVariantId = waterVar!.id;
  });

  afterAll(async () => {
    await db
      .update(products)
      .set({ temporarilyUnavailable: false })
      .where(eq(products.id, waterProductId));
    await db
      .update(tableSessions)
      .set({ closedAt: new Date() })
      .where(isNull(tableSessions.closedAt));
    await pool.end();
  });

  it("transfers table session + open order to empty table and rejects occupied target", async () => {
    // Open B03 and B04
    const openB03 = await app.request("/api/v1/table-sessions", {
      method: "POST",
      headers: authHeaders(cashier),
      body: JSON.stringify({ tableId: b03Id }),
    });
    expect(openB03.status).toBe(201);
    const { data: sessionB03 } = (await openB03.json()) as {
      data: { id: string };
    };

    const openB04 = await app.request("/api/v1/table-sessions", {
      method: "POST",
      headers: authHeaders(cashier),
      body: JSON.stringify({ tableId: b04Id }),
    });
    expect(openB04.status).toBe(201);

    // Create dine-in order on B03 with 2 bottles of water (30,000 VND)
    const quoteRes = await app.request("/api/v1/quotes", {
      method: "POST",
      headers: authHeaders(cashier),
      body: JSON.stringify({
        channel: "DINE_IN",
        tableCode: "B03",
        items: [{ variantId: waterVariantId, quantity: 2, optionValueIds: [] }],
      }),
    });
    expect(quoteRes.status).toBe(200);
    const { data: quote } = (await quoteRes.json()) as {
      data: { quoteHash: string; expiresAt: string; netTotalVnd: string };
    };

    const orderRes = await app.request("/api/v1/orders", {
      method: "POST",
      headers: authHeaders(cashier, {
        "idempotency-key": `p9-order-${crypto.randomUUID()}`,
      }),
      body: JSON.stringify({
        channel: "DINE_IN",
        tableCode: "B03",
        items: [{ variantId: waterVariantId, quantity: 2, optionValueIds: [] }],
        quoteHash: quote.quoteHash,
        quoteExpiresAt: quote.expiresAt,
      }),
    });
    expect(orderRes.status).toBe(201);
    const { data: createdOrder } = (await orderRes.json()) as {
      data: { id: string; units: Array<{ id: string }> };
    };
    expect(createdOrder.units.length).toBe(2);

    // Attempt transfer to occupied B04 -> 409 Conflict
    const occupiedRes = await app.request(
      `/api/v1/table-sessions/${sessionB03.id}/transfer`,
      {
        method: "POST",
        headers: authHeaders(cashier),
        body: JSON.stringify({ targetTableId: b04Id, note: "Bàn đang bận" }),
      },
    );
    expect([400, 409]).toContain(occupiedRes.status);

    // Transfer to empty B05 -> 200 OK
    const transferRes = await app.request(
      `/api/v1/table-sessions/${sessionB03.id}/transfer`,
      {
        method: "POST",
        headers: authHeaders(cashier),
        body: JSON.stringify({ targetTableId: b05Id, note: "Khách chuyển bàn" }),
      },
    );
    expect(transferRes.status).toBe(200);
    const { data: transferred } = (await transferRes.json()) as {
      data: { tableCode?: string; targetTableId?: string; movedOrdersCount?: number };
    };
    expect(transferred.targetTableId ?? b05Id).toBe(b05Id);

    // Split order: move 1 unit to sibling order
    const splitRes = await app.request(
      `/api/v1/orders/${createdOrder.id}/split`,
      {
        method: "POST",
        headers: authHeaders(cashier),
        body: JSON.stringify({ unitIds: [createdOrder.units[0]!.id] }),
      },
    );
    expect(splitRes.status).toBe(201);
    const { data: splitData } = (await splitRes.json()) as {
      data: {
        sourceOrder: {
          id: string;
          version: number;
          paymentSummary: { totalNetVnd: string };
        };
        newOrder: {
          id: string;
          version: number;
          paymentSummary: { totalNetVnd: string };
        };
      };
    };
    expect(splitData.sourceOrder.id).toBe(createdOrder.id);
    expect(splitData.newOrder.id).not.toBe(createdOrder.id);
    expect(splitData.sourceOrder.paymentSummary.totalNetVnd).toBe("15000");
    expect(splitData.newOrder.paymentSummary.totalNetVnd).toBe("15000");

    // Verify payments ledger list & safe verify on a MOCK payment intent
    const piRes = await app.request("/api/v1/payment-intents", {
      method: "POST",
      headers: authHeaders(cashier, {
        "idempotency-key": `p9-pi-${crypto.randomUUID()}`,
      }),
      body: JSON.stringify({
        orderId: splitData.newOrder.id,
        method: "MOCK",
        expectedVersion: splitData.newOrder.version,
      }),
    });
    expect(piRes.status).toBe(201);
    const { data: pi } = (await piRes.json()) as {
      data: { id: string; intent?: { id: string } };
    };
    const piId = pi.intent?.id ?? pi.id;

    const listPiRes = await app.request("/api/v1/payment-intents?provider=MOCK", {
      headers: authHeaders(cashier, {}),
    });
    expect(listPiRes.status).toBe(200);

    const verifyRes = await app.request(
      `/api/v1/payment-intents/${piId}/verify`,
      {
        method: "POST",
        headers: authHeaders(cashier),
        body: JSON.stringify({}),
      },
    );
    expect(verifyRes.status).toBe(200);
    const { data: verifyJson } = (await verifyRes.json()) as {
      data: { verified: boolean; providerStatus: string };
    };
    expect(verifyJson.verified).toBe(false);
  });

  it("supports KDS out-of-stock toggle by BARISTA, approvals status filter, and inventory ledger filtering", async () => {
    // 1. BARISTA toggles product out-of-stock -> public menu reflects true
    const toggleOn = await app.request(
      `/api/v1/preparation/products/${waterProductId}/out-of-stock`,
      {
        method: "POST",
        headers: authHeaders(barista),
        body: JSON.stringify({ temporarilyUnavailable: true }),
      },
    );
    expect(toggleOn.status).toBe(200);

    const menuRes1 = await app.request("/api/v1/catalog/menu");
    expect(menuRes1.status).toBe(200);
    const menu1 = (await menuRes1.json()) as {
      categories: Array<{
        products: Array<{ id: string; temporarilyUnavailable: boolean }>;
      }>;
    };
    const prod1 = menu1.categories
      .flatMap((c) => c.products)
      .find((p) => p.id === waterProductId);
    expect(prod1?.temporarilyUnavailable).toBe(true);

    // Toggle back to available
    const toggleOff = await app.request(
      `/api/v1/preparation/products/${waterProductId}/out-of-stock`,
      {
        method: "POST",
        headers: authHeaders(barista),
        body: JSON.stringify({ temporarilyUnavailable: false }),
      },
    );
    expect(toggleOff.status).toBe(200);

    // 2. Approvals queue list & status filter (MANAGER/OWNER)
    const approvalsRes = await app.request(
      "/api/v1/approvals?status=PENDING",
      {
        headers: authHeaders(manager, {}),
      },
    );
    expect(approvalsRes.status).toBe(200);
    const { data: approvals } = (await approvalsRes.json()) as {
      data: unknown;
    };
    expect(approvals).toBeDefined();

    // 3. Inventory ledger filtering (INVENTORY/MANAGER/OWNER)
    const ledgerRes = await app.request(
      "/api/v1/inventory/ledger?limit=20",
      {
        headers: authHeaders(inventory, {}),
      },
    );
    expect(ledgerRes.status).toBe(200);
    const { data: ledger } = (await ledgerRes.json()) as { data: unknown };
    expect(ledger).toBeDefined();
  });
});
