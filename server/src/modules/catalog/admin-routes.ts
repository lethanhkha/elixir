import {
  AdminCategoryCreateSchema,
  AdminCategoryUpdateSchema,
  AdminOptionGroupCreateSchema,
  AdminOptionGroupUpdateSchema,
  AdminOptionValueCreateSchema,
  AdminProductCreateSchema,
  AdminProductUpdateSchema,
  RecipeDraftCreateSchema,
  type AdminCategory,
  type AdminOptionGroup,
  type AdminOptionValue,
  type AdminProduct,
  type AdminVariant,
  type RecipeComponentDto,
  type RecipeCostBasis,
  type RecipeProductDetail,
  type RecipeProductSummary,
  type RecipeVariantSummary,
  type RecipeVersionDto,
} from "@elixir/contracts";
import { Hono } from "hono";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  inventoryItems,
  lots,
  optionGroups,
  optionValues,
  productCategories,
  productOptionGroups,
  productVariants,
  products,
  recipeComponents,
  recipeVersions,
} from "../../../db/schema/index.js";
import { recipeComponentMeta, recipeVersionNotes } from "../../../db/schema/phase8.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError, isPgUniqueViolation } from "../../platform/errors.js";
import { type DbOrTx } from "../../platform/idempotency.js";
import {
  type AppVariables,
  requireCsrf,
  requireRoles,
  requireStaffSession,
} from "../identity/middleware.js";

const MAX_CHOICES_MESSAGE = "Giới hạn lựa chọn không hợp lệ.";

const roundMoney = (value: number) => Math.round(value * 100) / 100;

function parseJsonOrThrow<T>(
  parser: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  body: unknown,
  message: string,
): T {
  const parsed = parser.safeParse(body);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", message);
  }
  return parsed.data;
}

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

/* -------------------------------------------------------------------------- */
/*                                Cost helpers                                */
/* -------------------------------------------------------------------------- */

interface FefoCostLot {
  available: number;
  unitCost: number;
}

interface ItemCostInfo {
  unitCost: number;
  availableQty: number;
  lots: FefoCostLot[];
}

type LotRow = typeof lots.$inferSelect;

function buildCostIndex(lotRows: LotRow[], nowMs: number): Map<string, ItemCostInfo> {
  const byItem = new Map<string, LotRow[]>();
  for (const lot of lotRows) {
    const list = byItem.get(lot.itemId) ?? [];
    list.push(lot);
    byItem.set(lot.itemId, list);
  }

  const result = new Map<string, ItemCostInfo>();
  for (const [itemId, itemLots] of byItem.entries()) {
    const activeLots = itemLots.map((lot) => {
      const remainingQty = Number(lot.remainingQty);
      const reservedQty = Number(lot.reservedQty);
      const available = Math.max(0, remainingQty - reservedQty);
      const unitCost =
        remainingQty > 0 ? Number(lot.remainingValue) / remainingQty : 0;
      const expired =
        lot.expiresAt !== null && lot.expiresAt.getTime() <= nowMs;
      return {
        lot,
        available,
        unitCost,
        usable: lot.state === "AVAILABLE" && !expired && available > 0,
      };
    });

    const usable = activeLots
      .filter((entry) => entry.usable)
      .sort((a, b) => {
        const aExp = a.lot.expiresAt ? a.lot.expiresAt.getTime() : Number.POSITIVE_INFINITY;
        const bExp = b.lot.expiresAt ? b.lot.expiresAt.getTime() : Number.POSITIVE_INFINITY;
        if (aExp !== bExp) return aExp - bExp;
        const recvDiff =
          a.lot.receivedAt.getTime() - b.lot.receivedAt.getTime();
        if (recvDiff !== 0) return recvDiff;
        return a.lot.id.localeCompare(b.lot.id);
      });

    const totalAvail = usable.reduce((sum, entry) => sum + entry.available, 0);
    let weightedUnitCost = 0;
    if (totalAvail > 0) {
      weightedUnitCost =
        usable.reduce((sum, entry) => sum + entry.unitCost * entry.available, 0) /
        totalAvail;
    } else {
      // Fallback: use any lot still carrying stock so estimation stays useful
      // even when all stock is reserved or expired.
      const fallback = activeLots.filter(
        (entry) =>
          Number(entry.lot.remainingQty) > 0 && entry.unitCost > 0,
      );
      const fallbackQty = fallback.reduce(
        (sum, entry) => sum + Number(entry.lot.remainingQty),
        0,
      );
      if (fallbackQty > 0) {
        weightedUnitCost =
          fallback.reduce(
            (sum, entry) =>
              sum + entry.unitCost * Number(entry.lot.remainingQty),
            0,
          ) / fallbackQty;
      }
    }

    result.set(itemId, {
      unitCost: weightedUnitCost,
      availableQty: totalAvail,
      lots: usable.map((entry) => ({
        available: entry.available,
        unitCost: entry.unitCost,
      })),
    });
  }
  return result;
}

function estimateCostForQty(
  costIndex: Map<string, ItemCostInfo>,
  itemId: string,
  qtyBase: number,
): number {
  if (qtyBase <= 0) return 0;
  const info = costIndex.get(itemId);
  if (!info) return 0;

  let remaining = qtyBase;
  let cost = 0;
  for (const lot of info.lots) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, lot.available);
    cost += take * lot.unitCost;
    remaining -= take;
  }
  if (remaining > 0) {
    // Not enough usable stock: estimate the remainder with the last known
    // FEFO unit cost (or fallback weighted cost) instead of zeroing it out.
    const fallbackUnitCost =
      info.lots.length > 0
        ? info.lots[info.lots.length - 1]!.unitCost
        : info.unitCost;
    cost += remaining * fallbackUnitCost;
  }
  return cost;
}

/* -------------------------------------------------------------------------- */
/*                              Category service                              */
/* -------------------------------------------------------------------------- */

