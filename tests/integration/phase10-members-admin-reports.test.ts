import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { products, productVariants } from "../../server/db/schema/index.js";
import { createApp } from "../../server/src/app.js";
import { createDbPool } from "../../server/src/platform/db.js";

type StaffSession = { cookie: string; csrfToken: string };

function authHeaders(session: StaffSession) {
  return {
    "content-type": "application/json",
    cookie: session.cookie,
    "x-csrf-token": session.csrfToken,
  };
}

async function loginStaff(
  app: ReturnType<typeof createApp>,
  login: string,
  password = process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026",
): Promise<StaffSession> {
  const res = await app.request("/api/v1/staff/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ login, password }),
  });
  expect(res.status).toBe(200);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
  const json = (await res.json()) as { csrfToken: string };
  return { cookie, csrfToken: json.csrfToken };
}

describe("Phase 10 — Member Portal, Owner Team RBAC, Customer Point Reversal, Audit, Settings & CSV Export", () => {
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

  const suffix = crypto.randomBytes(4).toString("hex").toLowerCase();
  let owner: StaffSession;
  let manager: StaffSession;
  let waterProductId = "";
  let waterVariantId = "";

  beforeAll(async () => {
    await pool.query("SELECT 1");
    owner = await loginStaff(app, "owner");
    manager = await loginStaff(app, "manager");
    const [p] = await db
      .select()
      .from(products)
      .where(eq(products.code, "DRINK-WATER"))
      .limit(1);
    waterProductId = p!.id;
    const [v] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, waterProductId))
      .limit(1);
    waterVariantId = v!.id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it("supports member registration, saved drinks CRUD, account recovery, and manager reasoned point reversal", async () => {
    const username = `p10_${suffix}`;
    const regRes = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        displayName: "Khách Thành Viên P10",
        username,
        password: "InitialPassword#2026",
      }),
    });
    expect(regRes.status).toBe(201);
    const memberCookie = (regRes.headers.get("set-cookie") ?? "").split(";")[0]!;
    const { data: regData } = (await regRes.json()) as {
      data: { customerId: string; recoveryCode: string };
    };

    // Save drink
    const saveDrinkRes = await app.request("/api/v1/me/saved-drinks", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: memberCookie,
      },
      body: JSON.stringify({
        label: "Nước suối lạnh buổi sáng",
        productId: waterProductId,
        variantId: waterVariantId,
        optionValueIds: [],
      }),
    });
    expect(saveDrinkRes.status).toBe(201);
    const { data: savedDrink } = (await saveDrinkRes.json()) as {
      data: { id: string };
    };

    const listSaved = await app.request("/api/v1/me/saved-drinks", {
      headers: { cookie: memberCookie },
    });
    expect(listSaved.status).toBe(200);
    const { data: savedRows } = (await listSaved.json()) as {
      data: Array<{ id: string; canReorder: boolean }>;
    };
    expect(savedRows.some((d) => d.id === savedDrink.id)).toBe(true);

    // Recover account using one-time recovery code
    const recoverRes = await app.request("/api/v1/auth/recover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username,
        recoveryCode: regData.recoveryCode,
        newPassword: "NewStrongPassword#2026",
      }),
    });
    expect(recoverRes.status).toBe(200);

    // Re-using same recovery code must fail
    const recoverAgain = await app.request("/api/v1/auth/recover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username,
        recoveryCode: regData.recoveryCode,
        newPassword: "AnotherPassword#2026",
      }),
    });
    expect(recoverAgain.status).toBe(401);

    // Manager reverses points with reason (nullable order_id works!)
    const revRes = await app.request(
      `/api/v1/staff/customers/${regData.customerId}/points/reverse`,
      {
        method: "POST",
        headers: authHeaders(manager),
        body: JSON.stringify({
          points: 5,
          reason: "Điều chỉnh điểm thử nghiệm P10",
        }),
      },
    );
    expect(revRes.status).toBe(200);
    const { data: revData } = (await revRes.json()) as {
      data: { balancePoints: number };
    };
    expect(revData.balancePoints).toBe(-5);
  });

  it("enforces OWNER-only team RBAC, immediate session revocation on lock, audit log, settings, and CSV export", async () => {
    // Manager MUST get 403 on /api/v1/staff/team
    const managerTeamRes = await app.request("/api/v1/staff/team", {
      headers: authHeaders(manager),
    });
    expect(managerTeamRes.status).toBe(403);

    // Owner creates temporary staff user
    const staffLogin = `temp_${suffix}`;
    const createRes = await app.request("/api/v1/staff/team", {
      method: "POST",
      headers: authHeaders(owner),
      body: JSON.stringify({
        login: staffLogin,
        displayName: "Nhân Viên Tạm P10",
        password: "TempPassword#2026",
        roles: ["CASHIER"],
      }),
    });
    expect(createRes.status).toBe(201);
    const { data: created } = (await createRes.json()) as {
      data: { id: string };
    };

    // Temp staff logs in -> works
    const tempSess = await loginStaff(app, staffLogin, "TempPassword#2026");
    const meBefore = await app.request("/api/v1/staff/auth/me", {
      headers: { cookie: tempSess.cookie },
    });
    expect(meBefore.status).toBe(200);

    // Owner locks temp staff -> active session immediately revoked (401)
    const lockRes = await app.request(`/api/v1/staff/team/${created.id}`, {
      method: "PATCH",
      headers: authHeaders(owner),
      body: JSON.stringify({ active: false }),
    });
    expect(lockRes.status).toBe(200);

    const meAfter = await app.request("/api/v1/staff/auth/me", {
      headers: { cookie: tempSess.cookie },
    });
    expect(meAfter.status).toBe(401);

    // Audit log & settings & CSV export
    const auditRes = await app.request("/api/v1/staff/audit?action=STAFF", {
      headers: authHeaders(manager),
    });
    expect(auditRes.status).toBe(200);

    const settingsGet = await app.request("/api/v1/staff/settings", {
      headers: authHeaders(manager),
    });
    expect(settingsGet.status).toBe(200);

    const csvRes = await app.request("/api/v1/reports/sales/export.csv", {
      headers: authHeaders(manager),
    });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText).toContain("Doanh thu thuần");

    const shiftsRes = await app.request("/api/v1/reports/shifts", {
      headers: authHeaders(manager),
    });
    expect(shiftsRes.status).toBe(200);

    const traceRes = await app.request("/api/v1/reports/trace", {
      headers: authHeaders(manager),
    });
    expect(traceRes.status).toBe(200);
  });
});
