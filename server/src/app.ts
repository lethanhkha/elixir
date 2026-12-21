import crypto from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type pg from "pg";
import { createCatalogRoutes } from "./modules/catalog/routes.js";
import type { AppVariables } from "./modules/identity/middleware.js";
import { createIdentityRoutes } from "./modules/identity/routes.js";
import type { ElixirDb } from "./platform/db.js";

export interface CreateAppOptions {
  db: ElixirDb;
  pool: pg.Pool;
  corsOrigin: string;
  sessionCookieName: string;
  isProduction: boolean;
}

export function createApp(opts: CreateAppOptions) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use("*", async (c, next) => {
    const requestId = c.req.header("x-request-id") ?? crypto.randomUUID();
    c.set("requestId", requestId);
    const start = Date.now();
    await next();
    c.header("x-request-id", requestId);
    if (process.env.NODE_ENV !== "test") {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          requestId,
          method: c.req.method,
          path: c.req.path,
          status: c.res.status,
          durationMs: Date.now() - start,
        }),
      );
    }
  });

  app.use(
    "/api/*",
    cors({
      origin: opts.corsOrigin,
      credentials: true,
      allowHeaders: ["Content-Type", "x-csrf-token", "x-request-id"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  app.get("/health/live", (c) => {
    return c.json({ status: "live" }, 200);
  });

  app.get("/health/ready", async (c) => {
    try {
      await opts.pool.query("SELECT 1");
      return c.json({ status: "ready" }, 200);
    } catch {
      return c.json(
        {
          error: {
            code: "DB_UNAVAILABLE",
            message: "Database connection is not ready.",
            requestId: c.get("requestId"),
          },
        },
        503,
      );
    }
  });

  app.route(
    "/api/v1/staff/auth",
    createIdentityRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
      isProduction: opts.isProduction,
    }),
  );

  app.route("/api/v1/catalog", createCatalogRoutes(opts.db));

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        requestId: c.get("requestId"),
        error: err.message,
      }),
    );
    return c.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Đã xảy ra lỗi hệ thống.",
          requestId: c.get("requestId"),
        },
      },
      500,
    );
  });

  return app;
}
