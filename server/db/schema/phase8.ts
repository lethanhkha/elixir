import {
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { recipeComponents, recipeVersions } from "./catalog";

/**
 * Phase 8 metadata tables. Kept separate from the original schema modules so
 * migrations 0000-0004 and their table definitions remain untouched.
 */
export const recipeVersionNotes = pgTable("recipe_version_notes", {
  recipeVersionId: uuid("recipe_version_id")
    .primaryKey()
    .references(() => recipeVersions.id, { onDelete: "restrict" }),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const recipeComponentMeta = pgTable("recipe_component_meta", {
  componentId: uuid("component_id")
    .primaryKey()
    .references(() => recipeComponents.id, { onDelete: "restrict" }),
  recipeVersionId: uuid("recipe_version_id")
    .notNull()
    .references(() => recipeVersions.id, { onDelete: "restrict" }),
  qtyPerUnit: numeric("qty_per_unit", { precision: 20, scale: 6 }).notNull(),
  wastePct: numeric("waste_pct", { precision: 6, scale: 3 })
    .notNull()
    .default("0"),
});
