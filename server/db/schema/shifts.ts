import { sql } from "drizzle-orm";
import {
  bigint,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

export const shiftStateEnum = pgEnum("shift_state", [
  "OPEN",
  "CLOSING",
  "CLOSED",
]);

export const cashEntryKindEnum = pgEnum("cash_entry_kind", [
  "OPENING",
  "SALE",
  "REFUND",
  "OTHER_IN",
  "OTHER_OUT",
]);

export const shifts = pgTable(
  "shifts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registerCode: text("register_code").notNull().default("MAIN"),
    openingCashVnd: bigint("opening_cash_vnd", { mode: "bigint" }).notNull(),
    state: shiftStateEnum("state").notNull().default("OPEN"),
    actualCashVnd: bigint("actual_cash_vnd", { mode: "bigint" }),
    expectedCashVnd: bigint("expected_cash_vnd", { mode: "bigint" }),
    varianceVnd: bigint("variance_vnd", { mode: "bigint" }),
    closeReason: text("close_reason"),
    openedBy: uuid("opened_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    closedBy: uuid("closed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    openedAt: timestamp("opened_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    version: integer("version").notNull().default(1),
  },
  (table) => [
    uniqueIndex("shifts_open_register_uidx")
      .on(table.registerCode)
      .where(sql`${table.state} IN ('OPEN', 'CLOSING')`),
  ],
);

export const shiftMembers = pgTable(
  "shift_members",
  {
    shiftId: uuid("shift_id")
      .notNull()
      .references(() => shifts.id, { onDelete: "restrict" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.shiftId, table.userId] })],
);

export const cashEntries = pgTable(
  "cash_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shiftId: uuid("shift_id")
      .notNull()
      .references(() => shifts.id, { onDelete: "restrict" }),
    kind: cashEntryKindEnum("kind").notNull(),
    signedAmountVnd: bigint("signed_amount_vnd", { mode: "bigint" }).notNull(),
    paymentIntentId: uuid("payment_intent_id"),
    reason: text("reason"),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("cash_entries_opening_uidx")
      .on(table.shiftId)
      .where(sql`${table.kind} = 'OPENING'`),
    uniqueIndex("cash_entries_payment_kind_uidx")
      .on(table.paymentIntentId, table.kind)
      .where(sql`${table.paymentIntentId} IS NOT NULL`),
  ],
);