async function listCategories(db: DbOrTx): Promise<AdminCategory[]> {
  const rows = await db
    .select()
    .from(productCategories)
    .orderBy(asc(productCategories.sortOrder), asc(productCategories.code));
  const productRows = await db
    .select({ categoryId: products.categoryId })
    .from(products);
  const countByCategory = new Map<string, number>();
  for (const row of productRows) {
    countByCategory.set(
      row.categoryId,
      (countByCategory.get(row.categoryId) ?? 0) + 1,
    );
  }
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    sortOrder: row.sortOrder,
    active: row.active,
    productCount: countByCategory.get(row.id) ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function createCategory(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminCategory> {
  const input = parseJsonOrThrow(
    AdminCategoryCreateSchema,
    rawInput,
    "Dữ liệu danh mục không hợp lệ.",
  );
  try {
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(productCategories)
        .values({
          code: input.code,
          name: input.name,
          sortOrder: input.sortOrder,
          active: input.active,
        })
        .returning();
      if (!row) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo danh mục.");
      }
      await recordAudit(tx, {
        actorUserId,
        action: "CATEGORY_CREATED",
        objectType: "product_category",
        objectId: row.id,
        requestId,
        safeChanges: { code: row.code, name: row.name },
      });
      return row;
    });
    return {
      id: created.id,
      code: created.code,
      name: created.name,
      sortOrder: created.sortOrder,
      active: created.active,
      productCount: 0,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã danh mục đã tồn tại.");
    }
    throw err;
  }
}

export async function updateCategory(
  db: ElixirDb,
  actorUserId: string,
  categoryId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminCategory> {
  const input = parseJsonOrThrow(
    AdminCategoryUpdateSchema,
    rawInput,
    "Dữ liệu cập nhật danh mục không hợp lệ.",
  );
  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(productCategories)
        .where(eq(productCategories.id, categoryId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy danh mục.");
      }
      const [row] = await tx
        .update(productCategories)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          updatedAt: new Date(),
        })
        .where(eq(productCategories.id, categoryId))
        .returning();
      if (!row) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể cập nhật danh mục.");
      }
      await recordAudit(tx, {
        actorUserId,
        action: "CATEGORY_UPDATED",
        objectType: "product_category",
        objectId: row.id,
        requestId,
        safeChanges: input as Record<string, unknown>,
      });
      return row;
    });
    const productRows = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.categoryId, updated.id));
    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      sortOrder: updated.sortOrder,
      active: updated.active,
      productCount: productRows.length,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã danh mục đã tồn tại.");
    }
    throw err;
  }
}

/* -------------------------------------------------------------------------- */
/*                             Option group service                           */
/* -------------------------------------------------------------------------- */

function mapOptionValue(
  row: typeof optionValues.$inferSelect,
): AdminOptionValue {
  return {
    id: row.id,
    groupId: row.groupId,
    code: row.code,
    name: row.name,
    extraPriceVnd: Number(row.extraPriceVnd),
    isDefault: row.isDefault,
    sortOrder: row.sortOrder,
    active: row.active,
  };
}

export async function listOptionGroups(
  db: DbOrTx,
): Promise<AdminOptionGroup[]> {
  const groups = await db
    .select()
    .from(optionGroups)
    .orderBy(asc(optionGroups.code));
  const values = await db
    .select()
    .from(optionValues)
    .orderBy(asc(optionValues.sortOrder), asc(optionValues.code));
  const byGroup = new Map<string, AdminOptionValue[]>();
  for (const value of values) {
    const list = byGroup.get(value.groupId) ?? [];
    list.push(mapOptionValue(value));
    byGroup.set(value.groupId, list);
  }
  return groups.map((group) => ({
    id: group.id,
    code: group.code,
    name: group.name,
    minChoices: group.minChoices,
    maxChoices: group.maxChoices,
    active: group.active,
    version: group.version,
    values: byGroup.get(group.id) ?? [],
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  }));
}

async function getOptionGroupById(
  db: DbOrTx,
  groupId: string,
): Promise<AdminOptionGroup> {
  const [group] = await db
    .select()
    .from(optionGroups)
    .where(eq(optionGroups.id, groupId))
    .limit(1);
  if (!group) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhóm tùy chọn.");
  }
  const values = await db
    .select()
    .from(optionValues)
    .where(eq(optionValues.groupId, groupId))
    .orderBy(asc(optionValues.sortOrder), asc(optionValues.code));
  return {
    id: group.id,
    code: group.code,
    name: group.name,
    minChoices: group.minChoices,
    maxChoices: group.maxChoices,
    active: group.active,
    version: group.version,
    values: values.map(mapOptionValue),
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  };
}

export async function createOptionGroup(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminOptionGroup> {
  const input = parseJsonOrThrow(
    AdminOptionGroupCreateSchema,
    rawInput,
    "Dữ liệu nhóm tùy chọn không hợp lệ.",
  );
  if (input.minChoices > input.maxChoices) {
    throw new AppError(422, "INVALID_INPUT", MAX_CHOICES_MESSAGE);
  }
  const initialValues = input.values ?? [];
  const seenCodes = new Set<string>();
  for (const value of initialValues) {
    if (seenCodes.has(value.code)) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Mã giá trị tùy chọn bị trùng trong nhóm.",
      );
    }
    seenCodes.add(value.code);
  }
  try {
    const groupId = await db.transaction(async (tx) => {
      const [group] = await tx
        .insert(optionGroups)
        .values({
          code: input.code,
          name: input.name,
          minChoices: input.minChoices,
          maxChoices: input.maxChoices,
          active: input.active,
        })
        .returning();
      if (!group) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo nhóm tùy chọn.");
      }
      for (const value of initialValues) {
        await tx.insert(optionValues).values({
          groupId: group.id,
          code: value.code,
          name: value.name,
          extraPriceVnd: BigInt(value.extraPriceVnd),
          isDefault: value.isDefault,
          sortOrder: value.sortOrder,
          active: value.active,
        });
      }
      await recordAudit(tx, {
        actorUserId,
        action: "OPTION_GROUP_CREATED",
        objectType: "option_group",
        objectId: group.id,
        requestId,
        safeChanges: { code: group.code, valueCount: initialValues.length },
      });
      return group.id;
    });
    return getOptionGroupById(db, groupId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "CODE_EXISTS",
        "Mã nhóm hoặc mã giá trị tùy chọn đã tồn tại.",
      );
    }
    throw err;
  }
}

