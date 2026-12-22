import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  addShiftCashEntry,
  closeShift,
  getActiveShiftSummary,
  listShifts,
  openShift,
} from "./service.js";

export function createShiftRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();

  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.get(
    "/",
    requireRoles(["CASHIER", "MANAGER", "OWNER", "BARISTA"]),
    async (c) => {
      const data = await listShifts(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/active",
    requireRoles(["CASHIER", "MANAGER", "OWNER", "BARISTA"]),
    async (c) => {
      const data = await getActiveShiftSummary(opts.db);
      return c.json({ data });
    },
  );

  router.post(
    "/",
    requireCsrf(),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const session = c.get("staffSession")!;
      const data = await openShift(
        opts.db,
        session.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.post(
    "/:id/cash-entries",
    requireCsrf(),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const session = c.get("staffSession")!;
      const data = await addShiftCashEntry(
        opts.db,
        c.req.param("id"),
        session.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.post(
    "/:id/close",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const session = c.get("staffSession")!;
      const data = await closeShift(
        opts.db,
        c.req.param("id"),
        session.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 200);
    },
  );

  return router;
}
