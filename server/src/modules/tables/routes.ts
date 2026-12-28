import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  closeTableSession,
  getPublicTableByQr,
  listTablesWithSessions,
  moveTableSession,
  openTableSession,
  transferTableSession,
} from "./service.js";

export function createTableRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();

  // Public QR resolver: returns ONLY { code, label } (no session/orders)
  router.get("/public/:qrPublicId", async (c) => {
    const data = await getPublicTableByQr(opts.db, c.req.param("qrPublicId"));
    return c.json({ data });
  });

  router.get(
    "/",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listTablesWithSessions(opts.db);
      return c.json({ data });
    },
  );

  return router;
}

export function createTableSessionRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["CASHIER", "MANAGER", "OWNER"]));

  router.post("/", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await openTableSession(opts.db, staff.user.id, body);
    return c.json({ data }, 201);
  });

  router.post("/:id/move", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await moveTableSession(
      opts.db,
      c.req.param("id"),
      staff.user.id,
      body,
    );
    return c.json({ data });
  });

  router.post("/:id/transfer", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await transferTableSession(
      opts.db,
      c.req.param("id"),
      staff.user.id,
      body,
      c.get("requestId"),
    );
    return c.json({ data });
  });

  router.post("/:id/close", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await closeTableSession(
      opts.db,
      c.req.param("id"),
      staff.user.id,
      body,
    );
    return c.json({ data });
  });

  return router;
}
