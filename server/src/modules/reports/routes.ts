import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  getCostReport,
  getInventoryReport,
  getSalesReport,
  getUnitTrace,
} from "./service.js";

export function createReportRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/sales", async (c) => {
    const data = await getSalesReport(
      opts.db,
      c.req.query("from"),
      c.req.query("to"),
    );
    return c.json({ data });
  });

  router.get("/costs", async (c) => {
    const data = await getCostReport(
      opts.db,
      c.req.query("from"),
      c.req.query("to"),
    );
    return c.json({ data });
  });

  router.get("/inventory", async (c) => {
    const data = await getInventoryReport(opts.db);
    return c.json({ data });
  });

  router.get("/trace/units/:id", async (c) => {
    const data = await getUnitTrace(opts.db, c.req.param("id"));
    return c.json({ data });
  });

  return router;
}