export async function updateOptionGroup(
  db: ElixirDb,
  actorUserId: string,
  groupId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminOptionGroup> {
  const input = parseJsonOrThrow(
    AdminOptionGroupUpdateSchema,
    rawInput,
    "Dữ liệu cập nhật nhóm tùy chọn không hợp lệ.",
  );
  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(optionGroups)
        .where(eq(optionGroups.id, groupId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhóm tùy chọn.");
      }
      const nextMin = input.minChoices ?? existing.minChoices;
      const nextMax = input.maxChoices ?? existing.maxChoices;
      if (nextMin > nextMax || nextMax < 1) {
        throw new AppError(422, "INVALID_INPUT", MAX_CHOICES_MESSAGE);
      }
      await tx
        .update(optionGroups)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.minChoices !== undefined
            ? { minChoices: input.minChoices }
            : {}),
          ...(input.maxChoices !== undefined
            ? { maxChoices: input.maxChoices }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(optionGroups.id, groupId));
      await recordAudit(tx, {
        actorUserId,
        action: "OPTION_GROUP_UPDATED",
        objectType: "option_group",
        objectId: groupId,
        requestId,
        safeChanges: input as Record<string, unknown>,
      });
    });
    return getOptionGroupById(db, groupId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã nhóm tùy chọn đã tồn tại.");
    }
    throw err;
  }
}

export async function createOptionValue(
  db: ElixirDb,
  actorUserId: string,
  groupId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminOptionValue> {
  const input = parseJsonOrThrow(
    AdminOptionValueCreateSchema,
    rawInput,
    "Dữ liệu giá trị tùy chọn không hợp lệ.",
  );
  try {
    const created = await db.transaction(async (tx) => {
      const [group] = await tx
        .select()
        .from(optionGroups)
        .where(eq(optionGroups.id, groupId))
        .limit(1);
      if (!group) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy nhóm tùy chọn.");
      }
      const [row] = await tx
        .insert(optionValues)
        .values({
          groupId,
          code: input.code,
          name: input.name,
          extraPriceVnd: BigInt(input.extraPriceVnd),
          isDefault: input.isDefault,
          sortOrder: input.sortOrder,
          active: input.active,
        })
        .returning();
      if (!row) {
        throw new AppError(
          500,
          "INTERNAL_ERROR",
          "Không thể tạo giá trị tùy chọn.",
        );
      }
      await tx
        .update(optionGroups)
        .set({ version: group.version + 1, updatedAt: new Date() })
        .where(eq(optionGroups.id, groupId));
      await recordAudit(tx, {
        actorUserId,
        action: "OPTION_VALUE_CREATED",
        objectType: "option_value",
        objectId: row.id,
        requestId,
        safeChanges: {
          groupId,
          code: row.code,
          extraPriceVnd: Number(row.extraPriceVnd),
        },
      });
      return row;
    });
    return mapOptionValue(created);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "CODE_EXISTS",
        "Mã giá trị tùy chọn đã tồn tại trong nhóm.",
      );
    }
    throw err;
  }
}

/* -------------------------------------------------------------------------- */
/*                              Product service                               */
/* -------------------------------------------------------------------------- */

function mapVariant(row: typeof productVariants.$inferSelect): AdminVariant {
  return {
    id: row.id,
    productId: row.productId,
    sizeCode: row.sizeCode,
    label: row.label,
    basePriceVnd: Number(row.basePriceVnd),
    activeRecipeVersionId: row.activeRecipeVersionId,
    version: row.version,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAdminProducts(
  db: DbOrTx,
): Promise<AdminProduct[]> {
  const productRows = await db
    .select({
      product: products,
      categoryName: productCategories.name,
    })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .orderBy(asc(products.sortOrder), asc(products.code));
  if (productRows.length === 0) return [];

  const productIds = productRows.map((row) => row.product.id);
  const [variantRows, linkRows, recipeRows] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.sizeCode)),
    db
      .select()
      .from(productOptionGroups)
      .where(inArray(productOptionGroups.productId, productIds))
      .orderBy(asc(productOptionGroups.displayOrder)),
    db
      .select({
        id: recipeVersions.id,
        variantId: recipeVersions.variantId,
        state: recipeVersions.state,
      })
      .from(recipeVersions)
      .innerJoin(
        productVariants,
        eq(recipeVersions.variantId, productVariants.id),
      )
      .where(inArray(productVariants.productId, productIds)),
  ]);

  const variantsByProduct = new Map<string, AdminVariant[]>();
  const productByVariant = new Map<string, string>();
  for (const variant of variantRows) {
    const mapped = mapVariant(variant);
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(mapped);
    variantsByProduct.set(variant.productId, list);
    productByVariant.set(variant.id, variant.productId);
  }

  const groupIdsByProduct = new Map<string, string[]>();
  for (const link of linkRows) {
    const list = groupIdsByProduct.get(link.productId) ?? [];
    list.push(link.groupId);
    groupIdsByProduct.set(link.productId, list);
  }

  const publishedCountByProduct = new Map<string, number>();
  for (const recipe of recipeRows) {
    if (recipe.state !== "PUBLISHED") continue;
    const productId = productByVariant.get(recipe.variantId);
    if (!productId) continue;
    publishedCountByProduct.set(
      productId,
      (publishedCountByProduct.get(productId) ?? 0) + 1,
    );
  }

  return productRows.map(({ product, categoryName }) => ({
    id: product.id,
    code: product.code,
    categoryId: product.categoryId,
    categoryName,
    name: product.name,
    description: product.description,
    imageKey: product.imageKey,
    flavorTone: product.flavorTone,
    isConfigurable: product.isConfigurable,
    active: product.active,
    temporarilyUnavailable: product.temporarilyUnavailable,
    sortOrder: product.sortOrder,
    variants: variantsByProduct.get(product.id) ?? [],
    optionGroupIds: groupIdsByProduct.get(product.id) ?? [],
    publishedRecipeCount: publishedCountByProduct.get(product.id) ?? 0,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  }));
}

