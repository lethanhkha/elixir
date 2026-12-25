import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

export const baseUnitEnum = pgEnum("base_unit", ["G", "ML", "UNIT"]);
export const inventoryKindEnum = pgEnum("inventory_kind", [
  "RAW",
  "SEMI_FINISHED",
  "PACKAGING",
  "BOTTLED",
]);
export const lotStateEnum = pgEnum("lot_state", [
  "AVAILABLE",
  "BLOCKED",
  "COUNTING",
]);
export const stockDocTypeEnum = pgEnum("stock_doc_type", [
  "RECEIPT",
  "CONSUMPTION",
  "PRODUCTION",
  "WASTE",
  "COUNT",
  "REVERSAL",
]);
export const stockDocStateEnum = pgEnum("stock_doc_state", ["DRAFT", "POSTED"]);
export const goodsReceiptSourceEnum = pgEnum("goods_receipt_source", [
  "OPENING",
  "SUPPLIER",
]);

export const inventoryItems = pgTable("inventory_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  baseUnit: baseUnitEnum("base_unit").notNull(),
  kind: inventoryKindEnum("kind").notNull(),
  lowStockThreshold: numeric("low_stock_threshold", {
    precision: 20,
    scale: 6,
  })
    .notNull()
    .default("0"),
  perishable: boolean("perishable").notNull().default(true),
  active: boolean("active").notNull().default(true),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const unitConversions = pgTable(
  "unit_conversions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "restrict" }),
    fromUnit: text("from_unit").notNull(),
    factorToBase: numeric("factor_to_base", {
      precision: 20,
      scale: 6,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("unit_conversions_item_unit_uidx").on(
      table.itemId,
      table.fromUnit,
    ),
    check("unit_conversions_factor_pos", sql`${table.factorToBase} > 0`),
  ],
);

export const stockDocuments = pgTable("stock_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  type: stockDocTypeEnum("type").notNull(),
  state: stockDocStateEnum("state").notNull().default("DRAFT"),
  note: text("note"),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lots = pgTable(
  "lots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "restrict" }),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    initialQty: numeric("initial_qty", { precision: 20, scale: 6 }).notNull(),
    initialValue: numeric("initial_value", { precision: 24, scale: 6 }).notNull(),
    remainingQty: numeric("remaining_qty", { precision: 20, scale: 6 }).notNull(),
    remainingValue: numeric("remaining_value", {
      precision: 24,
      scale: 6,
    }).notNull(),
    reservedQty: numeric("reserved_qty", { precision: 20, scale: 6 })
      .notNull()
      .default("0"),
    state: lotStateEnum("state").notNull().default("AVAILABLE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("lots_fefo_idx").on(
      table.itemId,
      table.state,
      table.expiresAt,
      table.receivedAt,
      table.id,
    ),
    check("lots_remaining_qty_nonneg", sql`${table.remainingQty} >= 0`),
    check("lots_remaining_value_nonneg", sql`${table.remainingValue} >= 0`),
    check(
      "lots_reserved_bounds",
      sql`${table.reservedQty} >= 0 AND ${table.reservedQty} <= ${table.remainingQty}`,
    ),
  ],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => stockDocuments.id, { onDelete: "restrict" }),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "restrict" }),
    lineNo: integer("line_no").notNull(),
    preparationAttemptId: uuid("preparation_attempt_id"),
    qtyDelta: numeric("qty_delta", { precision: 20, scale: 6 }).notNull(),
    valueDelta: numeric("value_delta", { precision: 24, scale: 6 }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_movements_doc_lot_line_uidx").on(
      table.documentId,
      table.lotId,
      table.lineNo,
    ),
    index("stock_movements_lot_time_idx").on(table.lotId, table.occurredAt),
    index("stock_movements_attempt_idx").on(table.preparationAttemptId),
  ],
);

export const suppliers = pgTable("suppliers", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  displayName: text("display_name").notNull(),
  active: boolean("active").notNull().default(true),
  contactNote: text("contact_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const goodsReceipts = pgTable("goods_receipts", {
  id: uuid("id").defaultRandom().primaryKey(),
  supplierId: uuid("supplier_id").references(() => suppliers.id, {
    onDelete: "restrict",
  }),
  source: goodsReceiptSourceEnum("source").notNull(),
  stockDocumentId: uuid("stock_document_id")
    .notNull()
    .references(() => stockDocuments.id, { onDelete: "restrict" }),
  note: text("note"),
  receivedBy: uuid("received_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

export const goodsReceiptLines = pgTable("goods_receipt_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  receiptId: uuid("receipt_id")
    .notNull()
    .references(() => goodsReceipts.id, { onDelete: "restrict" }),
  itemId: uuid("item_id")
    .notNull()
    .references(() => inventoryItems.id, { onDelete: "restrict" }),
  lotId: uuid("lot_id")
    .notNull()
    .references(() => lots.id, { onDelete: "restrict" }),
  qtyBase: numeric("qty_base", { precision: 20, scale: 6 }).notNull(),
  totalValue: numeric("total_value", { precision: 24, scale: 6 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});
