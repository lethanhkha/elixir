ALTER TABLE "loyalty_entries" ALTER COLUMN "order_id" DROP NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_drinks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "customer_id" uuid NOT NULL REFERENCES "customers"("id") ON DELETE cascade,
  "label" text NOT NULL,
  "product_id" uuid NOT NULL,
  "variant_id" uuid NOT NULL,
  "option_value_ids_json" text DEFAULT '[]' NOT NULL,
  "note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_drinks_customer_idx" ON "saved_drinks" ("customer_id");