export async function getAdminProduct(
  db: DbOrTx,
  productId: string,
): Promise<AdminProduct> {
  const [row] = await db
    .select({ product: products, categoryName: productCategories.name })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(products.id, productId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy món.");
  }
  const variantRows = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .orderBy(asc(productVariants.sizeCode));
  const linkRows = await db
    .select()
    .from(productOptionGroups)
    .where(eq(productOptionGroups.productId, productId))
    .orderBy(asc(productOptionGroups.displayOrder));
  const variantIds = variantRows.map((v) => v.id);
  let publishedRecipeCount = 0;
  if (variantIds.length > 0) {
    const recipeRows = await db
      .select({ id: recipeVersions.id })
      .from(recipeVersions)
      .where(
        and(
          inArray(recipeVersions.variantId, variantIds),
          eq(recipeVersions.state, "PUBLISHED"),
        ),
      );
    publishedRecipeCount = recipeRows.length;
  }
  const { product, categoryName } = row;
  return {
    id: product.id,
    code: product.code,
    categoryId: product.categoryId,
    categoryName,
    name: product.name,
    description: product.description,
    imageKey: product.imageKey,
    flavorTone: product.flavorTone,
    isConfigurable: product.isConfigurable,
    active: product.active,
    temporarilyUnavailable: product.temporarilyUnavailable,
    sortOrder: product.sortOrder,
    variants: variantRows.map(mapVariant),
    optionGroupIds: linkRows.map((l) => l.groupId),
    publishedRecipeCount,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

async function assertCategoryExists(tx: DbOrTx, categoryId: string) {
  const [category] = await tx
    .select({ id: productCategories.id })
    .from(productCategories)
    .where(eq(productCategories.id, categoryId))
    .limit(1);
  if (!category) {
    throw new AppError(422, "INVALID_INPUT", "Danh mục không tồn tại.");
  }
}

async function assertOptionGroupsExist(tx: DbOrTx, groupIds: string[]) {
  if (groupIds.length === 0) return;
  const rows = await tx
    .select({ id: optionGroups.id })
    .from(optionGroups)
    .where(inArray(optionGroups.id, groupIds));
  if (rows.length !== groupIds.length) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Một hoặc nhiều nhóm tùy chọn không tồn tại.",
    );
  }
}

