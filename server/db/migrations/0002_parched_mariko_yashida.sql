CREATE TYPE "public"."goods_receipt_source" AS ENUM('OPENING', 'SUPPLIER');--> statement-breakpoint
CREATE TYPE "public"."cost_classification" AS ENUM('WIP', 'COGS', 'LOSS');--> statement-breakpoint
CREATE TYPE "public"."cost_event_kind" AS ENUM('WIP_INCURRED', 'DELIVERED_TO_COGS', 'CANCEL_TO_LOSS', 'REMAKE_LOSS', 'WASTE_LOSS', 'COUNT_LOSS');--> statement-breakpoint
CREATE TYPE "public"."reservation_state" AS ENUM('ACTIVE', 'CONSUMED', 'RELEASED');--> statement-breakpoint
CREATE TYPE "public"."revenue_entry_kind" AS ENUM('GROSS', 'DISCOUNT', 'REFUND');--> statement-breakpoint
CREATE TABLE "goods_receipt_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receipt_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"lot_id" uuid NOT NULL,
	"qty_base" numeric(20, 6) NOT NULL,
	"total_value" numeric(24, 6) NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "goods_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supplier_id" uuid,
	"source" "goods_receipt_source" NOT NULL,
	"stock_document_id" uuid NOT NULL,
	"note" text,
	"received_by" uuid NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"display_name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"contact_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suppliers_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "cost_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid,
	"stock_movement_id" uuid,
	"event_kind" "cost_event_kind" NOT NULL,
	"classification" "cost_classification" NOT NULL,
	"signed_value" numeric(24, 6) NOT NULL,
	"group_id" uuid NOT NULL,
	"reason" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"provider_request_key" text NOT NULL,
	"intent_id" uuid,
	"verified" boolean DEFAULT false NOT NULL,
	"outcome" text NOT NULL,
	"safe_payload" jsonb,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revenue_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_unit_id" uuid NOT NULL,
	"kind" "revenue_entry_kind" NOT NULL,
	"signed_vnd" bigint NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"lot_id" uuid NOT NULL,
	"qty" numeric(20, 6) NOT NULL,
	"state" "reservation_state" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_reservations_qty_pos" CHECK ("stock_reservations"."qty" > 0)
);
--> statement-breakpoint
ALTER TABLE "stock_movements" ADD COLUMN "preparation_attempt_id" uuid;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_receipt_id_goods_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "public"."goods_receipts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_lot_id_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lots"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_stock_document_id_stock_documents_id_fk" FOREIGN KEY ("stock_document_id") REFERENCES "public"."stock_documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_received_by_users_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_attempt_id_preparation_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."preparation_attempts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_stock_movement_id_stock_movements_id_fk" FOREIGN KEY ("stock_movement_id") REFERENCES "public"."stock_movements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_messages" ADD CONSTRAINT "provider_messages_intent_id_payment_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."payment_intents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_order_unit_id_order_units_id_fk" FOREIGN KEY ("order_unit_id") REFERENCES "public"."order_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_attempt_id_preparation_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."preparation_attempts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_lot_id_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lots"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cost_entries_attempt_event_class_uidx" ON "cost_entries" USING btree ("attempt_id","event_kind","classification") WHERE "cost_entries"."attempt_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "cost_entries_time_class_idx" ON "cost_entries" USING btree ("occurred_at","classification");--> statement-breakpoint
CREATE UNIQUE INDEX "provider_messages_provider_key_uidx" ON "provider_messages" USING btree ("provider","provider_request_key");--> statement-breakpoint
CREATE UNIQUE INDEX "revenue_entries_unit_kind_uidx" ON "revenue_entries" USING btree ("order_unit_id","kind") WHERE "revenue_entries"."kind" IN ('GROSS', 'DISCOUNT');--> statement-breakpoint
CREATE INDEX "revenue_entries_time_kind_idx" ON "revenue_entries" USING btree ("occurred_at","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_reservations_active_uidx" ON "stock_reservations" USING btree ("attempt_id","lot_id") WHERE "stock_reservations"."state" = 'ACTIVE';--> statement-breakpoint
CREATE INDEX "stock_reservations_lot_state_idx" ON "stock_reservations" USING btree ("lot_id","state");--> statement-breakpoint
CREATE INDEX "stock_reservations_attempt_state_idx" ON "stock_reservations" USING btree ("attempt_id","state");--> statement-breakpoint
CREATE INDEX "stock_movements_attempt_idx" ON "stock_movements" USING btree ("preparation_attempt_id");