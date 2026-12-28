import argon2 from "argon2";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  auditLog,
  authSessions,
  customers,
  loyaltyAccounts,
  loyaltyEntries,
  orders,
  shopConfig,
  userRoles,
  users,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";

const StaffRoleSchema = z.enum([
  "OWNER",
  "MANAGER",
  "CASHIER",
  "BARISTA",
  "INVENTORY",
]);

const ReversePointsSchema = z.object({
  points: z.number().int().min(1).max(1_000_000),
  reason: z.string().trim().min(3).max(200),
  orderId: z.string().uuid().optional(),
});

const CreateTeamMemberSchema = z.object({
  login: z.string().trim().min(3).max(40),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  roles: z.array(StaffRoleSchema).min(1),
});

const UpdateTeamMemberSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  active: z.boolean().optional(),
  roles: z.array(StaffRoleSchema).min(1).optional(),
});

const ResetStaffPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
});

const UpdateSettingsSchema = z.object({
  brandName: z.string().trim().min(2).max(80).optional(),
  openHour: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  closeHour: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  pickupNoticeMinutes: z.number().int().min(5).max(180).optional(),
});

export function createCustomerAdminRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/", async (c) => {
    const q = c.req.query("q")?.trim();
    const rows = await opts.db
      .select({
        id: customers.id,
        userId: customers.userId,
        displayName: customers.displayName,
        createdAt: customers.createdAt,
        login: users.loginNormalized,
        active: users.active,
        balancePoints: loyaltyAccounts.balancePoints,
      })
      .from(customers)
      .leftJoin(users, eq(customers.userId, users.id))
      .leftJoin(loyaltyAccounts, eq(loyaltyAccounts.customerId, customers.id))
      .where(
        and(
          sql`${customers.userId} IS NOT NULL`,
          q
            ? or(
                ilike(customers.displayName, `%${q}%`),
                ilike(users.loginNormalized, `%${q}%`),
              )
            : undefined,
        ),
      )
      .orderBy(desc(customers.createdAt))
      .limit(100);

    return c.json({
      data: rows.map((r) => ({
        id: r.id,
        username: r.login ?? null,
        displayName: r.displayName,
        active: r.active ?? true,
        balancePoints: r.balancePoints ?? 0,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  router.get("/:id", async (c) => {
    const customerId = c.req.param("id");
    const [cust] = await opts.db
      .select({
        id: customers.id,
        userId: customers.userId,
        displayName: customers.displayName,
        createdAt: customers.createdAt,
        username: users.loginNormalized,
        active: users.active,
      })
      .from(customers)
      .leftJoin(users, eq(customers.userId, users.id))
      .where(eq(customers.id, customerId))
      .limit(1);
    if (!cust) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy thành viên.");
    }

    const [account] = await opts.db
      .select()
      .from(loyaltyAccounts)
      .where(eq(loyaltyAccounts.customerId, customerId))
      .limit(1);

    const entries = account
      ? await opts.db
          .select()
          .from(loyaltyEntries)
          .where(eq(loyaltyEntries.accountId, account.id))
          .orderBy(desc(loyaltyEntries.createdAt))
          .limit(50)
      : [];

    const memberOrders = await opts.db
      .select({
        id: orders.id,
        publicCode: orders.publicCode,
        channel: orders.channel,
        admissionStatus: orders.admissionStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.customerId, customerId))
      .orderBy(desc(orders.createdAt))
      .limit(30);

    return c.json({
      data: {
        id: cust.id,
        username: cust.username ?? null,
        displayName: cust.displayName,
        active: cust.active ?? true,
        createdAt: cust.createdAt.toISOString(),
        balancePoints: account?.balancePoints ?? 0,
        entries: entries.map((e) => ({
          id: e.id,
          orderId: e.orderId,
          kind: e.kind,
          signedPoints: e.signedPoints,
          note: e.note,
          createdAt: e.createdAt.toISOString(),
        })),
        orders: memberOrders.map((o) => ({
          id: o.id,
          publicCode: o.publicCode,
          channel: o.channel,
          admissionStatus: o.admissionStatus,
          createdAt: o.createdAt.toISOString(),
        })),
      },
    });
  });

  router.post("/:id/points/reverse", requireCsrf(), async (c) => {
    const customerId = c.req.param("id");
    const parsed = ReversePointsSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Vui lòng nhập số điểm dương và lý do đảo điểm (>= 3 ký tự).",
      );
    }
    const staff = c.get("staffSession")!;

    const result = await opts.db.transaction(async (tx) => {
      const [account] = await tx
        .select()
        .from(loyaltyAccounts)
        .where(eq(loyaltyAccounts.customerId, customerId))
        .for("update")
        .limit(1);
      if (!account) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy sổ điểm.");
      }

      const delta = -parsed.data.points;
      const newBalance = account.balancePoints + delta;

      const [updated] = await tx
        .update(loyaltyAccounts)
        .set({
          balancePoints: newBalance,
          version: account.version + 1,
        })
        .where(eq(loyaltyAccounts.id, account.id))
        .returning();

      const [entry] = await tx
        .insert(loyaltyEntries)
        .values({
          accountId: account.id,
          orderId: parsed.data.orderId ?? null,
          kind: "REVERSAL",
          signedPoints: delta,
          note: parsed.data.reason,
        })
        .returning();

      await recordAudit(tx, {
        actorUserId: staff.user.id,
        action: "LOYALTY_POINTS_REVERSED",
        objectType: "loyalty_account",
        objectId: account.id,
        reason: parsed.data.reason,
        requestId: c.get("requestId"),
        safeChanges: {
          customerId,
          delta,
          balancePoints: updated!.balancePoints,
        },
      });

      return {
        balancePoints: updated!.balancePoints,
        entry: {
          id: entry!.id,
          kind: entry!.kind,
          signedPoints: entry!.signedPoints,
          note: entry!.note,
          createdAt: entry!.createdAt.toISOString(),
        },
      };
    });

    return c.json({ data: result });
  });

  return router;
}

