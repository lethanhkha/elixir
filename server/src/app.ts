import crypto from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type pg from "pg";
import {
  createAuditAdminRoutes,
  createCustomerAdminRoutes,
  createSettingsAdminRoutes,
  createTeamAdminRoutes,
} from "./modules/admin/routes.js";
import { createApprovalRoutes } from "./modules/approvals/routes.js";
import {
  createStaffCatalogRoutes,
  createStaffRecipeRoutes,
} from "./modules/catalog/admin-routes.js";
import { createCatalogRoutes } from "./modules/catalog/routes.js";
import { createMeRoutes, createMemberAuthRoutes } from "./modules/members/routes.js";
import { createPromotionRoutes } from "./modules/promotions/routes.js";
import { createRefundRoutes } from "./modules/refunds/routes.js";
import {
  createTableRoutes,
  createTableSessionRoutes,
} from "./modules/tables/routes.js";
import type { AppVariables } from "./modules/identity/middleware.js";
import { createIdentityRoutes } from "./modules/identity/routes.js";
import { createInventoryRoutes } from "./modules/inventory/routes.js";
import {
  createPublicMediaRoutes,
  createStaffMediaRoutes,
} from "./modules/media/routes.js";
import {
  createMockPaymentWebhookRoutes,
  createMyOrdersRoutes,
  createOrderRoutes,
  createPaymentIntentRoutes,
  createQuoteRoutes,
} from "./modules/orders/routes.js";
import {
  createAttemptRoutes,
  createPreparationRoutes,
  createUnitRoutes,
} from "./modules/preparation/routes.js";
import { createReportRoutes } from "./modules/reports/routes.js";
import { createSessionRoutes } from "./modules/session/routes.js";
import { createShiftRoutes } from "./modules/shifts/routes.js";
import type { ElixirDb } from "./platform/db.js";
import { AppError } from "./platform/errors.js";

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
      allowHeaders: [
        "Content-Type",
        "x-csrf-token",
        "x-request-id",
        "idempotency-key",
      ],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  app.use("/api/v1/session", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/orders/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/my/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/shifts/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/preparation/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/payment-intents/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/inventory/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/staff/catalog/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/staff/recipes/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/reports/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/approvals/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/refunds/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/me/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/api/v1/promotions/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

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
  app.route(
    "/api/v1/staff/catalog",
    createStaffCatalogRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/recipes",
    createStaffRecipeRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/media",
    createStaffMediaRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route("/media", createPublicMediaRoutes());
  app.route(
    "/api/v1/session",
    createSessionRoutes({ db: opts.db, isProduction: opts.isProduction }),
  );
  app.route(
    "/api/v1/shifts",
    createShiftRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/quotes",
    createQuoteRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/orders",
    createOrderRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/my/orders",
    createMyOrdersRoutes({ db: opts.db }),
  );
  app.route(
    "/api/v1/payment-intents",
    createPaymentIntentRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/preparation",
    createPreparationRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/attempts",
    createAttemptRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/units",
    createUnitRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/inventory",
    createInventoryRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/reports",
    createReportRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/integrations/mock-payment",
    createMockPaymentWebhookRoutes({ db: opts.db }),
  );
  app.route(
    "/api/v1/approvals",
    createApprovalRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/refunds",
    createRefundRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/tables",
    createTableRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/table-sessions",
    createTableSessionRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/auth",
    createMemberAuthRoutes({
      db: opts.db,
      isProduction: opts.isProduction,
    }),
  );
  app.route("/api/v1/me", createMeRoutes({ db: opts.db }));
  app.route(
    "/api/v1/promotions",
    createPromotionRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/customers",
    createCustomerAdminRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/team",
    createTeamAdminRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/audit",
    createAuditAdminRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );
  app.route(
    "/api/v1/staff/settings",
    createSettingsAdminRoutes({
      db: opts.db,
      sessionCookieName: opts.sessionCookieName,
    }),
  );

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(
        {
          error: {
            code: err.code,
            message: err.message,
            fieldErrors: err.fieldErrors ?? [],
            requestId: c.get("requestId"),
          },
        },
        err.status as 400 | 401 | 403 | 404 | 409 | 422 | 501,
      );
    }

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
