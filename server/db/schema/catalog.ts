import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { inventoryItems } from "./inventory";

export const recipeStateEnum = pgEnum("recipe_state", [
  "DRAFT",
  "PUBLISHED",
  "RETIRED",
]);

export const flavorToneEnum = pgEnum("flavor_tone", [
  "mango",
  "espresso",
  "avocado",
  "citrus",
  "botanical",
]);

export const productCategories = pgTable("product_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => productCategories.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageKey: text("image_key"),
  flavorTone: flavorToneEnum("flavor_tone").notNull().default("mango"),
  isConfigurable: boolean("is_configurable").notNull().default(true),
  active: boolean("active").notNull().default(true),
  temporarilyUnavailable: boolean("temporarily_unavailable")
    .notNull()
    .default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    sizeCode: text("size_code").notNull(),
    label: text("label").notNull(),
    basePriceVnd: bigint("base_price_vnd", { mode: "bigint" }).notNull(),
    activeRecipeVersionId: uuid("active_recipe_version_id"),
    version: integer("version").notNull().default(1),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("product_variants_product_size_uidx").on(
      table.productId,
      table.sizeCode,
    ),
    check("product_variants_price_nonneg", sql`${table.basePriceVnd} >= 0`),
  ],
);

export const optionGroups = pgTable("option_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  minChoices: integer("min_choices").notNull().default(0),
  maxChoices: integer("max_choices").notNull().default(1),
  active: boolean("active").notNull().default(true),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const optionValues = pgTable(
  "option_values",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => optionGroups.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    extraPriceVnd: bigint("extra_price_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("option_values_group_code_uidx").on(table.groupId, table.code),
    check("option_values_extra_nonneg", sql`${table.extraPriceVnd} >= 0`),
  ],
);

export const productOptionGroups = pgTable(
  "product_option_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => optionGroups.id, { onDelete: "restrict" }),
    displayOrder: integer("display_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("product_option_groups_uidx").on(table.productId, table.groupId),
  ],
);

export const recipeVersions = pgTable(
  "recipe_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    revision: integer("revision").notNull(),
    state: recipeStateEnum("state").notNull().default("DRAFT"),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("recipe_versions_variant_rev_uidx").on(
      table.variantId,
      table.revision,
    ),
  ],
);

export const recipeComponents = pgTable(
  "recipe_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipeVersionId: uuid("recipe_version_id")
      .notNull()
      .references(() => recipeVersions.id, { onDelete: "restrict" }),
    inventoryItemId: uuid("inventory_item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "restrict" }),
    qtyBase: numeric("qty_base", { precision: 20, scale: 6 }).notNull(),
  },
  (table) => [
    uniqueIndex("recipe_components_recipe_item_uidx").on(
      table.recipeVersionId,
      table.inventoryItemId,
    ),
    check("recipe_components_qty_pos", sql`${table.qtyBase} > 0`),
  ],
);

export const recipeOptionEffects = pgTable(
  "recipe_option_effects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipeVersionId: uuid("recipe_version_id")
      .notNull()
      .references(() => recipeVersions.id, { onDelete: "restrict" }),
    optionValueId: uuid("option_value_id")
      .notNull()
      .references(() => optionValues.id, { onDelete: "restrict" }),
    inventoryItemId: uuid("inventory_item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "restrict" }),
    qtyDelta: numeric("qty_delta", { precision: 20, scale: 6 }).notNull(),
  },
  (table) => [
    uniqueIndex("recipe_option_effects_uidx").on(
      table.recipeVersionId,
      table.optionValueId,
      table.inventoryItemId,
    ),
  ],
);
