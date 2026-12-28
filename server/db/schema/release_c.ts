import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { customers, users } from "./identity";
import { orders } from "./orders";
import { diningTables } from "./shop";

export const tableSessionEventTypeEnum = pgEnum("table_session_event_type", [
  "OPEN",
  "MOVE",
  "CLOSE",
]);

export const promoTypeEnum = pgEnum("promo_type", ["FIXED", "PERCENT"]);

export const benefitClaimStateEnum = pgEnum("benefit_claim_state", [
  "HELD",
  "USED",
  "RELEASED",
]);

export const loyaltyEntryKindEnum = pgEnum("loyalty_entry_kind", [
  "EARN",
  "REDEEM",
  "REVERSAL",
]);

export const tableSessions = pgTable(
  "table_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tableId: uuid("table_id")
      .notNull()
      .references(() => diningTables.id, { onDelete: "restrict" }),
    openedAt: timestamp("opened_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    openedBy: uuid("opened_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    version: integer("version").notNull().default(1),
  },
  (table) => [
    uniqueIndex("table_sessions_open_table_uidx")
      .on(table.tableId)
      .where(sql`${table.closedAt} IS NULL`),
  ],
);

export const tableSessionEvents = pgTable("table_session_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => tableSessions.id, { onDelete: "restrict" }),
  eventType: tableSessionEventTypeEnum("event_type").notNull(),
  fromTableId: uuid("from_table_id").references(() => diningTables.id, {
    onDelete: "restrict",
  }),
  toTableId: uuid("to_table_id").references(() => diningTables.id, {
    onDelete: "restrict",
  }),
  actorUserId: uuid("actor_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  occurredAt: timestamp("occurred_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const promotions = pgTable("promotions", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  type: promoTypeEnum("type").notNull(),
  value: bigint("value", { mode: "bigint" }).notNull(),
  minOrderVnd: bigint("min_order_vnd", { mode: "bigint" })
    .notNull()
    .default(sql`0`),
  usageLimit: integer("usage_limit"),
  usedCount: integer("used_count").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const benefitClaims = pgTable("benefit_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .unique()
    .references(() => orders.id, { onDelete: "restrict" }),
  promoId: uuid("promo_id")
    .notNull()
    .references(() => promotions.id, { onDelete: "restrict" }),
  discountVnd: bigint("discount_vnd", { mode: "bigint" }).notNull(),
  state: benefitClaimStateEnum("state").notNull().default("USED"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const loyaltyAccounts = pgTable("loyalty_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  customerId: uuid("customer_id")
    .notNull()
    .unique()
    .references(() => customers.id, { onDelete: "restrict" }),
  balancePoints: integer("balance_points").notNull().default(0),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const loyaltyEntries = pgTable(
  "loyalty_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => loyaltyAccounts.id, { onDelete: "restrict" }),
    orderId: uuid("order_id").references(() => orders.id, {
      onDelete: "restrict",
    }),
    kind: loyaltyEntryKindEnum("kind").notNull(),
    signedPoints: integer("signed_points").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("loyalty_entries_account_order_kind_uidx").on(
      table.accountId,
      table.orderId,
      table.kind,
    ),
  ],
);

export const memberRecoveryCodes = pgTable("member_recovery_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  codeHash: text("code_hash").notNull().unique(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const savedDrinks = pgTable("saved_drinks", {
  id: uuid("id").defaultRandom().primaryKey(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  productId: uuid("product_id").notNull(),
  variantId: uuid("variant_id").notNull(),
  optionValueIdsJson: text("option_value_ids_json").notNull().default("[]"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
