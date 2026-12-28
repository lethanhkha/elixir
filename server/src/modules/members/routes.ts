import argon2 from "argon2";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import {
  authSessions,
  customers,
  memberRecoveryCodes,
  optionValues,
  orders,
  orderUnits,
  productVariants,
  products,
  savedDrinks,
  users,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import {
  generateRandomToken,
  hashSessionToken,
} from "../../platform/security.js";
import type { AppVariables } from "../identity/middleware.js";
import {
  type AuthenticatedCustomerSession,
  CUSTOMER_COOKIE_NAME,
  requireCustomerSession,
} from "../session/routes.js";
import { getMemberLoyalty, loginMember, registerMember } from "./service.js";

const MEMBER_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

const RecoverSchema = z.object({
  username: z.string().trim().min(3).max(60),
  recoveryCode: z.string().trim().min(6).max(64),
  newPassword: z.string().min(12).max(128),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});

const SavedDrinkCreateSchema = z.object({
  label: z.string().trim().min(1).max(80),
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  optionValueIds: z.array(z.string().uuid()).max(10).default([]),
  note: z.string().trim().max(200).optional(),
});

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

  router.post("/recover", async (c) => {
    const parsed = RecoverSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Vui lòng nhập tên đăng nhập, mã khôi phục và mật khẩu mới tối thiểu 12 ký tự.",
      );
    }

    const loginNormalized = parsed.data.username.toLowerCase();
    const codeHash = hashSessionToken(parsed.data.recoveryCode.trim());
    const passwordHash = await argon2.hash(parsed.data.newPassword, {
      type: argon2.argon2id,
    });

    await opts.db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(
          and(
            eq(users.loginNormalized, loginNormalized),
            eq(users.kind, "MEMBER"),
            eq(users.active, true),
          ),
        )
        .limit(1);
      if (!user) {
        throw new AppError(
          401,
          "INVALID_RECOVERY",
          "Thông tin khôi phục không hợp lệ.",
        );
      }

      const [rec] = await tx
        .select()
        .from(memberRecoveryCodes)
        .where(
          and(
            eq(memberRecoveryCodes.userId, user.id),
            eq(memberRecoveryCodes.codeHash, codeHash),
            isNull(memberRecoveryCodes.consumedAt),
          ),
        )
        .limit(1);
      if (!rec) {
        throw new AppError(
          401,
          "INVALID_RECOVERY",
          "Mã khôi phục không đúng hoặc đã được sử dụng.",
        );
      }

      await tx
        .update(memberRecoveryCodes)
        .set({ consumedAt: new Date() })
        .where(eq(memberRecoveryCodes.id, rec.id));
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, user.id));
      await tx.delete(authSessions).where(eq(authSessions.userId, user.id));
    });

    return c.json({ data: { ok: true } });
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

  router.get("/profile", async (c) => {
    const customer = c.get("customerSession")!;
    const [row] = await opts.db
      .select({
        id: customers.id,
        userId: customers.userId,
        displayName: customers.displayName,
        createdAt: customers.createdAt,
        username: users.loginNormalized,
      })
      .from(customers)
      .leftJoin(users, eq(customers.userId, users.id))
      .where(eq(customers.id, customer.customerId))
      .limit(1);
    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy hồ sơ thành viên.");
    }
    return c.json({
      data: {
        customerId: row.id,
        displayName: row.displayName,
        username: row.username ?? null,
        isMember: Boolean(row.userId),
        createdAt: row.createdAt.toISOString(),
      },
    });
  });

  router.post("/change-password", async (c) => {
    const customer = c.get("customerSession")!;
    const parsed = ChangePasswordSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Mật khẩu mới tối thiểu 12 ký tự.",
      );
    }

    const [cust] = await opts.db
      .select()
      .from(customers)
      .where(eq(customers.id, customer.customerId))
      .limit(1);
    if (!cust?.userId) {
      throw new AppError(401, "UNAUTHORIZED", "Chỉ dành cho thành viên.");
    }

    const [user] = await opts.db
      .select()
      .from(users)
      .where(eq(users.id, cust.userId))
      .limit(1);
    if (!user) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy tài khoản.");
    }

    const valid = await argon2.verify(
      user.passwordHash,
      parsed.data.currentPassword,
    );
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Mật khẩu hiện tại sai.");
    }

    const newHash = await argon2.hash(parsed.data.newPassword, {
      type: argon2.argon2id,
    });
    await opts.db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    return c.json({ data: { ok: true } });
  });

  router.post("/recovery-code/regenerate", async (c) => {
    const customer = c.get("customerSession")!;
    const [cust] = await opts.db
      .select()
      .from(customers)
      .where(eq(customers.id, customer.customerId))
      .limit(1);
    if (!cust?.userId) {
      throw new AppError(401, "UNAUTHORIZED", "Chỉ dành cho thành viên.");
    }

    const recoveryCode = `ELX-REC-${generateRandomToken(12).slice(0, 16).toUpperCase()}`;
    const codeHash = hashSessionToken(recoveryCode);

    await opts.db.transaction(async (tx) => {
      await tx
        .update(memberRecoveryCodes)
        .set({ consumedAt: new Date() })
        .where(
          and(
            eq(memberRecoveryCodes.userId, cust.userId!),
            isNull(memberRecoveryCodes.consumedAt),
          ),
        );
      await tx.insert(memberRecoveryCodes).values({
        userId: cust.userId!,
        codeHash,
      });
    });

    return c.json({ data: { recoveryCode } });
  });

  router.get("/loyalty", async (c) => {
    const customer = c.get("customerSession")!;
    const data = await getMemberLoyalty(opts.db, customer.customerId);
    return c.json({ data });
  });

  router.get("/orders", async (c) => {
    const customer = c.get("customerSession")!;
    const orderRows = await opts.db
      .select({
        id: orders.id,
        publicCode: orders.publicCode,
        channel: orders.channel,
        admissionStatus: orders.admissionStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.customerId, customer.customerId))
      .orderBy(desc(orders.createdAt))
      .limit(50);

    const orderIds = orderRows.map((o) => o.id);
    const units = orderIds.length
      ? await opts.db
          .select({
            orderId: orderUnits.orderId,
            configurationSnapshot: orderUnits.configurationSnapshot,
            variantId: orderUnits.variantId,
            netVnd: orderUnits.netVnd,
          })
          .from(orderUnits)
          .where(inArray(orderUnits.orderId, orderIds))
      : [];

    const unitsByOrder = new Map<string, typeof units>();
    for (const u of units) {
      const list = unitsByOrder.get(u.orderId) ?? [];
      list.push(u);
      unitsByOrder.set(u.orderId, list);
    }

    return c.json({
      data: orderRows.map((o) => {
        const uList = unitsByOrder.get(o.id) ?? [];
        const total = uList.reduce((acc, u) => acc + Number(u.netVnd), 0);
        return {
          id: o.id,
          publicCode: o.publicCode,
          channel: o.channel,
          admissionStatus: o.admissionStatus,
          unitCount: uList.length,
          totalNetVnd: String(total),
          createdAt: o.createdAt.toISOString(),
          items: uList.map((u) => {
            const snap = (u.configurationSnapshot ?? {}) as Record<string, unknown>;
            return {
              variantId: u.variantId,
              productName: String(snap.productName ?? "Đồ uống Elixir"),
              variantName: String(snap.variantName ?? snap.variantLabel ?? ""),
            };
          }),
        };
      }),
    });
  });

  router.get("/saved-drinks", async (c) => {
    const customer = c.get("customerSession")!;
    const rows = await opts.db
      .select()
      .from(savedDrinks)
      .where(eq(savedDrinks.customerId, customer.customerId))
      .orderBy(desc(savedDrinks.createdAt));

    if (rows.length === 0) {
      return c.json({ data: [] });
    }

    const prodIds = Array.from(new Set(rows.map((r) => r.productId)));
    const varIds = Array.from(new Set(rows.map((r) => r.variantId)));
    const prodRows = await opts.db
      .select()
      .from(products)
      .where(inArray(products.id, prodIds));
    const varRows = await opts.db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.id, varIds));
    const allOptRows = await opts.db.select().from(optionValues);

    const prodMap = new Map(prodRows.map((p) => [p.id, p]));
    const varMap = new Map(varRows.map((v) => [v.id, v]));
    const optMap = new Map(allOptRows.map((o) => [o.id, o]));

    return c.json({
      data: rows.map((r) => {
        const prod = prodMap.get(r.productId);
        const variant = varMap.get(r.variantId);
        let optIds: string[] = [];
        try {
          optIds = JSON.parse(r.optionValueIdsJson) as string[];
        } catch {
          optIds = [];
        }
        const optInfos = optIds.map((oid) => optMap.get(oid));
        const hasUnavailableOption = optInfos.some((o) => !o || !o.active);
        const warnings: string[] = [];
        if (!prod || !prod.active) {
          warnings.push("Món không còn kinh doanh.");
        } else if (prod.temporarilyUnavailable) {
          warnings.push("Món tạm hết hàng.");
        }
        if (!variant || !variant.active) {
          warnings.push("Size đã ngừng bán.");
        }
        if (hasUnavailableOption) {
          warnings.push("Một số tùy chọn không còn khả dụng.");
        }

        return {
          id: r.id,
          label: r.label,
          productId: r.productId,
          productName: prod?.name ?? "Món không tồn tại",
          imageKey: prod?.imageKey ?? null,
          variantId: r.variantId,
          variantLabel: variant?.label ?? "",
          basePriceVnd: variant ? Number(variant.basePriceVnd) : 0,
          optionValueIds: optIds,
          optionLabels: optInfos.filter(Boolean).map((o) => o!.name),
          note: r.note,
          warnings,
          canReorder:
            Boolean(prod?.active) &&
            !prod?.temporarilyUnavailable &&
            Boolean(variant?.active) &&
            !hasUnavailableOption,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    });
  });

  router.post("/saved-drinks", async (c) => {
    const customer = c.get("customerSession")!;
    const parsed = SavedDrinkCreateSchema.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!parsed.success) {
      throw new AppError(422, "INVALID_INPUT", "Thông tin món lưu không hợp lệ.");
    }

    const [created] = await opts.db
      .insert(savedDrinks)
      .values({
        customerId: customer.customerId,
        label: parsed.data.label,
        productId: parsed.data.productId,
        variantId: parsed.data.variantId,
        optionValueIdsJson: JSON.stringify(parsed.data.optionValueIds),
        note: parsed.data.note ?? null,
      })
      .returning();

    return c.json(
      {
        data: {
          id: created!.id,
          label: created!.label,
          productId: created!.productId,
          variantId: created!.variantId,
          optionValueIds: parsed.data.optionValueIds,
          note: created!.note,
          createdAt: created!.createdAt.toISOString(),
        },
      },
      201,
    );
  });

  router.delete("/saved-drinks/:id", async (c) => {
    const customer = c.get("customerSession")!;
    const id = c.req.param("id");
    await opts.db
      .delete(savedDrinks)
      .where(
        and(
          eq(savedDrinks.id, id),
          eq(savedDrinks.customerId, customer.customerId),
        ),
      );
    return c.json({ data: { ok: true } });
  });

  return router;
}
