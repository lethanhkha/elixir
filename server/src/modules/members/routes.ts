import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import type { ElixirDb } from "../../platform/db.js";
import type { AppVariables } from "../identity/middleware.js";
import {
  type AuthenticatedCustomerSession,
  CUSTOMER_COOKIE_NAME,
  requireCustomerSession,
} from "../session/routes.js";
import { getMemberLoyalty, loginMember, registerMember } from "./service.js";

const MEMBER_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

export function createMemberAuthRoutes(opts: {
  db: ElixirDb;
  isProduction: boolean;
}) {
  const router = new Hono<{ Variables: AppVariables }>();

  router.post("/register", async (c) => {
    const body = await c.req.json().catch(() => null);
    const { rawSessionToken, response } = await registerMember(opts.db, body);
    setCookie(c, CUSTOMER_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      secure: opts.isProduction,
      sameSite: "Lax",
      path: "/",
      maxAge: MEMBER_COOKIE_MAX_AGE,
    });
    return c.json({ data: response }, 201);
  });

  router.post("/login", async (c) => {
    const body = await c.req.json().catch(() => null);
    const { rawSessionToken, response } = await loginMember(opts.db, body);
    setCookie(c, CUSTOMER_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      secure: opts.isProduction,
      sameSite: "Lax",
      path: "/",
      maxAge: MEMBER_COOKIE_MAX_AGE,
    });
    return c.json({ data: response }, 200);
  });

  router.post("/logout", async (c) => {
    deleteCookie(c, CUSTOMER_COOKIE_NAME, { path: "/" });
    return c.body(null, 204);
  });

  return router;
}

export function createMeRoutes(opts: { db: ElixirDb }) {
  const router = new Hono<{
    Variables: AppVariables & { customerSession?: AuthenticatedCustomerSession };
  }>();
  router.use("*", requireCustomerSession(opts.db));

  router.get("/loyalty", async (c) => {
    const customer = c.get("customerSession")!;
    const data = await getMemberLoyalty(opts.db, customer.customerId);
    return c.json({ data });
  });

  return router;
}
