import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { orders, orderUnits } from "./orders";
import { shifts } from "./shifts";

export const paymentMethodEnum = pgEnum("payment_method", [
  "CASH",
  "VNPAY",
  "MOCK",
]);

export const paymentIntentStateEnum = pgEnum("payment_intent_state", [
  "PENDING",
  "CAPTURED",
  "FAILED",
  "EXPIRED",
  "RECONCILING",
  "NEEDS_REVIEW",
]);

export const paymentAllocationStateEnum = pgEnum("payment_allocation_state", [
  "CLAIMED",
  "CAPTURED",
  "RELEASED",
]);

export const paymentIntents = pgTable(
  "payment_intents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    method: paymentMethodEnum("method").notNull(),
    state: paymentIntentStateEnum("state").notNull().default("PENDING"),
    amountVnd: bigint("amount_vnd", { mode: "bigint" }).notNull(),
    cashTenderedVnd: bigint("cash_tendered_vnd", { mode: "bigint" }),
    changeVnd: bigint("change_vnd", { mode: "bigint" }),
    txnRef: text("txn_ref").notNull().unique(),
    shiftId: uuid("shift_id").references(() => shifts.id, {
      onDelete: "restrict",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    capturedVnd: bigint("captured_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    refundedVnd: bigint("refunded_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    refundReservedVnd: bigint("refund_reserved_vnd", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("payment_intents_amount_pos", sql`${table.amountVnd} > 0`),
    check(
      "payment_intents_refund_bound_chk",
      sql`${table.refundedVnd} + ${table.refundReservedVnd} <= ${table.capturedVnd}`,
    ),
  ],
);

export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    paymentIntentId: uuid("payment_intent_id")
      .notNull()
      .references(() => paymentIntents.id, { onDelete: "restrict" }),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    allocatedVnd: bigint("allocated_vnd", { mode: "bigint" }).notNull(),
    state: paymentAllocationStateEnum("state").notNull().default("CLAIMED"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payment_allocations_active_unit_uidx")
      .on(table.orderUnitId)
      .where(sql`${table.state} IN ('CLAIMED', 'CAPTURED')`),
  ],
);
