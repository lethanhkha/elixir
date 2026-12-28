import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  approveApproval,
  createApproval,
  listApprovals,
  rejectApproval,
} from "./service.js";

export function createApprovalRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.get(
    "/",
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const status = c.req.query("status");
      const data = await listApprovals(opts.db, status);
      return c.json({ data });
    },
  );

  router.post(
    "/",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await createApproval(
        opts.db,
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.post(
    "/:id/approve",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await approveApproval(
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
    "/:id/reject",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await rejectApproval(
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
