import { Hono } from "hono";
import { AppError } from "../../platform/errors.js";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  type AuthenticatedCustomerSession,
  requireActorSession,
  requireCustomerSession,
} from "../session/routes.js";
import {
  acceptOrder,
  createCashPaymentIntent,
  createOrder,
  createQuote,
  getCustomerOrderDetail,
  getStaffOrderDetail,
  listCustomerOrders,
  listStaffOrders,
  rejectOrder,
} from "./service.js";

type OrderVars = AppVariables & {
  customerSession?: AuthenticatedCustomerSession;
};

export function createQuoteRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: OrderVars }>();
  router.use("*", requireActorSession(opts.db, opts.sessionCookieName));

  router.post("/", async (c) => {
    const body = await c.req.json().catch(() => null);
    const data = await createQuote(opts.db, body);
    return c.json({ data }, 200);
  });

  return router;
}

export function createMyOrdersRoutes(opts: { db: ElixirDb }) {
  const router = new Hono<{ Variables: OrderVars }>();
  router.use("*", requireCustomerSession(opts.db));

  router.get("/", async (c) => {
    const customer = c.get("customerSession")!;
    const data = await listCustomerOrders(opts.db, customer.customerId);
    return c.json({ data });
  });

  return router;
}

export function createOrderRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: OrderVars }>();

  router.post(
    "/",
    requireActorSession(opts.db, opts.sessionCookieName),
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
      const staff = c.get("staffSession");
      const customer = c.get("customerSession");
      const actor = staff
        ? { userId: staff.user.id }
        : { customerId: customer?.customerId };

      const result = await createOrder(
        opts.db,
        actor,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, result.status as 201);
    },
  );

  router.get(
    "/",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listStaffOrders(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/:id",
    requireActorSession(opts.db, opts.sessionCookieName, {
      requireCsrfOnMutation: false,
    }),
    async (c) => {
      const id = c.req.param("id");
      const staff = c.get("staffSession");
      if (
        staff &&
        staff.user.roles.some((r) =>
          ["CASHIER", "MANAGER", "OWNER"].includes(r),
        )
      ) {
        const data = await getStaffOrderDetail(opts.db, id);
        return c.json({ data });
      }
      const customer = c.get("customerSession");
      if (!customer) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
      }
      const data = await getCustomerOrderDetail(
        opts.db,
        id,
        customer.customerId,
      );
      return c.json({ data });
    },
  );

  router.post(
    "/:id/accept",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireCsrf(),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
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
      const result = await acceptOrder(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, 200);
    },
  );

  router.post(
    "/:id/reject",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireCsrf(),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await rejectOrder(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 200);
    },
  );

  return router;
}

export function createPaymentIntentRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: OrderVars }>();

  router.post(
    "/",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireCsrf(),
    requireRoles(["CASHIER", "MANAGER", "OWNER"]),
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
      const result = await createCashPaymentIntent(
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