export function createTeamAdminRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["OWNER"]));

  router.get("/", async (c) => {
    const staffRows = await opts.db
      .select({
        id: users.id,
        login: users.loginNormalized,
        displayName: users.displayName,
        active: users.active,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.kind, "STAFF"))
      .orderBy(desc(users.createdAt));

    const roleRows = await opts.db.select().from(userRoles);
    const rolesByUser = new Map<string, string[]>();
    for (const r of roleRows) {
      const list = rolesByUser.get(r.userId) ?? [];
      list.push(r.role);
      rolesByUser.set(r.userId, list);
    }

    return c.json({
      data: staffRows.map((u) => ({
        id: u.id,
        login: u.login,
        displayName: u.displayName,
        active: u.active,
        roles: rolesByUser.get(u.id) ?? [],
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
      })),
    });
  });

  router.post("/", requireCsrf(), async (c) => {
    const parsed = CreateTeamMemberSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Thông tin nhân viên không hợp lệ (mật khẩu >= 8 ký tự, chọn ít nhất 1 vai trò).",
      );
    }
    const staff = c.get("staffSession")!;
    const loginNormalized = parsed.data.login.toLowerCase();
    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
    });

    try {
      const created = await opts.db.transaction(async (tx) => {
        const [u] = await tx
          .insert(users)
          .values({
            loginNormalized,
            displayName: parsed.data.displayName,
            passwordHash,
            kind: "STAFF",
            active: true,
          })
          .returning();

        const uniqueRoles = Array.from(new Set(parsed.data.roles));
        await tx.insert(userRoles).values(
          uniqueRoles.map((role) => ({
            userId: u!.id,
            role,
          })),
        );

        await recordAudit(tx, {
          actorUserId: staff.user.id,
          action: "STAFF_USER_CREATED",
          objectType: "user",
          objectId: u!.id,
          requestId: c.get("requestId"),
          safeChanges: { login: loginNormalized, roles: uniqueRoles },
        });

        return {
          id: u!.id,
          login: u!.loginNormalized,
          displayName: u!.displayName,
          active: u!.active,
          roles: uniqueRoles,
          createdAt: u!.createdAt.toISOString(),
        };
      });

      return c.json({ data: created }, 201);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new AppError(409, "CONFLICT", "Tên đăng nhập đã tồn tại.");
      }
      throw err;
    }
  });

  router.get("/:id", async (c) => {
    const id = c.req.param("id");
    const [u] = await opts.db
      .select({
        id: users.id,
        login: users.loginNormalized,
        displayName: users.displayName,
        active: users.active,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(and(eq(users.id, id), eq(users.kind, "STAFF")))
      .limit(1);
    if (!u) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhân viên.");
    }

    const roles = await opts.db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, id));

    const recentAudit = await opts.db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        objectType: auditLog.objectType,
        reason: auditLog.reason,
        createdAt: auditLog.createdAt,
      })
      .from(auditLog)
      .where(
        or(eq(auditLog.actorUserId, id), eq(auditLog.objectId, id)),
      )
      .orderBy(desc(auditLog.createdAt))
      .limit(20);

    return c.json({
      data: {
        id: u.id,
        login: u.login,
        displayName: u.displayName,
        active: u.active,
        roles: roles.map((r) => r.role),
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
        recentAudit: recentAudit.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        })),
      },
    });
  });

  router.patch("/:id", requireCsrf(), async (c) => {
    const id = c.req.param("id");
    const parsed = UpdateTeamMemberSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(422, "INVALID_INPUT", "Dữ liệu cập nhật không hợp lệ.");
    }
    const staff = c.get("staffSession")!;

    const updated = await opts.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(users)
        .where(and(eq(users.id, id), eq(users.kind, "STAFF")))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhân viên.");
      }

      if (id === staff.user.id && parsed.data.active === false) {
        throw new AppError(
          422,
          "CANNOT_LOCK_SELF",
          "Không thể tự khóa tài khoản Chủ quán đang đăng nhập.",
        );
      }

      const [nextUser] = await tx
        .update(users)
        .set({
          ...(parsed.data.displayName !== undefined
            ? { displayName: parsed.data.displayName }
            : {}),
          ...(parsed.data.active !== undefined
            ? { active: parsed.data.active }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning();

      let finalRoles: string[];
      if (parsed.data.roles) {
        const uniqueRoles = Array.from(new Set(parsed.data.roles));
        await tx.delete(userRoles).where(eq(userRoles.userId, id));
        await tx.insert(userRoles).values(
          uniqueRoles.map((role) => ({ userId: id, role })),
        );
        finalRoles = uniqueRoles;
      } else {
        const r = await tx
          .select({ role: userRoles.role })
          .from(userRoles)
          .where(eq(userRoles.userId, id));
        finalRoles = r.map((x) => x.role);
      }

      // Immediately revoke all active sessions when locking account
      if (parsed.data.active === false) {
        await tx.delete(authSessions).where(eq(authSessions.userId, id));
      }

      await recordAudit(tx, {
        actorUserId: staff.user.id,
        action:
          parsed.data.active === false
            ? "STAFF_USER_LOCKED"
            : "STAFF_USER_UPDATED",
        objectType: "user",
        objectId: id,
        requestId: c.get("requestId"),
        safeChanges: {
          active: nextUser!.active,
          displayName: nextUser!.displayName,
          roles: finalRoles,
        },
      });

      return {
        id: nextUser!.id,
        login: nextUser!.loginNormalized,
        displayName: nextUser!.displayName,
        active: nextUser!.active,
        roles: finalRoles,
      };
    });

    return c.json({ data: updated });
  });

  router.post("/:id/reset-password", requireCsrf(), async (c) => {
    const id = c.req.param("id");
    const parsed = ResetStaffPasswordSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Mật khẩu mới tối thiểu 8 ký tự.",
      );
    }
    const staff = c.get("staffSession")!;
    const passwordHash = await argon2.hash(parsed.data.newPassword, {
      type: argon2.argon2id,
    });

    await opts.db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, id), eq(users.kind, "STAFF")))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhân viên.");
      }

      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, id));
      await tx.delete(authSessions).where(eq(authSessions.userId, id));

      await recordAudit(tx, {
        actorUserId: staff.user.id,
        action: "STAFF_PASSWORD_RESET",
        objectType: "user",
        objectId: id,
        requestId: c.get("requestId"),
      });
    });

    return c.json({ data: { ok: true } });
  });

  return router;
}

