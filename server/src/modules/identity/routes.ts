import {
  StaffLoginRequestSchema,
  StaffMeResponseSchema,
} from "@elixir/contracts";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireCsrf,
  requireStaffSession,
} from "./middleware.js";
import { loginStaff, revokeStaffSession } from "./service.js";

export function createIdentityRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
  isProduction: boolean;
}) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.post("/login", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        {
          error: {
            code: "INVALID_JSON",
            message: "Dữ liệu gửi lên không hợp lệ.",
            requestId: c.get("requestId"),
          },
        },
        400,
      );
    }

    const parsed = StaffLoginRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.",
            requestId: c.get("requestId"),
            details: parsed.error.flatten(),
          },
        },
        400,
      );
    }

    const result = await loginStaff(opts.db, {
      login: parsed.data.login,
      password: parsed.data.password,
      requestId: c.get("requestId"),
    });

    if (!result) {
      return c.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Tên đăng nhập hoặc mật khẩu không đúng.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }

    setCookie(c, opts.sessionCookieName, result.rawToken, {
      httpOnly: true,
      sameSite: "Lax",
      secure: opts.isProduction,
      path: "/",
      maxAge: 12 * 60 * 60,
    });

    const responsePayload = StaffMeResponseSchema.parse({
      user: result.session.user,
      csrfToken: result.session.csrfToken,
    });
    return c.json(responsePayload, 200);
  });

  app.get(
    "/me",
    requireStaffSession(opts.db, opts.sessionCookieName),
    async (c) => {
      const session = c.get("staffSession")!;
      const responsePayload = StaffMeResponseSchema.parse({
        user: session.user,
        csrfToken: session.csrfToken,
      });
      return c.json(responsePayload, 200);
    },
  );

  app.post(
    "/logout",
    requireStaffSession(opts.db, opts.sessionCookieName),
    requireCsrf(),
    async (c) => {
      const session = c.get("staffSession")!;
      await revokeStaffSession(opts.db, {
        sessionId: session.sessionId,
        userId: session.user.id,
        requestId: c.get("requestId"),
      });

      deleteCookie(c, opts.sessionCookieName, {
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        secure: opts.isProduction,
      });

      return c.json({ ok: true }, 200);
    },
  );

  return app;
}
