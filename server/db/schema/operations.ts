import { sql } from "drizzle-orm";
import {
  bigint,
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
import { inventoryItems, lots, stockDocuments, stockMovements } from "./inventory";
import { orderUnits } from "./orders";
import { paymentIntents } from "./payments";

export const productionBatchStateEnum = pgEnum("production_batch_state", [
  "POSTED",
  "FAILED_ZERO_OUTPUT",
]);

export const stockCountStateEnum = pgEnum("stock_count_state", [
  "COUNTING",
  "SUBMITTED",
  "POSTED",
  "CANCELLED",
]);

export const refundStateEnum = pgEnum("refund_state", [
  "PENDING",
  "COMPLETED",
  "FAILED",
]);

export const approvals = pgTable("approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  action: text("action").notNull(),
  targetId: text("target_id").notNull(),
  expectedVersion: integer("expected_version"),
  payloadHash: text("payload_hash"),
  reason: text("reason").notNull(),
  approvedBy: uuid("approved_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("APPROVED"),
  decidedBy: uuid("decided_by").references(() => users.id, {
    onDelete: "restrict",
  }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productionBatches = pgTable("production_batches", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  stockDocumentId: uuid("stock_document_id")
    .notNull()
    .references(() => stockDocuments.id, { onDelete: "restrict" }),
  outputItemId: uuid("output_item_id")
    .notNull()
    .references(() => inventoryItems.id, { onDelete: "restrict" }),
  outputLotId: uuid("output_lot_id").references(() => lots.id, {
    onDelete: "restrict",
  }),
  actualOutputQty: numeric("actual_output_qty", {
    precision: 20,
    scale: 6,
  }).notNull(),
  totalInputValue: numeric("total_input_value", {
    precision: 24,
    scale: 6,
  }).notNull(),
  state: productionBatchStateEnum("state").notNull(),
  note: text("note"),
  actorUserId: uuid("actor_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productionInputs = pgTable("production_inputs", {
  id: uuid("id").defaultRandom().primaryKey(),
  productionBatchId: uuid("production_batch_id")
    .notNull()
    .references(() => productionBatches.id, { onDelete: "restrict" }),
  inputLotId: uuid("input_lot_id")
    .notNull()
    .references(() => lots.id, { onDelete: "restrict" }),
  movementId: uuid("movement_id")
    .notNull()
    .unique()
    .references(() => stockMovements.id, { onDelete: "restrict" }),
  qty: numeric("qty", { precision: 20, scale: 6 }).notNull(),
  value: numeric("value", { precision: 24, scale: 6 }).notNull(),
});

export const stockCounts = pgTable("stock_counts", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  stockDocumentId: uuid("stock_document_id").references(
    () => stockDocuments.id,
    { onDelete: "restrict" },
  ),
  state: stockCountStateEnum("state").notNull().default("COUNTING"),
  approvalId: uuid("approval_id").references(() => approvals.id, {
    onDelete: "restrict",
  }),
  actorUserId: uuid("actor_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  approverUserId: uuid("approver_user_id").references(() => users.id, {
    onDelete: "restrict",
  }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  postedAt: timestamp("posted_at", { withTimezone: true }),
});

export const stockCountLines = pgTable(
  "stock_count_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    countId: uuid("count_id")
      .notNull()
      .references(() => stockCounts.id, { onDelete: "restrict" }),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "restrict" }),
    snapshotQty: numeric("snapshot_qty", { precision: 20, scale: 6 }).notNull(),
    snapshotValue: numeric("snapshot_value", {
      precision: 24,
      scale: 6,
    }).notNull(),
    countedQty: numeric("counted_qty", { precision: 20, scale: 6 }),
    qtyVariance: numeric("qty_variance", { precision: 20, scale: 6 }),
    valueAdjustment: numeric("value_adjustment", { precision: 24, scale: 6 }),
  },
  (table) => [
    uniqueIndex("stock_count_lines_count_lot_uidx").on(
      table.countId,
      table.lotId,
    ),
  ],
);

export const refundRequests = pgTable("refund_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  paymentIntentId: uuid("payment_intent_id")
    .notNull()
    .references(() => paymentIntents.id, { onDelete: "restrict" }),
  approvalId: uuid("approval_id")
    .notNull()
    .references(() => approvals.id, { onDelete: "restrict" }),
  amountVnd: bigint("amount_vnd", { mode: "bigint" }).notNull(),
  method: text("method").notNull(),
  state: refundStateEnum("state").notNull().default("COMPLETED"),
  reason: text("reason").notNull(),
  actorUserId: uuid("actor_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const refundAllocations = pgTable(
  "refund_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    refundRequestId: uuid("refund_request_id")
      .notNull()
      .references(() => refundRequests.id, { onDelete: "restrict" }),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    amountVnd: bigint("amount_vnd", { mode: "bigint" }).notNull(),
    revenueReversalVnd: bigint("revenue_reversal_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
  },
  (table) => [
    uniqueIndex("refund_allocations_refund_unit_uidx").on(
      table.refundRequestId,
      table.orderUnitId,
    ),
  ],
);
