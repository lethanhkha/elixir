import type { StaffRole } from "@elixir/contracts";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { ElixirDb } from "../../platform/db.js";
import { constantTimeEqual } from "../../platform/security.js";
import {
  type AuthenticatedStaffSession,
  resolveStaffSession,
} from "./service.js";

export interface AppVariables {
  requestId: string;
  staffSession?: AuthenticatedStaffSession;
}

export function requireStaffSession(
  db: ElixirDb,
  sessionCookieName: string,
) {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const rawToken = getCookie(c, sessionCookieName);
    if (!rawToken) {
      return c.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Vui lòng đăng nhập tài khoản nội bộ.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }

    const session = await resolveStaffSession(db, rawToken);
    if (!session) {
      return c.json(
        {
          error: {
            code: "SESSION_INVALID",
            message: "Phiên đăng nhập đã hết hạn hoặc bị thu hồi.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }

    c.set("staffSession", session);
    await next();
  });
}

export function requireCsrf() {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const session = c.get("staffSession");
    const csrfHeader = c.req.header("x-csrf-token") ?? "";
    if (!session || !csrfHeader || !constantTimeEqual(csrfHeader, session.csrfToken)) {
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
    await next();
  });
}

export function requireRoles(allowed: readonly StaffRole[]) {
  return createMiddleware<{ Variables: AppVariables }>(async (c, next) => {
    const session = c.get("staffSession");
    if (!session) {
      return c.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Chưa xác thực nhân viên.",
            requestId: c.get("requestId"),
          },
        },
        401,
      );
    }
    const hasRole = session.user.roles.some((r) => allowed.includes(r));
    if (!hasRole) {
      return c.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "Bạn không có quyền thực hiện thao tác này.",
            requestId: c.get("requestId"),
          },
        },
        403,
      );
    }
    await next();
  });
}