export async function createProduct(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminProduct> {
  const input = parseJsonOrThrow(
    AdminProductCreateSchema,
    rawInput,
    "Dữ liệu món không hợp lệ.",
  );
  const seenSizes = new Set<string>();
  for (const variant of input.variants) {
    if (seenSizes.has(variant.sizeCode)) {
      throw new AppError(422, "INVALID_INPUT", "Mã size bị trùng trong món.");
    }
    seenSizes.add(variant.sizeCode);
  }
  const uniqueGroupIds = Array.from(new Set(input.optionGroupIds));
  try {
    const productId = await db.transaction(async (tx) => {
      await assertCategoryExists(tx, input.categoryId);
      await assertOptionGroupsExist(tx, uniqueGroupIds);

      const [product] = await tx
        .insert(products)
        .values({
          code: input.code,
          categoryId: input.categoryId,
          name: input.name,
          description: input.description,
          imageKey: input.imageKey ?? null,
          flavorTone: input.flavorTone,
          isConfigurable: input.isConfigurable,
          active: input.active,
          temporarilyUnavailable: input.temporarilyUnavailable,
          sortOrder: input.sortOrder,
        })
        .returning();
      if (!product) {
        throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo món.");
      }

      for (const variant of input.variants) {
        await tx.insert(productVariants).values({
          productId: product.id,
          sizeCode: variant.sizeCode,
          label: variant.label,
          basePriceVnd: BigInt(variant.basePriceVnd),
          active: variant.active,
        });
      }

      for (let i = 0; i < uniqueGroupIds.length; i++) {
        await tx.insert(productOptionGroups).values({
          productId: product.id,
          groupId: uniqueGroupIds[i]!,
          displayOrder: i + 1,
        });
      }

      await recordAudit(tx, {
        actorUserId,
        action: "PRODUCT_CREATED",
        objectType: "product",
        objectId: product.id,
        requestId,
        safeChanges: {
          code: product.code,
          name: product.name,
          variantCount: input.variants.length,
          optionGroupCount: uniqueGroupIds.length,
        },
      });
      return product.id;
    });
    return getAdminProduct(db, productId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(
        409,
        "CODE_EXISTS",
        "Mã món hoặc mã size đã tồn tại.",
      );
    }
    throw err;
  }
}

export async function updateProduct(
  db: ElixirDb,
  actorUserId: string,
  productId: string,
  rawInput: unknown,
  requestId: string,
): Promise<AdminProduct> {
  const input = parseJsonOrThrow(
    AdminProductUpdateSchema,
    rawInput,
    "Dữ liệu cập nhật món không hợp lệ.",
  );
  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Không tìm thấy món.");
      }
      if (input.categoryId !== undefined) {
        await assertCategoryExists(tx, input.categoryId);
      }
      if (input.optionGroupIds !== undefined) {
        const unique = Array.from(new Set(input.optionGroupIds));
        await assertOptionGroupsExist(tx, unique);
      }

      await tx
        .update(products)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.imageKey !== undefined ? { imageKey: input.imageKey } : {}),
          ...(input.flavorTone !== undefined
            ? { flavorTone: input.flavorTone }
            : {}),
          ...(input.isConfigurable !== undefined
            ? { isConfigurable: input.isConfigurable }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          ...(input.temporarilyUnavailable !== undefined
            ? { temporarilyUnavailable: input.temporarilyUnavailable }
            : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          updatedAt: new Date(),
        })
        .where(eq(products.id, productId));

      if (input.optionGroupIds !== undefined) {
        const unique = Array.from(new Set(input.optionGroupIds));
        await tx
          .delete(productOptionGroups)
          .where(eq(productOptionGroups.productId, productId));
        for (let i = 0; i < unique.length; i++) {
          await tx.insert(productOptionGroups).values({
            productId,
            groupId: unique[i]!,
            displayOrder: i + 1,
          });
        }
      }

      if (input.variants !== undefined) {
        const existingVariants = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, productId));
        const byId = new Map(existingVariants.map((v) => [v.id, v]));
        const bySize = new Map(existingVariants.map((v) => [v.sizeCode, v]));
        const seenSizes = new Set<string>();
        const touchedIds = new Set<string>();

        for (const variant of input.variants) {
          if (seenSizes.has(variant.sizeCode)) {
            throw new AppError(
              422,
              "INVALID_INPUT",
              "Mã size bị trùng trong món.",
            );
          }
          seenSizes.add(variant.sizeCode);

          if (variant.id) {
            const current = byId.get(variant.id);
            if (!current) {
              throw new AppError(
                422,
                "INVALID_INPUT",
                "Phiên bản size không thuộc món này.",
              );
            }
            const conflicting = bySize.get(variant.sizeCode);
            if (conflicting && conflicting.id !== current.id) {
              throw new AppError(
                409,
                "CODE_EXISTS",
                "Mã size đã được dùng cho phiên bản khác.",
              );
            }
            await tx
              .update(productVariants)
              .set({
                sizeCode: variant.sizeCode,
                label: variant.label,
                basePriceVnd: BigInt(variant.basePriceVnd),
                active: variant.active,
                version: current.version + 1,
                updatedAt: new Date(),
              })
              .where(eq(productVariants.id, current.id));
            touchedIds.add(current.id);
          } else {
            const existingBySize = bySize.get(variant.sizeCode);
            if (existingBySize) {
              await tx
                .update(productVariants)
                .set({
                  label: variant.label,
                  basePriceVnd: BigInt(variant.basePriceVnd),
                  active: variant.active,
                  version: existingBySize.version + 1,
                  updatedAt: new Date(),
                })
                .where(eq(productVariants.id, existingBySize.id));
              touchedIds.add(existingBySize.id);
            } else {
              const [inserted] = await tx
                .insert(productVariants)
                .values({
                  productId,
                  sizeCode: variant.sizeCode,
                  label: variant.label,
                  basePriceVnd: BigInt(variant.basePriceVnd),
                  active: variant.active,
                })
                .returning();
              if (inserted) touchedIds.add(inserted.id);
            }
          }
        }
      }

      await recordAudit(tx, {
        actorUserId,
        action: "PRODUCT_UPDATED",
        objectType: "product",
        objectId: productId,
        requestId,
        safeChanges: {
          fields: Object.keys(input),
          active: input.active,
          temporarilyUnavailable: input.temporarilyUnavailable,
        },
      });
    });
    return getAdminProduct(db, productId);
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      throw new AppError(409, "CODE_EXISTS", "Mã món hoặc mã size đã tồn tại.");
    }
    throw err;
  }
}

/* -------------------------------------------------------------------------- */
/*                               Recipe service                               */
/* -------------------------------------------------------------------------- */

type RecipeVersionRow = typeof recipeVersions.$inferSelect;

async function loadCostContext(db: DbOrTx) {
  const nowMs = Date.now();
  const [lotRows, itemRows] = await Promise.all([
    db.select().from(lots),
    db
      .select()
      .from(inventoryItems)
      .orderBy(asc(inventoryItems.sku)),
  ]);
  const costIndex = buildCostIndex(lotRows, nowMs);
  const costBasis: RecipeCostBasis[] = itemRows.map((item) => {
    const info = costIndex.get(item.id);
    return {
      inventoryItemId: item.id,
      sku: item.sku,
      name: item.name,
      baseUnit: item.baseUnit,
      unitCostVnd: info ? roundMoney(info.unitCost) : 0,
      availableQty: (info?.availableQty ?? 0).toFixed(6),
    };
  });
  return { costIndex, costBasis };
}

