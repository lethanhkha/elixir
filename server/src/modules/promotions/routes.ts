import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  createPromotion,
  listPromotions,
  updatePromotion,
} from "./service.js";

export function createPromotionRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));

  router.get(
    "/",
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listPromotions(opts.db);
      return c.json({ data });
    },
  );

  router.post(
    "/",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const data = await createPromotion(opts.db, body);
      return c.json({ data }, 201);
    },
  );

  router.patch(
    "/:id",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const data = await updatePromotion(opts.db, c.req.param("id"), body);
      return c.json({ data });
    },
  );

  return router;
}
