import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  productVariants,
  recipeComponents,
  recipeVersions,
} from "../../server/db/schema/index.js";
import { createApp } from "../../server/src/app.js";
import { createDbPool } from "../../server/src/platform/db.js";

type StaffSession = { cookie: string; csrfToken: string };

function authHeaders(session: StaffSession, withJson = true) {
  return {
    ...(withJson ? { "content-type": "application/json" } : {}),
    cookie: session.cookie,
    "x-csrf-token": session.csrfToken,
  };
}

async function loginStaff(
  app: ReturnType<typeof createApp>,
  login: string,
): Promise<StaffSession> {
  const res = await app.request("/api/v1/staff/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      login,
      password: process.env.DEMO_STAFF_PASSWORD ?? "ElixirDemo#2026",
    }),
  });
  expect(res.status).toBe(200);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
  const json = (await res.json()) as { csrfToken: string };
  return { cookie, csrfToken: json.csrfToken };
}

describe("Phase 8 — Catalog Admin, Product Editor, Immutable Recipes, Inventory Items & Suppliers", () => {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgres://elixir:elixir_dev@localhost:15432/elixir_db";
  const { pool, db } = createDbPool(databaseUrl);
  const app = createApp({
    db,
    pool,
    corsOrigin: "http://localhost:5173",
    sessionCookieName: "elixir_sid",
    isProduction: false,
  });

  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  let manager: StaffSession;
  let inventory: StaffSession;
  let cashier: StaffSession;
  let barista: StaffSession;

  let categoryId = "";
  let optionGroupId = "";
  let productId = "";
  let variantMId = "";
  let itemAId = "";
  let itemBId = "";
  let supplierId = "";
  let supplierDisplayName = "";
  let receiptDocumentCode = "";

  beforeAll(async () => {
    await pool.query("SELECT 1");
    manager = await loginStaff(app, "manager");
    inventory = await loginStaff(app, "inventory");
    cashier = await loginStaff(app, "cashier");
    barista = await loginStaff(app, "barista");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("blocks CASHIER/BARISTA from catalog and recipe mutations, and lets MANAGER create product + publish v1 then v2 while preserving v1 immutably", async () => {
    // RBAC: CASHIER and BARISTA get 403 on catalog product and recipe draft
    for (const session of [cashier, barista]) {
      const productRes = await app.request("/api/v1/staff/catalog/products", {
        method: "POST",
        headers: authHeaders(session),
        body: JSON.stringify({
          code: `FORBID-${suffix}`,
          categoryId: crypto.randomUUID(),
          name: "Không được phép",
          variants: [
            {
              sizeCode: "M",
              label: "Size M",
              basePriceVnd: 30000,
              active: true,
            },
          ],
        }),
      });
      expect(productRes.status).toBe(403);

      const draftRes = await app.request(
        `/api/v1/staff/recipes/${crypto.randomUUID()}/draft`,
        {
          method: "POST",
          headers: authHeaders(session),
          body: JSON.stringify({
            variantId: crypto.randomUUID(),
            notes: "Không được phép",
            components: [
              {
                inventoryItemId: crypto.randomUUID(),
                qtyPerUnit: "10",
                wastePct: 0,
              },
            ],
          }),
        },
      );
      expect(draftRes.status).toBe(403);
    }

    // Create inactive category so public menu assertions stay untouched
    const catRes = await app.request("/api/v1/staff/catalog/categories", {
      method: "POST",
      headers: authHeaders(manager),
      body: JSON.stringify({
        code: `CAT-P8-${suffix}`,
        name: `Danh mục Phase 8 ${suffix}`,
        sortOrder: 99,
        active: false,
      }),
    });
    expect(catRes.status).toBe(201);
    const catJson = (await catRes.json()) as {
      data: { id: string; code: string; active: boolean };
    };
    categoryId = catJson.data.id;
    expect(catJson.data.active).toBe(false);

    // Option group with initial value
    const ogRes = await app.request("/api/v1/staff/catalog/option-groups", {
      method: "POST",
      headers: authHeaders(manager),
      body: JSON.stringify({
        code: `OG-P8-${suffix}`,
        name: `Nhóm tùy chọn P8 ${suffix}`,
        minChoices: 0,
        maxChoices: 2,
        active: false,
        values: [
          {
            code: "V1",
            name: "Giá trị 1",
            extraPriceVnd: 5000,
            isDefault: true,
            sortOrder: 1,
            active: true,
          },
        ],
      }),
    });
    expect(ogRes.status).toBe(201);
    const ogJson = (await ogRes.json()) as {
      data: {
        id: string;
        values: Array<{ id: string; code: string; extraPriceVnd: number }>;
      };
    };
    optionGroupId = ogJson.data.id;
    expect(ogJson.data.values).toHaveLength(1);
    expect(ogJson.data.values[0]?.extraPriceVnd).toBe(5000);

    // Product with 2 variants + option group link
    const productRes = await app.request("/api/v1/staff/catalog/products", {
      method: "POST",
      headers: authHeaders(manager),
      body: JSON.stringify({
        code: `DRINK-P8-${suffix}`,
        categoryId,
        name: `Trà Phase 8 ${suffix}`,
        description: "Món kiểm thử quy trình quản trị",
        flavorTone: "citrus",
        isConfigurable: true,
        active: false,
        temporarilyUnavailable: false,
        sortOrder: 99,
        optionGroupIds: [optionGroupId],
        variants: [
          {
            sizeCode: "M",
            label: "Size M",
            basePriceVnd: 35000,
            active: true,
          },
          {
            sizeCode: "L",
            label: "Size L",
            basePriceVnd: 42000,
            active: true,
          },
        ],
      }),
    });
    expect(productRes.status).toBe(201);
    const productJson = (await productRes.json()) as {
      data: {
        id: string;
        categoryName: string;
        optionGroupIds: string[];
        variants: Array<{ id: string; sizeCode: string }>;
        publishedRecipeCount: number;
      };
    };
    productId = productJson.data.id;
    expect(productJson.data.variants).toHaveLength(2);
    expect(productJson.data.optionGroupIds).toEqual([optionGroupId]);
    expect(productJson.data.publishedRecipeCount).toBe(0);
    const variantM = productJson.data.variants.find(
      (v) => v.sizeCode === "M",
    );
    variantMId = variantM!.id;

    // PATCH product toggles temporarilyUnavailable
    const patchProductRes = await app.request(
      `/api/v1/staff/catalog/products/${productId}`,
      {
        method: "PATCH",
        headers: authHeaders(manager),
        body: JSON.stringify({ temporarilyUnavailable: true }),
      },
    );
    expect(patchProductRes.status).toBe(200);
    const patchJson = (await patchProductRes.json()) as {
      data: { temporarilyUnavailable: boolean };
    };
    expect(patchJson.data.temporarilyUnavailable).toBe(true);

    // Inventory items for recipe components (INVENTORY staff)
    const itemARes = await app.request("/api/v1/inventory/items", {
      method: "POST",
      headers: authHeaders(inventory),
      body: JSON.stringify({
        sku: `RAW-P8-A-${suffix}`,
        name: "Nguyên liệu A",
        baseUnit: "G",
        kind: "RAW",
        lowStockThreshold: "100",
        perishable: true,
        active: true,
      }),
    });
    expect(itemARes.status).toBe(201);
    const itemAJson = (await itemARes.json()) as {
      data: { id: string; sku: string };
    };
    itemAId = itemAJson.data.id;

    const itemBRes = await app.request("/api/v1/inventory/items", {
      method: "POST",
      headers: authHeaders(inventory),
      body: JSON.stringify({
        sku: `RAW-P8-B-${suffix}`,
        name: "Nguyên liệu B",
        baseUnit: "ML",
        kind: "RAW",
        lowStockThreshold: "50",
        perishable: true,
        active: true,
      }),
    });
    expect(itemBRes.status).toBe(201);
    const itemBJson = (await itemBRes.json()) as {
      data: { id: string };
    };
    itemBId = itemBJson.data.id;

    // Draft recipe v1
    const draftV1Res = await app.request(
      `/api/v1/staff/recipes/${productId}/draft`,
      {
        method: "POST",
        headers: authHeaders(manager),
        body: JSON.stringify({
          variantId: variantMId,
          notes: "Bản v1 gốc",
          components: [
            { inventoryItemId: itemAId, qtyPerUnit: "18", wastePct: 0 },
          ],
        }),
      },
    );
    expect(draftV1Res.status).toBe(201);
    const draftV1Json = (await draftV1Res.json()) as {
      data: {
        id: string;
        revision: number;
        state: string;
        notes: string;
        components: Array<{
          inventoryItemId: string;
          qtyBase: string;
          qtyPerUnit: string;
          wastePct: number;
        }>;
      };
    };
    const v1Id = draftV1Json.data.id;
    expect(draftV1Json.data.revision).toBe(1);
    expect(draftV1Json.data.state).toBe("DRAFT");
    expect(draftV1Json.data.notes).toBe("Bản v1 gốc");
    expect(draftV1Json.data.components).toHaveLength(1);
    expect(draftV1Json.data.components[0]?.qtyBase).toBe("18.000000");

    // Publish v1
    const publishV1Res = await app.request(
      `/api/v1/staff/recipes/${v1Id}/publish`,
      { method: "POST", headers: authHeaders(manager, false) },
    );
    expect(publishV1Res.status).toBe(200);
    const publishV1Json = (await publishV1Res.json()) as {
      data: { id: string; state: string; effectiveAt: string | null };
    };
    expect(publishV1Json.data.state).toBe("PUBLISHED");
    expect(publishV1Json.data.effectiveAt).toBeTruthy();

    const [variantAfterV1] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantMId));
    expect(variantAfterV1?.activeRecipeVersionId).toBe(v1Id);

    // Draft v2 with waste percentage and second component
    const draftV2Res = await app.request(
      `/api/v1/staff/recipes/${productId}/draft`,
      {
        method: "POST",
        headers: authHeaders(manager),
        body: JSON.stringify({
          variantId: variantMId,
          notes: "Bản v2 giảm định lượng",
          components: [
            { inventoryItemId: itemAId, qtyPerUnit: "15", wastePct: 10 },
            { inventoryItemId: itemBId, qtyPerUnit: "20", wastePct: 0 },
          ],
        }),
      },
    );
    expect(draftV2Res.status).toBe(201);
    const draftV2Json = (await draftV2Res.json()) as {
      data: {
        id: string;
        revision: number;
        state: string;
        components: Array<{
          inventoryItemId: string;
          qtyBase: string;
          qtyPerUnit: string;
          wastePct: number;
        }>;
      };
    };
    const v2Id = draftV2Json.data.id;
    expect(draftV2Json.data.revision).toBe(2);
    expect(draftV2Json.data.state).toBe("DRAFT");
    expect(draftV2Json.data.components).toHaveLength(2);
    const compA = draftV2Json.data.components.find(
      (c) => c.inventoryItemId === itemAId,
    );
    expect(compA?.qtyPerUnit).toBe("15.000000");
    expect(compA?.wastePct).toBe(10);
    expect(compA?.qtyBase).toBe("16.500000");

    // Publish v2 -> v1 retired without mutating its components
    const publishV2Res = await app.request(
      `/api/v1/staff/recipes/${v2Id}/publish`,
      { method: "POST", headers: authHeaders(manager, false) },
    );
    expect(publishV2Res.status).toBe(200);
    const publishV2Json = (await publishV2Res.json()) as {
      data: { id: string; state: string; revision: number };
    };
    expect(publishV2Json.data.state).toBe("PUBLISHED");
    expect(publishV2Json.data.revision).toBe(2);

    const [v1Row] = await db
      .select()
      .from(recipeVersions)
      .where(eq(recipeVersions.id, v1Id));
    expect(v1Row?.state).toBe("RETIRED");
    const v1ComponentsInDb = await db
      .select()
      .from(recipeComponents)
      .where(eq(recipeComponents.recipeVersionId, v1Id));
    expect(v1ComponentsInDb).toHaveLength(1);
    expect(v1ComponentsInDb[0]?.inventoryItemId).toBe(itemAId);
    expect(v1ComponentsInDb[0]?.qtyBase).toBe("18.000000");

    const [v2Row] = await db
      .select()
      .from(recipeVersions)
      .where(eq(recipeVersions.id, v2Id));
    expect(v2Row?.state).toBe("PUBLISHED");
    const v2ComponentsInDb = await db
      .select()
      .from(recipeComponents)
      .where(eq(recipeComponents.recipeVersionId, v2Id));
    expect(v2ComponentsInDb).toHaveLength(2);

    const [variantAfterV2] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantMId));
    expect(variantAfterV2?.activeRecipeVersionId).toBe(v2Id);

    // Recipe detail exposes immutable history and notes
    const recipeDetailRes = await app.request(
      `/api/v1/staff/recipes/${productId}`,
      { headers: { cookie: manager.cookie } },
    );
    expect(recipeDetailRes.status).toBe(200);
    const recipeDetailJson = (await recipeDetailRes.json()) as {
      data: {
        variants: Array<{ id: string; activeRecipeVersionId: string | null }>;
        versions: Array<{
          id: string;
          revision: number;
          state: string;
          notes: string;
          components: Array<{ inventoryItemId: string; qtyBase: string }>;
        }>;
      };
    };
    const historyV1 = recipeDetailJson.data.versions.find(
      (v) => v.id === v1Id,
    );
    const historyV2 = recipeDetailJson.data.versions.find(
      (v) => v.id === v2Id,
    );
    expect(historyV1?.state).toBe("RETIRED");
    expect(historyV1?.notes).toBe("Bản v1 gốc");
    expect(historyV1?.components).toHaveLength(1);
    expect(historyV1?.components[0]?.qtyBase).toBe("18.000000");
    expect(historyV2?.state).toBe("PUBLISHED");
    expect(historyV2?.components).toHaveLength(2);
    expect(
      recipeDetailJson.data.variants.find((v) => v.id === variantMId)
        ?.activeRecipeVersionId,
    ).toBe(v2Id);

    // Admin product list includes inactive product with published recipe count
    const adminListRes = await app.request("/api/v1/staff/catalog/products", {
      headers: { cookie: manager.cookie },
    });
    expect(adminListRes.status).toBe(200);
    const adminListJson = (await adminListRes.json()) as {
      data: Array<{ id: string; publishedRecipeCount: number }>;
    };
    const listed = adminListJson.data.find((p) => p.id === productId);
    expect(listed?.publishedRecipeCount).toBe(1);
  });

  it("supports INVENTORY/MANAGER CRUD for inventory items and suppliers, hides costs from INVENTORY, and links receipts to suppliers", async () => {
    // INVENTORY updates item A
    const patchItemRes = await app.request(
      `/api/v1/inventory/items/${itemAId}`,
      {
        method: "PATCH",
        headers: authHeaders(inventory),
        body: JSON.stringify({
          name: "Nguyên liệu A đã cập nhật",
          lowStockThreshold: "120",
        }),
      },
    );
    expect(patchItemRes.status).toBe(200);
    const patchItemJson = (await patchItemRes.json()) as {
      data: { name: string; lowStockThreshold: string };
    };
    expect(patchItemJson.data.name).toBe("Nguyên liệu A đã cập nhật");
    expect(Number(patchItemJson.data.lowStockThreshold)).toBe(120);

    // MANAGER creates and updates another inventory item
    const managerItemRes = await app.request("/api/v1/inventory/items", {
      method: "POST",
      headers: authHeaders(manager),
      body: JSON.stringify({
        sku: `PKG-P8-C-${suffix}`,
        name: "Ly nhựa P8",
        baseUnit: "UNIT",
        kind: "PACKAGING",
        lowStockThreshold: "20",
        perishable: false,
        active: true,
      }),
    });
    expect(managerItemRes.status).toBe(201);
    const managerItemJson = (await managerItemRes.json()) as {
      data: { id: string };
    };
    const managerItemPatch = await app.request(
      `/api/v1/inventory/items/${managerItemJson.data.id}`,
      {
        method: "PATCH",
        headers: authHeaders(manager),
        body: JSON.stringify({ lowStockThreshold: "25", active: true }),
      },
    );
    expect(managerItemPatch.status).toBe(200);

    // Supplier linked with goods receipt via deterministic supplier code
    supplierDisplayName = `NCC Phase 8 ${suffix}`;
    const supplierCode = `SUP-${crypto
      .createHash("sha256")
      .update(supplierDisplayName.trim().toLowerCase())
      .digest("hex")
      .slice(0, 8)
      .toUpperCase()}`;
    const supplierRes = await app.request("/api/v1/inventory/suppliers", {
      method: "POST",
      headers: authHeaders(manager),
      body: JSON.stringify({
        code: supplierCode,
        displayName: supplierDisplayName,
        contactNote: "Liên hệ ban đầu",
        active: true,
      }),
    });
    expect(supplierRes.status).toBe(201);
    const supplierJson = (await supplierRes.json()) as {
      data: { id: string; code: string; receiptCount: number };
    };
    supplierId = supplierJson.data.id;
    expect(supplierJson.data.receiptCount).toBe(0);

    const supplierPatchRes = await app.request(
      `/api/v1/inventory/suppliers/${supplierId}`,
      {
        method: "PATCH",
        headers: authHeaders(inventory),
        body: JSON.stringify({
          contactNote: "SĐT 0900 000 000 · giao thứ 2,5",
          active: true,
        }),
      },
    );
    expect(supplierPatchRes.status).toBe(200);
    const supplierPatchJson = (await supplierPatchRes.json()) as {
      data: { contactNote: string | null };
    };
    expect(supplierPatchJson.data.contactNote).toContain("0900");

    // Goods receipt for item A links to existing supplier and gives lot cost 100 VND/g
    const expiresAt = new Date(
      Date.now() + 60 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const receiptRes = await app.request("/api/v1/inventory/receipts", {
      method: "POST",
      headers: {
        ...authHeaders(inventory),
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        source: "SUPPLIER",
        supplierName: supplierDisplayName,
        note: "Nhập thử nghiệm Phase 8",
        lines: [
          {
            itemId: itemAId,
            qtyBase: "1000",
            totalValue: "100000",
            expiresAt,
          },
        ],
      }),
    });
    expect(receiptRes.status).toBe(201);
    const receiptJson = (await receiptRes.json()) as {
      data: { documentCode: string };
    };
    receiptDocumentCode = receiptJson.data.documentCode;
    expect(receiptDocumentCode).toBeTruthy();

    // Supplier detail includes linked receipts
    const supplierDetailRes = await app.request(
      `/api/v1/inventory/suppliers/${supplierId}`,
      { headers: { cookie: manager.cookie } },
    );
    expect(supplierDetailRes.status).toBe(200);
    const supplierDetailJson = (await supplierDetailRes.json()) as {
      data: {
        id: string;
        receiptCount: number;
        receipts: Array<{
          documentCode: string;
          lineCount: number;
          totalValue: string;
        }>;
      };
    };
    expect(supplierDetailJson.data.id).toBe(supplierId);
    expect(supplierDetailJson.data.receiptCount).toBe(1);
    expect(supplierDetailJson.data.receipts).toHaveLength(1);
    expect(supplierDetailJson.data.receipts[0]?.documentCode).toBe(
      receiptDocumentCode,
    );
    expect(supplierDetailJson.data.receipts[0]?.lineCount).toBe(1);

    // Supplier list shows receiptCount for INVENTORY too
    const supplierListRes = await app.request("/api/v1/inventory/suppliers", {
      headers: { cookie: inventory.cookie },
    });
    expect(supplierListRes.status).toBe(200);
    const supplierListJson = (await supplierListRes.json()) as {
      data: Array<{ id: string; receiptCount: number }>;
    };
    expect(
      supplierListJson.data.find((s) => s.id === supplierId)?.receiptCount,
    ).toBe(1);

    // MANAGER sees stock + cost fields on item detail
    const managerDetailRes = await app.request(
      `/api/v1/inventory/items/${itemAId}`,
      { headers: { cookie: manager.cookie } },
    );
    expect(managerDetailRes.status).toBe(200);
    const managerDetailJson = (await managerDetailRes.json()) as {
      data: {
        onHandQty: string;
        availableQty: string;
        canViewCosts: boolean;
        totalRemainingValue?: string;
        lots: Array<{
          unitCostVnd?: number;
          remainingValue?: string;
          remainingQty: string;
        }>;
        recentMovements: Array<{ valueDelta?: string; qtyDelta: string }>;
      };
    };
    expect(managerDetailJson.data.canViewCosts).toBe(true);
    expect(Number(managerDetailJson.data.onHandQty)).toBe(1000);
    expect(Number(managerDetailJson.data.availableQty)).toBe(1000);
    expect(managerDetailJson.data.totalRemainingValue).toBeDefined();
    expect(Number(managerDetailJson.data.totalRemainingValue)).toBe(100000);
    expect(managerDetailJson.data.lots.length).toBeGreaterThanOrEqual(1);
    expect(managerDetailJson.data.lots[0]?.unitCostVnd).toBe(100);
    expect(managerDetailJson.data.lots[0]?.remainingValue).toBe("100000.000000");
    expect(managerDetailJson.data.recentMovements.length).toBeGreaterThanOrEqual(
      1,
    );
    expect(managerDetailJson.data.recentMovements[0]?.valueDelta).toBeDefined();

    // INVENTORY sees quantities but no cost fields anywhere
    const inventoryDetailRes = await app.request(
      `/api/v1/inventory/items/${itemAId}`,
      { headers: { cookie: inventory.cookie } },
    );
    expect(inventoryDetailRes.status).toBe(200);
    const inventoryDetailJson = (await inventoryDetailRes.json()) as {
      data: {
        canViewCosts: boolean;
        totalRemainingValue?: string;
        lots: Array<Record<string, unknown>>;
        recentMovements: Array<Record<string, unknown>>;
      };
    };
    expect(inventoryDetailJson.data.canViewCosts).toBe(false);
    expect(inventoryDetailJson.data).not.toHaveProperty(
      "totalRemainingValue",
    );
    expect(inventoryDetailJson.data.lots.length).toBeGreaterThanOrEqual(1);
    expect(inventoryDetailJson.data.lots[0]).not.toHaveProperty(
      "unitCostVnd",
    );
    expect(inventoryDetailJson.data.lots[0]).not.toHaveProperty(
      "remainingValue",
    );
    expect(inventoryDetailJson.data.recentMovements.length).toBeGreaterThanOrEqual(
      1,
    );
    expect(inventoryDetailJson.data.recentMovements[0]).not.toHaveProperty(
      "valueDelta",
    );

    // Live estimated cost now reflects active FEFO lot (100 VND/g):
    // v2 uses itemA effective 16.5g => 1,650 VND; v1 history uses 18g => 1,800 VND
    const recipeDetailRes = await app.request(
      `/api/v1/staff/recipes/${productId}`,
      { headers: { cookie: manager.cookie } },
    );
    expect(recipeDetailRes.status).toBe(200);
    const recipeDetailJson = (await recipeDetailRes.json()) as {
      data: {
        versions: Array<{
          revision: number;
          state: string;
          estimatedCostVnd: number;
          components: Array<{ inventoryItemId: string; estimatedCostVnd: number }>;
        }>;
      };
    };
    const v1Detail = recipeDetailJson.data.versions.find(
      (v) => v.revision === 1,
    );
    const v2Detail = recipeDetailJson.data.versions.find(
      (v) => v.revision === 2,
    );
    expect(v1Detail?.state).toBe("RETIRED");
    expect(v1Detail?.estimatedCostVnd).toBe(1800);
    expect(v2Detail?.state).toBe("PUBLISHED");
    expect(v2Detail?.estimatedCostVnd).toBe(1650);
    expect(
      v2Detail?.components.find((c) => c.inventoryItemId === itemAId)
        ?.estimatedCostVnd,
    ).toBe(1650);

    // Recipe list shows active published version + live COGS for the product
    const recipeListRes = await app.request("/api/v1/staff/recipes", {
      headers: { cookie: manager.cookie },
    });
    expect(recipeListRes.status).toBe(200);
    const recipeListJson = (await recipeListRes.json()) as {
      data: Array<{
        productId: string;
        activeRecipeRevision: number | null;
        activeRecipeState: string | null;
        estimatedCostVnd: number;
      }>;
    };
    const summary = recipeListJson.data.find((r) => r.productId === productId);
    expect(summary?.activeRecipeRevision).toBe(2);
    expect(summary?.activeRecipeState).toBe("PUBLISHED");
    expect(summary?.estimatedCostVnd).toBe(1650);
  });
});
