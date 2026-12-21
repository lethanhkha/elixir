import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../server/src/app.js";
import { createDbPool } from "../../server/src/platform/db.js";

describe("Elixir API Core — Health, Staff Auth (CSRF) & Public Catalog (Real PG16)", () => {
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
    // Ensure connection works before running tests
    await pool.query("SELECT 1");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("GET /health/ready returns 200 ready when PG16 is reachable", async () => {
    const res = await app.request("/health/ready");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("ready");
  });

  it("GET /api/v1/catalog/menu returns 5 categories and 10 products with zero recipe/cost leaks", async () => {
    const res = await app.request("/api/v1/catalog/menu");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      categories: Array<{ products: unknown[] }>;
    };
    expect(body.categories).toHaveLength(5);
    const totalProducts = body.categories.reduce(
      (sum, c) => sum + c.products.length,
      0,
    );
    expect(totalProducts).toBe(10);

    const serialized = JSON.stringify(body);
    expect(serialized).not.toMatch(/recipe/i);
    expect(serialized).not.toMatch(/unitCost/i);
    expect(serialized).not.toMatch(/passwordHash/i);
    expect(serialized).not.toMatch(/activeRecipeVersionId/i);
  });

  it("enforces staff login, HttpOnly cookie, live /me, CSRF check on /logout, and immediate session revocation", async () => {
    // 1. Bad password -> 401
    const badRes = await app.request("/api/v1/staff/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ login: "cashier", password: "wrong-password" }),
    });
    expect(badRes.status).toBe(401);

    // 2. Valid login -> 200 + HttpOnly cookie + csrfToken
    const loginRes = await app.request("/api/v1/staff/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        login: "cashier",
        password: process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026",
      }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("elixir_sid=");
    expect(setCookie).toContain("HttpOnly");
    const cookiePair = setCookie.split(";")[0]!;
    const loginJson = (await loginRes.json()) as {
      user: { login: string; roles: string[] };
      csrfToken: string;
    };
    expect(loginJson.user.login).toBe("cashier");
    expect(loginJson.user.roles).toContain("CASHIER");
    expect(loginJson.csrfToken.length).toBeGreaterThanOrEqual(16);

    // 3. /me without cookie -> 401
    const unauthMe = await app.request("/api/v1/staff/auth/me");
    expect(unauthMe.status).toBe(401);

    // 4. /me with cookie -> 200
    const meRes = await app.request("/api/v1/staff/auth/me", {
      headers: { cookie: cookiePair },
    });
    expect(meRes.status).toBe(200);
    const meJson = (await meRes.json()) as { user: { roles: string[] } };
    expect(meJson.user.roles).toContain("CASHIER");

    // 5. /logout without CSRF -> 403
    const logoutNoCsrf = await app.request("/api/v1/staff/auth/logout", {
      method: "POST",
      headers: { cookie: cookiePair },
    });
    expect(logoutNoCsrf.status).toBe(403);

    // 6. /logout with valid CSRF -> 200, and /me immediately returns 401
    const logoutOk = await app.request("/api/v1/staff/auth/logout", {
      method: "POST",
      headers: {
        cookie: cookiePair,
        "x-csrf-token": loginJson.csrfToken,
      },
    });
    expect(logoutOk.status).toBe(200);

    const meAfterLogout = await app.request("/api/v1/staff/auth/me", {
      headers: { cookie: cookiePair },
    });
    expect(meAfterLogout.status).toBe(401);
  });
});
