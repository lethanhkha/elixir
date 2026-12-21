import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const shopConfig = pgTable("shop_config", {
  id: integer("id").primaryKey(),
  brandName: text("brand_name").notNull().default("Elixir · Flavor Lab"),
  currency: text("currency").notNull().default("VND"),
  timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
  openHour: text("open_hour").notNull().default("07:00"),
  closeHour: text("close_hour").notNull().default("22:00"),
  pickupNoticeMinutes: integer("pickup_notice_minutes").notNull().default(15),
  version: integer("version").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const diningTables = pgTable("dining_tables", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  qrPublicId: text("qr_public_id").notNull().unique(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