async function buildRecipeVersionDtos(
  db: DbOrTx,
  versions: RecipeVersionRow[],
  variantById: Map<string, typeof productVariants.$inferSelect>,
  costIndex: Map<string, ItemCostInfo>,
): Promise<RecipeVersionDto[]> {
  if (versions.length === 0) return [];
  const versionIds = versions.map((v) => v.id);
  const [componentRows, metaRows, noteRows] = await Promise.all([
    db
      .select({
        component: recipeComponents,
        sku: inventoryItems.sku,
        name: inventoryItems.name,
        baseUnit: inventoryItems.baseUnit,
      })
      .from(recipeComponents)
      .innerJoin(
        inventoryItems,
        eq(recipeComponents.inventoryItemId, inventoryItems.id),
      )
      .where(inArray(recipeComponents.recipeVersionId, versionIds))
      .orderBy(asc(inventoryItems.sku)),
    db
      .select()
      .from(recipeComponentMeta)
      .where(inArray(recipeComponentMeta.recipeVersionId, versionIds)),
    db
      .select()
      .from(recipeVersionNotes)
      .where(inArray(recipeVersionNotes.recipeVersionId, versionIds)),
  ]);

  const metaByComponent = new Map(
    metaRows.map((row) => [row.componentId, row]),
  );
  const notesByVersion = new Map(
    noteRows.map((row) => [row.recipeVersionId, row.notes]),
  );
  const componentsByVersion = new Map<string, RecipeComponentDto[]>();
  for (const row of componentRows) {
    const meta = metaByComponent.get(row.component.id);
    const qtyBase = Number(row.component.qtyBase);
    const unitCostInfo = costIndex.get(row.component.inventoryItemId);
    const estimatedCost = estimateCostForQty(
      costIndex,
      row.component.inventoryItemId,
      qtyBase,
    );
    const dto: RecipeComponentDto = {
      id: row.component.id,
      inventoryItemId: row.component.inventoryItemId,
      inventoryItemSku: row.sku,
      inventoryItemName: row.name,
      baseUnit: row.baseUnit,
      qtyPerUnit: meta?.qtyPerUnit ?? row.component.qtyBase,
      wastePct: meta ? Number(meta.wastePct) : 0,
      qtyBase: row.component.qtyBase,
      unitCostVnd: unitCostInfo ? roundMoney(unitCostInfo.unitCost) : 0,
      estimatedCostVnd: roundMoney(estimatedCost),
    };
    const list = componentsByVersion.get(row.component.recipeVersionId) ?? [];
    list.push(dto);
    componentsByVersion.set(row.component.recipeVersionId, list);
  }

  return versions.map((version) => {
    const variant = variantById.get(version.variantId);
    const components = componentsByVersion.get(version.id) ?? [];
    const estimatedCostVnd = roundMoney(
      components.reduce((sum, c) => sum + c.estimatedCostVnd, 0),
    );
    const effectiveAt = version.effectiveAt;
    return {
      id: version.id,
      code: version.code,
      variantId: version.variantId,
      variantSizeCode: variant?.sizeCode ?? "",
      variantLabel: variant?.label ?? "",
      revision: version.revision,
      state: version.state,
      notes: notesByVersion.get(version.id) ?? "",
      effectiveAt: iso(effectiveAt),
      publishedAt: version.state === "PUBLISHED" ? iso(effectiveAt) : iso(effectiveAt),
      createdAt: version.createdAt.toISOString(),
      estimatedCostVnd,
      components,
    };
  });
}

export async function getRecipeProductDetail(
  db: DbOrTx,
  productId: string,
): Promise<RecipeProductDetail> {
  const [row] = await db
    .select({ product: products, categoryName: productCategories.name })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(products.id, productId))
    .limit(1);
  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy món.");
  }
  const variantRows = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .orderBy(asc(productVariants.sizeCode));
  const variantMap = new Map(variantRows.map((v) => [v.id, v]));
  const variantIds = variantRows.map((v) => v.id);
  let versionRows: RecipeVersionRow[] = [];
  if (variantIds.length > 0) {
    versionRows = await db
      .select()
      .from(recipeVersions)
      .where(inArray(recipeVersions.variantId, variantIds))
      .orderBy(desc(recipeVersions.revision), desc(recipeVersions.createdAt));
  }
  const { costIndex, costBasis } = await loadCostContext(db);
  const versions = await buildRecipeVersionDtos(
    db,
    versionRows,
    variantMap,
    costIndex,
  );
  const variants: RecipeVariantSummary[] = variantRows.map((v) => ({
    id: v.id,
    sizeCode: v.sizeCode,
    label: v.label,
    basePriceVnd: Number(v.basePriceVnd),
    active: v.active,
    activeRecipeVersionId: v.activeRecipeVersionId,
  }));
  const { product, categoryName } = row;
  return {
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    categoryId: product.categoryId,
    categoryName,
    imageKey: product.imageKey,
    active: product.active,
    variants,
    versions,
    costBasis,
  };
}

export async function listRecipeProducts(
  db: DbOrTx,
): Promise<RecipeProductSummary[]> {
  const productRows = await db
    .select({ product: products, categoryName: productCategories.name })
    .from(products)
    .innerJoin(productCategories, eq(products.categoryId, productCategories.id))
    .orderBy(asc(products.sortOrder), asc(products.code));
  if (productRows.length === 0) return [];

  const productIds = productRows.map((r) => r.product.id);
  const [variantRows, versionRows] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.sizeCode)),
    db
      .select({
        version: recipeVersions,
      })
      .from(recipeVersions)
      .innerJoin(
        productVariants,
        eq(recipeVersions.variantId, productVariants.id),
      )
      .where(inArray(productVariants.productId, productIds))
      .orderBy(desc(recipeVersions.revision)),
  ]);

  const variantById = new Map(variantRows.map((v) => [v.id, v]));
  const variantsByProduct = new Map<string, typeof variantRows>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }
  const versionsByProduct = new Map<string, RecipeVersionRow[]>();
  for (const row of versionRows) {
    const variant = variantById.get(row.version.variantId);
    if (!variant) continue;
    const list = versionsByProduct.get(variant.productId) ?? [];
    list.push(row.version);
    versionsByProduct.set(variant.productId, list);
  }

  // Pick one active published version per product (prefer the variant pointer).
  const selectedVersionByProduct = new Map<string, RecipeVersionRow>();
  for (const { product } of productRows) {
    const variants = variantsByProduct.get(product.id) ?? [];
    const versions = (versionsByProduct.get(product.id) ?? []).filter(
      (v) => v.state === "PUBLISHED",
    );
    if (versions.length === 0) continue;
    const pointed = variants.find(
      (v) =>
        v.activeRecipeVersionId &&
        versions.some((ver) => ver.id === v.activeRecipeVersionId),
    );
    if (pointed?.activeRecipeVersionId) {
      const found = versions.find(
        (ver) => ver.id === pointed.activeRecipeVersionId,
      );
      if (found) {
        selectedVersionByProduct.set(product.id, found);
        continue;
      }
    }
    selectedVersionByProduct.set(product.id, versions[0]!);
  }

  const { costIndex } = await loadCostContext(db);
  const selectedDtos = await buildRecipeVersionDtos(
    db,
    Array.from(selectedVersionByProduct.values()),
    variantById,
    costIndex,
  );
  const dtoByVersionId = new Map(selectedDtos.map((d) => [d.id, d]));

  return productRows.map(({ product, categoryName }) => {
    const variants = variantsByProduct.get(product.id) ?? [];
    const publishedVersions = (versionsByProduct.get(product.id) ?? []).filter(
      (v) => v.state === "PUBLISHED",
    );
    const activeRow = selectedVersionByProduct.get(product.id) ?? null;
    const activeRecipe = activeRow
      ? dtoByVersionId.get(activeRow.id) ?? null
      : null;
    return {
      productId: product.id,
      productCode: product.code,
      productName: product.name,
      categoryName,
      imageKey: product.imageKey,
      active: product.active,
      temporarilyUnavailable: product.temporarilyUnavailable,
      variantCount: variants.length,
      publishedRecipeCount: publishedVersions.length,
      activeRecipeVersionId: activeRecipe?.id ?? null,
      activeRecipeRevision: activeRecipe?.revision ?? null,
      activeRecipeState: activeRecipe?.state ?? null,
      estimatedCostVnd: activeRecipe?.estimatedCostVnd ?? 0,
      activeRecipe,
    };
  });
}

