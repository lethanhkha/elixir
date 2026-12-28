import { desc, eq, ilike, or } from "drizzle-orm";
import { Hono } from "hono";
import {
  lots,
  orders,
  orderUnits,
  paymentIntents,
  shifts,
  users,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";
import {
  type AppVariables,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";
import {
  getCostReport,
  getInventoryReport,
  getSalesReport,
  getUnitTrace,
} from "./service.js";

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

export function createReportRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/sales", async (c) => {
    const data = await getSalesReport(
      opts.db,
      c.req.query("from"),
      c.req.query("to"),
    );
    return c.json({ data });
  });

  router.get("/sales/export.csv", async (c) => {
    const report = await getSalesReport(
      opts.db,
      c.req.query("from"),
      c.req.query("to"),
    );
    const header = ["Chỉ tiêu", "Giá trị"].map(escapeCsvCell).join(",");
    const rows = [
      ["Từ ngày", report.from],
      ["Đến ngày", report.to],
      ["Doanh thu gộp (VND)", report.grossRevenueVnd],
      ["Giảm giá (VND)", report.discountVnd],
      ["Doanh thu thuần (VND)", report.netRevenueVnd],
      ["Tiền mặt đã thu (VND)", report.capturedCashVnd],
      ["Trực tuyến đã thu (VND)", report.capturedMockVnd],
      ["Tổng tiền đã thu (VND)", report.totalCapturedVnd],
      ["Tiền trả trước chưa ghi nhận (VND)", report.prepaidUnearnedVnd],
      ["Số ly đã giao", report.deliveredUnitCount],
    ].map((r) => r.map(escapeCsvCell).join(","));

    const csv = [header, ...rows].join("\r\n");
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header(
      "Content-Disposition",
      'attachment; filename="elixir-sales-report.csv"',
    );
    return c.body(`\uFEFF${csv}`, 200);
  });

  router.get("/costs", async (c) => {
    const data = await getCostReport(
      opts.db,
      c.req.query("from"),
      c.req.query("to"),
    );
    return c.json({ data });
  });

  router.get("/inventory", async (c) => {
    const data = await getInventoryReport(opts.db);
    return c.json({ data });
  });

  router.get("/shifts", async (c) => {
    const shiftRows = await opts.db
      .select({
        id: shifts.id,
        registerCode: shifts.registerCode,
        state: shifts.state,
        openingCashVnd: shifts.openingCashVnd,
        expectedCashVnd: shifts.expectedCashVnd,
        actualCashVnd: shifts.actualCashVnd,
        varianceVnd: shifts.varianceVnd,
        openedAt: shifts.openedAt,
        closedAt: shifts.closedAt,
        openedByName: users.displayName,
      })
      .from(shifts)
      .leftJoin(users, eq(shifts.openedBy, users.id))
      .orderBy(desc(shifts.openedAt))
      .limit(50);

    const payments = await opts.db.select().from(paymentIntents);
    const onlineByShift = new Map<string, bigint>();
    const cashByShift = new Map<string, bigint>();
    for (const p of payments) {
      if (!p.shiftId || p.state !== "CAPTURED") continue;
      if (p.method === "CASH") {
        cashByShift.set(
          p.shiftId,
          (cashByShift.get(p.shiftId) ?? 0n) + p.capturedVnd,
        );
      } else {
        onlineByShift.set(
          p.shiftId,
          (onlineByShift.get(p.shiftId) ?? 0n) + p.capturedVnd,
        );
      }
    }

    return c.json({
      data: shiftRows.map((s) => ({
        id: s.id,
        registerCode: s.registerCode,
        state: s.state,
        openedByName: s.openedByName ?? "Nhân viên",
        openingCashVnd: s.openingCashVnd.toString(),
        cashCollectedVnd: (cashByShift.get(s.id) ?? 0n).toString(),
        onlineCollectedVnd: (onlineByShift.get(s.id) ?? 0n).toString(),
        expectedCashVnd: s.expectedCashVnd?.toString() ?? null,
        actualCashVnd: s.actualCashVnd?.toString() ?? null,
        varianceVnd: s.varianceVnd?.toString() ?? null,
        openedAt: s.openedAt.toISOString(),
        closedAt: s.closedAt?.toISOString() ?? null,
      })),
    });
  });

  router.get("/trace", async (c) => {
    const q = c.req.query("q")?.trim();
    const orderRows = await opts.db
      .select({
        id: orders.id,
        publicCode: orders.publicCode,
        channel: orders.channel,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(q ? ilike(orders.publicCode, `%${q}%`) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(20);

    const unitRows = await opts.db
      .select({
        id: orderUnits.id,
        orderId: orderUnits.orderId,
        configurationSnapshot: orderUnits.configurationSnapshot,
        status: orderUnits.status,
        netVnd: orderUnits.netVnd,
        createdAt: orderUnits.createdAt,
        orderCode: orders.publicCode,
      })
      .from(orderUnits)
      .innerJoin(orders, eq(orderUnits.orderId, orders.id))
      .where(q ? or(ilike(orders.publicCode, `%${q}%`)) : undefined)
      .orderBy(desc(orderUnits.createdAt))
      .limit(25);

    const lotRows = await opts.db
      .select({
        id: lots.id,
        code: lots.code,
        remainingQty: lots.remainingQty,
        initialValue: lots.initialValue,
        remainingValue: lots.remainingValue,
        state: lots.state,
      })
      .from(lots)
      .where(q ? ilike(lots.code, `%${q}%`) : undefined)
      .orderBy(desc(lots.createdAt))
      .limit(15);

    return c.json({
      data: {
        orders: orderRows.map((o) => ({
          ...o,
          createdAt: o.createdAt.toISOString(),
        })),
        units: unitRows.map((u) => {
          const snap = (u.configurationSnapshot ?? {}) as Record<string, unknown>;
          return {
            id: u.id,
            orderId: u.orderId,
            orderCode: u.orderCode,
            productName: String(snap.productName ?? "Đồ uống Elixir"),
            variantLabel: String(snap.variantName ?? snap.variantLabel ?? ""),
            status: u.status,
            netVnd: u.netVnd.toString(),
            createdAt: u.createdAt.toISOString(),
          };
        }),
        lots: lotRows.map((l) => ({
          id: l.id,
          lotCode: l.code,
          remainingQty: l.remainingQty,
          initialValue: l.initialValue,
          remainingValue: l.remainingValue,
          state: l.state,
        })),
      },
    });
  });

  router.get("/trace/units/:id", async (c) => {
    const data = await getUnitTrace(opts.db, c.req.param("id"));
    return c.json({ data });
  });

  return router;
}
