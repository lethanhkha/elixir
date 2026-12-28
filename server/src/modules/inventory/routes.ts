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
  cancelStockCount,
  createProductionBatch,
  createStockCount,
  createWaste,
  getProductionBatchDetail,
  getStockCountDetail,
  getWasteDocumentDetail,
  listProductionBatches,
  listStockCounts,
  listStockMovementsLedger,
  listWasteDocuments,
  postStockCount,
  submitStockCount,
} from "./operations.js";
import {
  createGoodsReceipt,
  createInventoryItem,
  createSupplier,
  getGoodsReceiptDetail,
  getInventoryItemDetail,
  getSupplierDetail,
  listGoodsReceipts,
  listInventoryItems,
  listInventoryLots,
  listSuppliers,
  updateInventoryItem,
  updateSupplier,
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

  router.post(
    "/items",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await createInventoryItem(
        opts.db,
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.get(
    "/items/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const staff = c.get("staffSession")!;
      const canViewCosts = staff.user.roles.some(
        (role) => role === "MANAGER" || role === "OWNER",
      );
      const data = await getInventoryItemDetail(
        opts.db,
        c.req.param("id"),
        canViewCosts,
      );
      return c.json({ data });
    },
  );

  router.patch(
    "/items/:id",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await updateInventoryItem(
        opts.db,
        staff.user.id,
        c.req.param("id"),
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  router.get(
    "/suppliers",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listSuppliers(opts.db);
      return c.json({ data });
    },
  );

  router.post(
    "/suppliers",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await createSupplier(
        opts.db,
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.get(
    "/suppliers/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getSupplierDetail(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  router.patch(
    "/suppliers/:id",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await updateSupplier(
        opts.db,
        staff.user.id,
        c.req.param("id"),
        body,
        c.get("requestId"),
      );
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

  router.get(
    "/receipts",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listGoodsReceipts(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/receipts/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getGoodsReceiptDetail(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  router.get(
    "/production",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listProductionBatches(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/production/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getProductionBatchDetail(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  router.post(
    "/production",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const idempotencyKey = c.req.header("idempotency-key")?.trim();
      if (!idempotencyKey) {
        throw new AppError(400, "INVALID_INPUT", "Thiếu header Idempotency-Key.");
      }
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const result = await createProductionBatch(
        opts.db,
        staff.user.id,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, result.status as 201);
    },
  );

  router.get(
    "/waste",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listWasteDocuments(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/waste/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getWasteDocumentDetail(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  router.post(
    "/waste",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const idempotencyKey = c.req.header("idempotency-key")?.trim();
      if (!idempotencyKey) {
        throw new AppError(400, "INVALID_INPUT", "Thiếu header Idempotency-Key.");
      }
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const result = await createWaste(
        opts.db,
        staff.user.id,
        body,
        idempotencyKey,
        c.get("requestId"),
      );
      return c.json({ data: result.body }, result.status as 201);
    },
  );

  router.get(
    "/counts",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listStockCounts(opts.db);
      return c.json({ data });
    },
  );

  router.get(
    "/counts/:id",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await getStockCountDetail(opts.db, c.req.param("id"));
      return c.json({ data });
    },
  );

  router.get(
    "/ledger",
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const data = await listStockMovementsLedger(opts.db, {
        inventoryItemId: c.req.query("inventoryItemId") || undefined,
        lotId: c.req.query("lotId") || undefined,
        movementType: c.req.query("movementType") || undefined,
      });
      return c.json({ data });
    },
  );

  router.post(
    "/counts",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await createStockCount(
        opts.db,
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data }, 201);
    },
  );

  router.post(
    "/counts/:id/submit",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const data = await submitStockCount(opts.db, c.req.param("id"), body);
      return c.json({ data });
    },
  );

  router.post(
    "/counts/:id/post",
    requireCsrf(),
    requireRoles(["MANAGER", "OWNER"]),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const staff = c.get("staffSession")!;
      const data = await postStockCount(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        body,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  router.post(
    "/counts/:id/cancel",
    requireCsrf(),
    requireRoles(["INVENTORY", "MANAGER", "OWNER"]),
    async (c) => {
      const staff = c.get("staffSession")!;
      const data = await cancelStockCount(
        opts.db,
        c.req.param("id"),
        staff.user.id,
        c.get("requestId"),
      );
      return c.json({ data });
    },
  );

  return router;
}