export async function createRecipeDraft(
  db: ElixirDb,
  actorUserId: string,
  productId: string,
  rawInput: unknown,
  requestId: string,
): Promise<RecipeVersionDto> {
  const input = parseJsonOrThrow(
    RecipeDraftCreateSchema,
    rawInput,
    "Dữ liệu bản nháp công thức không hợp lệ.",
  );

  const versionId = await db.transaction(async (tx) => {
    const [product] = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy món.");
    }

    const [variant] = await tx
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.id, input.variantId),
          eq(productVariants.productId, productId),
        ),
      )
      .limit(1)
      .for("update");
    if (!variant) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Size được chọn không thuộc món này.",
      );
    }

    const itemIds = input.components.map((c) => c.inventoryItemId);
    const itemRows = await tx
      .select({ id: inventoryItems.id })
      .from(inventoryItems)
      .where(inArray(inventoryItems.id, itemIds));
    if (itemRows.length !== itemIds.length) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Một hoặc nhiều nguyên liệu không tồn tại.",
      );
    }

    const [maxRow] = await tx
      .select({
        maxRevision: sql<number>`coalesce(max(${recipeVersions.revision}), 0)::int`,
      })
      .from(recipeVersions)
      .where(eq(recipeVersions.variantId, variant.id));
    const nextRevision = (maxRow?.maxRevision ?? 0) + 1;

    const [version] = await tx
      .insert(recipeVersions)
      .values({
        code: `RECIPE-${variant.id}-R${nextRevision}`,
        variantId: variant.id,
        revision: nextRevision,
        state: "DRAFT",
        effectiveAt: null,
      })
      .returning();
    if (!version) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo bản nháp công thức.");
    }

    for (const comp of input.components) {
      const qtyPerUnit = Number(comp.qtyPerUnit);
      const wastePct = comp.wastePct ?? 0;
      const effectiveQty = qtyPerUnit * (1 + wastePct / 100);
      const qtyBase = effectiveQty.toFixed(6);
      if (!(Number(qtyBase) > 0)) {
        throw new AppError(
          422,
          "INVALID_INPUT",
          "Định lượng nguyên liệu phải lớn hơn 0.",
        );
      }
      const [component] = await tx
        .insert(recipeComponents)
        .values({
          recipeVersionId: version.id,
          inventoryItemId: comp.inventoryItemId,
          qtyBase,
        })
        .returning();
      if (!component) {
        throw new AppError(
          500,
          "INTERNAL_ERROR",
          "Không thể lưu thành phần công thức.",
        );
      }
      await tx.insert(recipeComponentMeta).values({
        componentId: component.id,
        recipeVersionId: version.id,
        qtyPerUnit: qtyPerUnit.toFixed(6),
        wastePct: wastePct.toFixed(3),
      });
    }

    await tx.insert(recipeVersionNotes).values({
      recipeVersionId: version.id,
      notes: input.notes ?? "",
    });

    await recordAudit(tx, {
      actorUserId,
      action: "RECIPE_DRAFT_CREATED",
      objectType: "recipe_version",
      objectId: version.id,
      requestId,
      safeChanges: {
        productId,
        variantId: variant.id,
        revision: nextRevision,
        componentCount: input.components.length,
      },
    });
    return version.id;
  });

  const [versionRow] = await db
    .select()
    .from(recipeVersions)
    .where(eq(recipeVersions.id, versionId))
    .limit(1);
  if (!versionRow) {
    throw new AppError(500, "INTERNAL_ERROR", "Không tìm thấy bản nháp vừa tạo.");
  }
  const [variantRow] = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.id, versionRow.variantId))
    .limit(1);
  const variantMap = new Map<string, typeof productVariants.$inferSelect>();
  if (variantRow) variantMap.set(variantRow.id, variantRow);
  const { costIndex } = await loadCostContext(db);
  const [dto] = await buildRecipeVersionDtos(
    db,
    [versionRow],
    variantMap,
    costIndex,
  );
  if (!dto) {
    throw new AppError(500, "INTERNAL_ERROR", "Không thể đọc bản nháp công thức.");
  }
  return dto;
}

