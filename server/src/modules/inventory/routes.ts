import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  createGoodsReceipt,
  listInventoryItems,
  listInventoryLots,
} from "./service.js";

export function createInventoryRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.get(
    "/items",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listInventoryItems(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/lots",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listInventoryLots(opts.db);
      return c.json({ data });
    },
  );

  router.post(
    "/receipts",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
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
      const result = await createGoodsReceipt(
        opts.db,
        staff.user.id,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, result.status as 201);
    },
  );

  return router;
}
