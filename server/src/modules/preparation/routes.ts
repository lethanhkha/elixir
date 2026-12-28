import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  cancelOrderUnit,
  deliverOrderUnit,
  getPreparationQueue,
  listProductAvailability,
  markAttemptReady,
  proposeUnitRemake,
  remakeOrderUnit,
  startAttempt,
  toggleProductOutOfStock,
} from "./service.js";

export function createPreparationRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.get(
    "/queue",
    requireRoles(["BARISTA", "CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const items = await getPreparationQueue(opts.db);
      return c.json({ data: { items } });
    },
  );

  router.get(
    "/products",
    requireRoles(["BARISTA", "CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listProductAvailability(opts.db);
      return c.json({ data });
    },
  );

  router.post(
    "/products/:id/out-of-stock",
    requireCsrf(),
    requireRoles(["BARISTA", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => ({}));
      const staff = c.get("staffSession")!;
      const data = await toggleProductOutOfStock(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  return router;
}

export function createAttemptRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.post(
    "/:id/start",
    requireCsrf(),
    requireRoles(["BARISTA", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await startAttempt(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  router.post(
    "/:id/ready",
    requireCsrf(),
    requireRoles(["BARISTA", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await markAttemptReady(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  return router;
}

export function createUnitRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.post(
    "/:id/deliver",
    requireCsrf(),
    requireRoles(["BARISTA", "CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await deliverOrderUnit(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  router.post(
    "/:id/cancel",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await cancelOrderUnit(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  router.post(
    "/:id/remakes",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await remakeOrderUnit(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.post(
    "/:id/remake-proposals",
    requireCsrf(),
    requireRoles(["BARISTA", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await proposeUnitRemake(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  return router;
}
