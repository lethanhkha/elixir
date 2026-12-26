import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import { createRefund, getRefundById } from "./service.js";

export function createRefundRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.post(
    "/",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const idempotencyKey = c.req.header("idempotency-key")?.trim();
      if (!idempotencyKey) {
        throw new AppError(
          400,
          "INVALID_INPUT",
          "Thiếu header Idempotency-Key.",
        );
      }
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const result = await createRefund(
        opts.db,
        staff.user.id,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, result.status as 201);
    },
  );

  router.get(
    "/:id",
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getRefundById(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  return router;
}
