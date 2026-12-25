import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { lots, stockMovements } from "./inventory";
import { orderUnits, preparationAttempts } from "./orders";
import { paymentIntents } from "./payments";

export const reservationStateEnum = pgEnum("reservation_state", [
  "ACTIVE",
  "CONSUMED",
  "RELEASED",
]);

export const revenueEntryKindEnum = pgEnum("revenue_entry_kind", [
  "GROSS",
  "DISCOUNT",
  "REFUND",
]);

export const costClassificationEnum = pgEnum("cost_classification", [
  "WIP",
  "COGS",
  "LOSS",
]);

export const costEventKindEnum = pgEnum("cost_event_kind", [
  "WIP_INCURRED",
  "DELIVERED_TO_COGS",
  "CANCEL_TO_LOSS",
  "REMAKE_LOSS",
  "WASTE_LOSS",
  "COUNT_LOSS",
]);

export const stockReservations = pgTable(
  "stock_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => preparationAttempts.id, { onDelete: "restrict" }),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "restrict" }),
    qty: numeric("qty", { precision: 20, scale: 6 }).notNull(),
    state: reservationStateEnum("state").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stock_reservations_active_uidx")
      .on(table.attemptId, table.lotId)
      .where(sql`${table.state} = 'ACTIVE'`),
    index("stock_reservations_lot_state_idx").on(table.lotId, table.state),
    index("stock_reservations_attempt_state_idx").on(
      table.attemptId,
      table.state,
    ),
    check("stock_reservations_qty_pos", sql`${table.qty} > 0`),
  ],
);

export const providerMessages = pgTable(
  "provider_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    providerRequestKey: text("provider_request_key").notNull(),
    intentId: uuid("intent_id").references(() => paymentIntents.id, {
      onDelete: "restrict",
    }),
    verified: boolean("verified").notNull().default(false),
    outcome: text("outcome").notNull(),
    safePayload: jsonb("safe_payload"),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("provider_messages_provider_key_uidx").on(
      table.provider,
      table.providerRequestKey,
    ),
  ],
);

export const revenueEntries = pgTable(
  "revenue_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderUnitId: uuid("order_unit_id")
      .notNull()
      .references(() => orderUnits.id, { onDelete: "restrict" }),
    kind: revenueEntryKindEnum("kind").notNull(),
    signedVnd: bigint("signed_vnd", { mode: "bigint" }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("revenue_entries_unit_kind_uidx")
      .on(table.orderUnitId, table.kind)
      .where(sql`${table.kind} IN ('GROSS', 'DISCOUNT')`),
    index("revenue_entries_time_kind_idx").on(table.occurredAt, table.kind),
  ],
);

export const costEntries = pgTable(
  "cost_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id").references(() => preparationAttempts.id, {
      onDelete: "restrict",
    }),
    stockMovementId: uuid("stock_movement_id").references(
      () => stockMovements.id,
      { onDelete: "restrict" },
    ),
    eventKind: costEventKindEnum("event_kind").notNull(),
    classification: costClassificationEnum("classification").notNull(),
    signedValue: numeric("signed_value", { precision: 24, scale: 6 }).notNull(),
    groupId: uuid("group_id").notNull(),
    reason: text("reason"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("cost_entries_attempt_event_class_uidx")
      .on(table.attemptId, table.eventKind, table.classification)
      .where(sql`${table.attemptId} IS NOT NULL`),
    index("cost_entries_time_class_idx").on(
      table.occurredAt,
      table.classification,
    ),
  ],
);
