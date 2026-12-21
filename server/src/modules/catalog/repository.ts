import {
  type PublicCategory,
  type PublicMenuResponse,
  PublicMenuResponseSchema,
  type PublicOptionGroup,
} from "@elixir/contracts";
import { asc, eq } from "drizzle-orm";
import {
  optionGroups,
  optionValues,
  productCategories,
  productOptionGroups,
  productVariants,
  products,
} from "../../../db/schema/index.js";
import type { ElixirDb } from "../../platform/db.js";

/**
 * Fetch active public menu.
 * Strictly projects only public columns and validates via PublicMenuResponseSchema
 * so activeRecipeVersionId, recipe components, or cost values can never leak.
 */
export async function getPublicMenu(db: ElixirDb): Promise<PublicMenuResponse> {
  const [catRows, prodRows, varRows, pogRows, ogRows, ovRows] = await Promise.all(
    [
      db
        .select({
          id: productCategories.id,
          code: productCategories.code,
          name: productCategories.name,
          sortOrder: productCategories.sortOrder,
        })
        .from(productCategories)
        .where(eq(productCategories.active, true))
        .orderBy(asc(productCategories.sortOrder)),
      db
        .select({
          id: products.id,
          code: products.code,
          categoryId: products.categoryId,
          name: products.name,
          description: products.description,
          imageKey: products.imageKey,
          flavorTone: products.flavorTone,
          isConfigurable: products.isConfigurable,
          temporarilyUnavailable: products.temporarilyUnavailable,
          sortOrder: products.sortOrder,
        })
        .from(products)
        .where(eq(products.active, true))
        .orderBy(asc(products.sortOrder)),
      db
        .select({
          id: productVariants.id,
          productId: productVariants.productId,
          sizeCode: productVariants.sizeCode,
          label: productVariants.label,
          basePriceVnd: productVariants.basePriceVnd,
        })
        .from(productVariants)
        .where(eq(productVariants.active, true)),
      db
        .select({
          productId: productOptionGroups.productId,
          groupId: productOptionGroups.groupId,
          displayOrder: productOptionGroups.displayOrder,
        })
        .from(productOptionGroups)
        .orderBy(asc(productOptionGroups.displayOrder)),
      db
        .select({
          id: optionGroups.id,
          code: optionGroups.code,
          name: optionGroups.name,
          minChoices: optionGroups.minChoices,
          maxChoices: optionGroups.maxChoices,
        })
        .from(optionGroups)
        .where(eq(optionGroups.active, true)),
      db
        .select({
          id: optionValues.id,
          groupId: optionValues.groupId,
          code: optionValues.code,
          name: optionValues.name,
          extraPriceVnd: optionValues.extraPriceVnd,
          isDefault: optionValues.isDefault,
          sortOrder: optionValues.sortOrder,
        })
        .from(optionValues)
        .where(eq(optionValues.active, true))
        .orderBy(asc(optionValues.sortOrder)),
    ],
  );

  const valuesByGroup = new Map<string, PublicOptionGroup["values"]>();
  for (const ov of ovRows) {
    const list = valuesByGroup.get(ov.groupId) ?? [];
    list.push({
      id: ov.id,
      code: ov.code,
      name: ov.name,
      extraPriceVnd: Number(ov.extraPriceVnd),
      isDefault: ov.isDefault,
    });
    valuesByGroup.set(ov.groupId, list);
  }

  const groupById = new Map<string, PublicOptionGroup>();
  for (const og of ogRows) {
    groupById.set(og.id, {
      id: og.id,
      code: og.code,
      name: og.name,
      minChoices: og.minChoices,
      maxChoices: og.maxChoices,
      values: valuesByGroup.get(og.id) ?? [],
    });
  }

  const variantsByProduct = new Map<
    string,
    Array<{
      id: string;
      sizeCode: string;
      label: string;
      basePriceVnd: number;
    }>
  >();
  for (const v of varRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push({
      id: v.id,
      sizeCode: v.sizeCode,
      label: v.label,
      basePriceVnd: Number(v.basePriceVnd),
    });
    variantsByProduct.set(v.productId, list);
  }

  const groupsByProduct = new Map<string, PublicOptionGroup[]>();
  for (const pog of pogRows) {
    const group = groupById.get(pog.groupId);
    if (!group) continue;
    const list = groupsByProduct.get(pog.productId) ?? [];
    list.push(group);
    groupsByProduct.set(pog.productId, list);
  }

  const categories: PublicCategory[] = catRows.map((cat) => ({
    id: cat.id,
    code: cat.code,
    name: cat.name,
    sortOrder: cat.sortOrder,
    products: prodRows
      .filter((p) => p.categoryId === cat.id)
      .map((p) => ({
        id: p.id,
        code: p.code,
        categoryId: p.categoryId,
        name: p.name,
        description: p.description,
        imageKey: p.imageKey,
        temporarilyUnavailable: p.temporarilyUnavailable,
        isConfigurable: p.isConfigurable,
        flavorTone: p.flavorTone,
        variants: variantsByProduct.get(p.id) ?? [],
        optionGroups: groupsByProduct.get(p.id) ?? [],
      })),
  }));

  return PublicMenuResponseSchema.parse({
    categories,
    updatedAt: new Date().toISOString(),
  });
}
