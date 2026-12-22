import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  products,
  productVariants,
  recipeVersions,
} from "./catalog";
import { customers, users } from "./identity";
import { inventoryItems } from "./inventory";
import { shifts } from "./shifts";
import { diningTables } from "./shop";

export const orderChannelEnum = pgEnum("order_channel", [
  "DINE_IN",
  "COUNTER",
  "PICKUP",
]);

export const admissionStatusEnum = pgEnum("admission_status", [
  "PENDING_ACCEPTANCE",
  "ACCEPTED",
  "REJECTED",
]);

export const batchStatusEnum = pgEnum("batch_status", [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
]);

export const unitStatusEnum = pgEnum("unit_status", [
  "PENDING",
  "QUEUED",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "CANCELLED",
]);

export const attemptKindEnum = pgEnum("attempt_kind", ["ORIGINAL", "REMAKE"]);

export const attemptStateEnum = pgEnum("attempt_state", [
  "QUEUED",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "DISCARDED",
]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    publicCode: text("public_code").notNull().unique(),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "restrict",
    }),
    channel: orderChannelEnum("channel").notNull(),
    tableId: uuid("table_id").references(() => diningTables.id, {
      onDelete: "restrict",
    }),
    assignedShiftId: uuid("assigned_shift_id").references(() => shifts.id, {
      onDelete: "restrict",
    }),
    contactName: text("contact_name"),
    note: text("note"),
    admissionStatus: admissionStatusEnum("admission_status")
      .notNull()
      .default("PENDING_ACCEPTANCE"),
    rejectReason: text("reject_reason"),
    requestedPickupAt: timestamp("requested_pickup_at", { withTimezone: true }),
    confirmedPickupAt: timestamp("confirmed_pickup_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("orders_status_created_idx").on(
      table.admissionStatus,
      table.createdAt,
    ),
    index("orders_customer_created_idx").on(table.customerId, table.createdAt),
  ],
);

export const orderBatches = pgTable(
  "order_batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    number: integer("number").notNull().default(1),
    quoteSnapshot: jsonb("quote_snapshot").notNull(),
    quoteHash: text("quote_hash").notNull(),
    status: batchStatusEnum("status").notNull().default("PENDING"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedBy: uuid("accepted_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("order_batches_order_number_uidx").on(
      table.orderId,
      table.number,
    ),
  ],
);

export const orderUnits = pgTable(
  "order_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => orderBatches.id, { onDelete: "restrict" }),
    ordinal: integer("ordinal").notNull(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "restrict" }),
    recipeVersionId: uuid("recipe_version_id").references(
      () => recipeVersions.id,
      { onDelete: "restrict" },
    ),
    configurationSnapshot: jsonb("configuration_snapshot").notNull(),
    grossVnd: bigint("gross_vnd", { mode: "bigint" }).notNull(),
    discountVnd: bigint("discount_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    netVnd: bigint("net_vnd", { mode: "bigint" }).notNull(),
    status: unitStatusEnum("status").notNull().default("PENDING"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    servingAttemptId: uuid("serving_attempt_id"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("order_units_batch_ordinal_uidx").on(
      table.batchId,
      table.ordinal,
    ),
    check(
      "order_units_money_chk",
      sql`${table.grossVnd} >= 0 AND ${table.discountVnd} >= 0 AND ${table.netVnd} >= 0 AND ${table.grossVnd} - ${table.discountVnd} = ${table.netVnd}`,
    ),
  ],
);

export const unitRecipeComponents = pgTable(
  "unit_recipe_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    inventoryItemId: uuid("inventory_item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "restrict" }),
    qtyBase: numeric("qty_base", { precision: 18, scale: 6 }).notNull(),
  },
  (table) => [
    uniqueIndex("unit_recipe_components_unit_item_uidx").on(
      table.orderUnitId,
      table.inventoryItemId,
    ),
  ],
);

export const unitEvents = pgTable(
  "unit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    oldState: text("old_state"),
    newState: text("new_state").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "restrict",
    }),
    actorCustomerId: uuid("actor_customer_id").references(() => customers.id, {
      onDelete: "restrict",
    }),
    reason: text("reason"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("unit_events_unit_time_idx").on(table.orderUnitId, table.occurredAt),
  ],
);

export const preparationAttempts = pgTable(
  "preparation_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    attemptNo: integer("attempt_no").notNull().default(1),
    kind: attemptKindEnum("kind").notNull().default("ORIGINAL"),
    state: attemptStateEnum("state").notNull().default("QUEUED"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    readyAt: timestamp("ready_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("preparation_attempts_unit_no_uidx").on(
      table.orderUnitId,
      table.attemptNo,
    ),
    index("preparation_attempts_queue_idx").on(table.state, table.acceptedAt),
  ],
);

export const orderAccess = pgTable(
  "order_access",
  {
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.orderId, table.customerId] })],
);