export async function publishRecipeVersion(
  db: ElixirDb,
  actorUserId: string,
  versionId: string,
  requestId: string,
): Promise<RecipeVersionDto> {
  const now = new Date();
  await db.transaction(async (tx) => {
    const [version] = await tx
      .select()
      .from(recipeVersions)
      .where(eq(recipeVersions.id, versionId))
      .limit(1);
    if (!version) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy phiên bản công thức.");
    }
    if (version.state === "PUBLISHED") {
      throw new AppError(
        409,
        "ALREADY_PUBLISHED",
        "Phiên bản công thức này đã được xuất bản.",
      );
    }
    if (version.state === "RETIRED") {
      throw new AppError(
        409,
        "VERSION_RETIRED",
        "Phiên bản công thức đã ngừng sử dụng, không thể xuất bản lại.",
      );
    }

    const [variant] = await tx
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, version.variantId))
      .limit(1)
      .for("update");
    if (!variant) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy size của món.");
    }

    const components = await tx
      .select({ id: recipeComponents.id })
      .from(recipeComponents)
      .where(eq(recipeComponents.recipeVersionId, versionId));
    if (components.length === 0) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Công thức cần ít nhất một thành phần trước khi xuất bản.",
      );
    }

    const previousPublished = await tx
      .select({ id: recipeVersions.id })
      .from(recipeVersions)
      .where(
        and(
          eq(recipeVersions.variantId, version.variantId),
          eq(recipeVersions.state, "PUBLISHED"),
          ne(recipeVersions.id, versionId),
        ),
      );

    if (previousPublished.length > 0) {
      await tx
        .update(recipeVersions)
        .set({ state: "RETIRED" })
        .where(
          and(
            eq(recipeVersions.variantId, version.variantId),
            eq(recipeVersions.state, "PUBLISHED"),
            ne(recipeVersions.id, versionId),
          ),
        );
    }

    await tx
      .update(recipeVersions)
      .set({ state: "PUBLISHED", effectiveAt: now })
      .where(eq(recipeVersions.id, versionId));

    await tx
      .update(productVariants)
      .set({
        activeRecipeVersionId: versionId,
        version: variant.version + 1,
        updatedAt: now,
      })
      .where(eq(productVariants.id, version.variantId));

    await recordAudit(tx, {
      actorUserId,
      action: "RECIPE_PUBLISHED",
      objectType: "recipe_version",
      objectId: versionId,
      requestId,
      safeChanges: {
        variantId: version.variantId,
        revision: version.revision,
        retiredVersionIds: previousPublished.map((v) => v.id),
        componentCount: components.length,
      },
    });
  });

  const [versionRow] = await db
    .select()
    .from(recipeVersions)
    .where(eq(recipeVersions.id, versionId))
    .limit(1);
  if (!versionRow) {
    throw new AppError(500, "INTERNAL_ERROR", "Không tìm thấy phiên bản công thức.");
  }
  const [variantRow] = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.id, versionRow.variantId))
    .limit(1);
  const variantMap = new Map<string, typeof productVariants.$inferSelect>();
  if (variantRow) variantMap.set(variantRow.id, variantRow);
  const { costIndex } = await loadCostContext(db);
  const [dto] = await buildRecipeVersionDtos(
    db,
    [versionRow],
    variantMap,
    costIndex,
  );
  if (!dto) {
    throw new AppError(500, "INTERNAL_ERROR", "Không thể đọc phiên bản công thức.");
  }
  return dto;
}

/* -------------------------------------------------------------------------- */
/*                                   Routes                                   */
/* -------------------------------------------------------------------------- */

export function createStaffCatalogRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  // Categories
  router.get("/categories", async (c) => {
    const data = await listCategories(opts.db);
    return c.json({ data });
  });

  router.post("/categories", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await createCategory(
      opts.db,
      staff.user.id,
      body,
      c.get("requestId"),
    );
    return c.json({ data }, 201);
  });

  router.patch("/categories/:id", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await updateCategory(
      opts.db,
      staff.user.id,
      c.req.param("id"),
      body,
      c.get("requestId"),
    );
    return c.json({ data });
  });

  // Option groups
  router.get("/option-groups", async (c) => {
    const data = await listOptionGroups(opts.db);
    return c.json({ data });
  });

  router.post("/option-groups", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await createOptionGroup(
      opts.db,
      staff.user.id,
      body,
      c.get("requestId"),
    );
    return c.json({ data }, 201);
  });

  router.patch("/option-groups/:id", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await updateOptionGroup(
      opts.db,
      staff.user.id,
      c.req.param("id"),
      body,
      c.get("requestId"),
    );
    return c.json({ data });
  });

  router.post("/option-groups/:id/values", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await createOptionValue(
      opts.db,
      staff.user.id,
      c.req.param("id"),
      body,
      c.get("requestId"),
    );
    return c.json({ data }, 201);
  });

  // Products
  router.get("/products", async (c) => {
    const data = await listAdminProducts(opts.db);
    return c.json({ data });
  });

  router.get("/products/:id", async (c) => {
    const data = await getAdminProduct(opts.db, c.req.param("id"));
    return c.json({ data });
  });

  router.post("/products", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await createProduct(
      opts.db,
      staff.user.id,
      body,
      c.get("requestId"),
    );
    return c.json({ data }, 201);
  });

  router.patch("/products/:id", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await updateProduct(
      opts.db,
      staff.user.id,
      c.req.param("id"),
      body,
      c.get("requestId"),
    );
    return c.json({ data });
  });

  return router;
}

export function createStaffRecipeRoutes(opts: {
  db: ElixirDb;
  sessionCookieName: string;
}) {
  const router = new Hono<{ Variables: AppVariables }>();
  router.use("*", requireStaffSession(opts.db, opts.sessionCookieName));
  router.use("*", requireRoles(["MANAGER", "OWNER"]));

  router.get("/", async (c) => {
    const data = await listRecipeProducts(opts.db);
    return c.json({ data });
  });

  router.get("/:productId", async (c) => {
    const data = await getRecipeProductDetail(
      opts.db,
      c.req.param("productId"),
    );
    return c.json({ data });
  });

  router.post("/:productId/draft", requireCsrf(), async (c) => {
    const body = await c.req.json().catch(() => null);
    const staff = c.get("staffSession")!;
    const data = await createRecipeDraft(
      opts.db,
      staff.user.id,
      c.req.param("productId"),
      body,
      c.get("requestId"),
    );
    return c.json({ data }, 201);
  });

  router.post("/:versionId/publish", requireCsrf(), async (c) => {
    const staff = c.get("staffSession")!;
    const data = await publishRecipeVersion(
      opts.db,
      staff.user.id,
      c.req.param("versionId"),
      c.get("requestId"),
    );
    return c.json({ data });
  });

  return router;
}