export function createAuditAdminRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/", async (c) => {
    const action = c.req.query("action")?.trim();
    const objectType = c.req.query("objectType")?.trim();
    const limit = Math.min(Math.max(Number(c.req.query("limit") ?? 100), 1), 200);

    const rows = await opts.db
      .select({
        id: auditLog.id,
        actorUserId: auditLog.actorUserId,
        actorName: users.displayName,
        actorLogin: users.loginNormalized,
        action: auditLog.action,
        objectType: auditLog.objectType,
        objectId: auditLog.objectId,
        reason: auditLog.reason,
        safeChanges: auditLog.safeChanges,
        requestId: auditLog.requestId,
        createdAt: auditLog.createdAt,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.actorUserId, users.id))
      .where(
        and(
          action ? ilike(auditLog.action, `%${action}%`) : undefined,
          objectType ? eq(auditLog.objectType, objectType) : undefined,
        ),
      )
      .orderBy(desc(auditLog.createdAt))
      .limit(limit);

    return c.json({
      data: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  return router;
}

export function createSettingsAdminRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/", async (c) => {
    const [row] = await opts.db
      .select()
      .from(shopConfig)
      .where(eq(shopConfig.id, 1))
      .limit(1);
    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Chưa có cấu hình cửa hàng.");
    }
    return c.json({
      data: {
        brandName: row.brandName,
        currency: row.currency,
        timezone: row.timezone,
        openHour: row.openHour,
        closeHour: row.closeHour,
        pickupNoticeMinutes: row.pickupNoticeMinutes,
        version: row.version,
        updatedAt: row.updatedAt.toISOString(),
      },
    });
  });

  router.patch("/", requireCsrf(), async (c) => {
    const parsed = UpdateSettingsSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(422, "INVALID_INPUT", "Cấu hình không hợp lệ.");
    }
    const staff = c.get("staffSession")!;

    const [updated] = await opts.db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(shopConfig)
        .where(eq(shopConfig.id, 1))
        .limit(1);
      if (!current) {
        throw new AppError(404, "NOT_FOUND", "Chưa có cấu hình cửa hàng.");
      }
      const rows = await tx
        .update(shopConfig)
        .set({
          ...(parsed.data.brandName !== undefined
            ? { brandName: parsed.data.brandName }
            : {}),
          ...(parsed.data.openHour !== undefined
            ? { openHour: parsed.data.openHour }
            : {}),
          ...(parsed.data.closeHour !== undefined
            ? { closeHour: parsed.data.closeHour }
            : {}),
          ...(parsed.data.pickupNoticeMinutes !== undefined
            ? { pickupNoticeMinutes: parsed.data.pickupNoticeMinutes }
            : {}),
          version: current.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(shopConfig.id, 1))
        .returning();

      await recordAudit(tx, {
        actorUserId: staff.user.id,
        action: "SHOP_SETTINGS_UPDATED",
        objectType: "shop_config",
        objectId: "1",
        requestId: c.get("requestId"),
        safeChanges: parsed.data,
      });

      return rows;
    });

    return c.json({
      data: {
        brandName: updated!.brandName,
        currency: updated!.currency,
        timezone: updated!.timezone,
        openHour: updated!.openHour,
        closeHour: updated!.closeHour,
        pickupNoticeMinutes: updated!.pickupNoticeMinutes,
        version: updated!.version,
        updatedAt: updated!.updatedAt.toISOString(),
      },
    });
  });

  return router;
}
