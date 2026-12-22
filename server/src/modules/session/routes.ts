import { and, eq, gt, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { authSessions, customers } from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import {
  constantTimeEqual,
  generateRandomToken,
  hashSessionToken,
} from "../../platform/security.js";
import type { AppVariables } from "../identity/middleware.js";
import { resolveStaffSession } from "../identity/service.js";

export const CUSTOMER_COOKIE_NAME = "elixir_csid";
const CUSTOMER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedCustomerSession {
  sessionId: string;
  customerId: string;
  displayName: string;
  csrfToken: string;
}

export async function resolveCustomerSession(
  db: ElixirDb,
  rawToken: string,
): Promise<AuthenticatedCustomerSession | null> {
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const [row] = await db
    .select({
      sessionId: authSessions.id,
      customerId: customers.id,
      displayName: customers.displayName,
      csrfSecret: authSessions.csrfSecret,
    })
    .from(authSessions)
    .innerJoin(customers, eq(authSessions.customerId, customers.id))
    .where(
      and(
        eq(authSessions.tokenHash, tokenHash),
        eq(authSessions.realm, "CUSTOMER"),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, now),
      ),
    )
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    sessionId: row.sessionId,
    customerId: row.customerId,
    displayName: row.displayName,
    csrfToken: row.csrfSecret,
  };
}

export function requireCustomerSession(db: ElixirDb) {
  return createMiddleware<{
    Variables: AppVariables & { customerSession?: AuthenticatedCustomerSession };
  }>(async (c, next) => {
    const rawToken = getCookie(c, CUSTOMER_COOKIE_NAME);
    if (!rawToken) {
      return c.json(
        {
          error: {
            code: "AUTH_REQUIRED",
            message: "Phiên khách hàng chưa được khởi tạo.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }
    const session = await resolveCustomerSession(db, rawToken);
    if (!session) {
      return c.json(
        {
          error: {
            code: "SESSION_INVALID",
            message: "Phiên khách hàng không hợp lệ hoặc đã hết hạn.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }
    c.set("customerSession", session);
    await next();
  });
}

export function requireActorSession(
  db: ElixirDb,
  staffCookieName: string,
  options: { requireCsrfOnMutation?: boolean } = { requireCsrfOnMutation: true },
) {
  return createMiddleware<{
    Variables: AppVariables & { customerSession?: AuthenticatedCustomerSession };
  }>(async (c, next) => {
    const staffToken = getCookie(c, staffCookieName);
    const customerToken = getCookie(c, CUSTOMER_COOKIE_NAME);

    const staffSession = staffToken
      ? await resolveStaffSession(db, staffToken)
      : null;
    const customerSession = customerToken
      ? await resolveCustomerSession(db, customerToken)
      : null;

    if (!staffSession && !customerSession) {
      return c.json(
        {
          error: {
            code: "AUTH_REQUIRED",
            message: "Vui lòng khởi tạo phiên làm việc.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }

    if (
      options.requireCsrfOnMutation !== false &&
      c.req.method !== "GET" &&
      c.req.method !== "HEAD"
    ) {
      const csrfHeader = c.req.header("x-csrf-token") ?? "";
      const validStaff =
        staffSession && constantTimeEqual(csrfHeader, staffSession.csrfToken);
      const validCustomer =
        customerSession &&
        constantTimeEqual(csrfHeader, customerSession.csrfToken);
      if (!csrfHeader || (!validStaff && !validCustomer)) {
        return c.json(
          {
            error: {
              code: "CSRF_INVALID",
              message: "Thiếu hoặc sai mã xác thực CSRF.",
              requestId: c.get("requestId"),
            },
          },
          403,
        );
      }
    }

    if (staffSession) c.set("staffSession", staffSession);
    if (customerSession) c.set("customerSession", customerSession);
    await next();
  });
}

export function createSessionRoutes(opts: {
  db: ElixirDb;
  isProduction: boolean;
}) {
  const router = new Hono<{ Variables: AppVariables }>();

  router.get("/", async (c) => {
    const existingRaw = getCookie(c, CUSTOMER_COOKIE_NAME);
    if (existingRaw) {
      const resolved = await resolveCustomerSession(opts.db, existingRaw);
      if (resolved) {
        return c.json({
          data: {
            customerId: resolved.customerId,
            displayName: resolved.displayName,
            csrfToken: resolved.csrfToken,
            realm: "CUSTOMER" as const,
          },
        });
      }
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashSessionToken(rawToken);
    const csrfSecret = generateRandomToken(24);
    const expiresAt = new Date(Date.now() + CUSTOMER_TTL_MS);

    const created = await opts.db.transaction(async (tx) => {
      const [customer] = await tx
        .insert(customers)
        .values({ displayName: "Khách vãng lai" })
        .returning({ id: customers.id, displayName: customers.displayName });

      if (!customer) {
        throw new Error("Failed to create customer");
      }

      await tx.insert(authSessions).values({
        tokenHash,
        customerId: customer.id,
        realm: "CUSTOMER",
        csrfSecret,
        expiresAt,
      });

      return customer;
    });

    setCookie(c, CUSTOMER_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: opts.isProduction,
      sameSite: "Lax",
      path: "/",
      maxAge: Math.floor(CUSTOMER_TTL_MS / 1000),
    });

    return c.json({
      data: {
        customerId: created.id,
        displayName: created.displayName,
        csrfToken: csrfSecret,
        realm: "CUSTOMER" as const,
      },
    });
  });

  return router;
}
