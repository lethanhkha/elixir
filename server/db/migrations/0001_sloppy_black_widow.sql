CREATE TYPE "public"."cash_entry_kind" AS ENUM('OPENING', 'SALE', 'REFUND', 'OTHER_IN', 'OTHER_OUT');--> statement-breakpoint
CREATE TYPE "public"."shift_state" AS ENUM('OPEN', 'CLOSING', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."admission_status" AS ENUM('PENDING_ACCEPTANCE', 'ACCEPTED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."attempt_kind" AS ENUM('ORIGINAL', 'REMAKE');--> statement-breakpoint
CREATE TYPE "public"."attempt_state" AS ENUM('QUEUED', 'IN_PROGRESS', 'READY', 'DELIVERED', 'DISCARDED');--> statement-breakpoint
CREATE TYPE "public"."batch_status" AS ENUM('PENDING', 'ACCEPTED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."order_channel" AS ENUM('DINE_IN', 'COUNTER', 'PICKUP');--> statement-breakpoint
CREATE TYPE "public"."unit_status" AS ENUM('PENDING', 'QUEUED', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."payment_allocation_state" AS ENUM('CLAIMED', 'CAPTURED', 'RELEASED');--> statement-breakpoint
CREATE TYPE "public"."payment_intent_state" AS ENUM('PENDING', 'CAPTURED', 'FAILED', 'EXPIRED', 'RECONCILING', 'NEEDS_REVIEW');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('CASH', 'VNPAY', 'MOCK');--> statement-breakpoint
CREATE TABLE "cash_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shift_id" uuid NOT NULL,
	"kind" "cash_entry_kind" NOT NULL,
	"signed_amount_vnd" bigint NOT NULL,
	"payment_intent_id" uuid,
	"reason" text,
	"actor_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift_members" (
	"shift_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shift_members_shift_id_user_id_pk" PRIMARY KEY("shift_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"register_code" text DEFAULT 'MAIN' NOT NULL,
	"opening_cash_vnd" bigint NOT NULL,
	"state" "shift_state" DEFAULT 'OPEN' NOT NULL,
	"actual_cash_vnd" bigint,
	"expected_cash_vnd" bigint,
	"variance_vnd" bigint,
	"close_reason" text,
	"opened_by" uuid NOT NULL,
	"closed_by" uuid,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_access" (
	"order_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_access_order_id_customer_id_pk" PRIMARY KEY("order_id","customer_id")
);
--> statement-breakpoint
CREATE TABLE "order_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"number" integer DEFAULT 1 NOT NULL,
	"quote_snapshot" jsonb NOT NULL,
	"quote_hash" text NOT NULL,
	"status" "batch_status" DEFAULT 'PENDING' NOT NULL,
	"accepted_at" timestamp with time zone,
	"accepted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"product_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"recipe_version_id" uuid,
	"configuration_snapshot" jsonb NOT NULL,
	"gross_vnd" bigint NOT NULL,
	"discount_vnd" bigint DEFAULT 0 NOT NULL,
	"net_vnd" bigint NOT NULL,
	"status" "unit_status" DEFAULT 'PENDING' NOT NULL,
	"delivered_at" timestamp with time zone,
	"serving_attempt_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_units_money_chk" CHECK ("order_units"."gross_vnd" >= 0 AND "order_units"."discount_vnd" >= 0 AND "order_units"."net_vnd" >= 0 AND "order_units"."gross_vnd" - "order_units"."discount_vnd" = "order_units"."net_vnd")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"public_code" text NOT NULL,
	"customer_id" uuid,
	"channel" "order_channel" NOT NULL,
	"table_id" uuid,
	"assigned_shift_id" uuid,
	"contact_name" text,
	"note" text,
	"admission_status" "admission_status" DEFAULT 'PENDING_ACCEPTANCE' NOT NULL,
	"reject_reason" text,
	"requested_pickup_at" timestamp with time zone,
	"confirmed_pickup_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_public_code_unique" UNIQUE("public_code")
);
--> statement-breakpoint
CREATE TABLE "preparation_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_unit_id" uuid NOT NULL,
	"attempt_no" integer DEFAULT 1 NOT NULL,
	"kind" "attempt_kind" DEFAULT 'ORIGINAL' NOT NULL,
	"state" "attempt_state" DEFAULT 'QUEUED' NOT NULL,
	"started_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_unit_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"old_state" text,
	"new_state" text NOT NULL,
	"actor_user_id" uuid,
	"actor_customer_id" uuid,
	"reason" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_recipe_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_unit_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"qty_base" numeric(18, 6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_intent_id" uuid NOT NULL,
	"order_unit_id" uuid NOT NULL,
	"allocated_vnd" bigint NOT NULL,
	"state" "payment_allocation_state" DEFAULT 'CLAIMED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"method" "payment_method" NOT NULL,
	"state" "payment_intent_state" DEFAULT 'PENDING' NOT NULL,
	"amount_vnd" bigint NOT NULL,
	"cash_tendered_vnd" bigint,
	"change_vnd" bigint,
	"txn_ref" text NOT NULL,
	"shift_id" uuid,
	"expires_at" timestamp with time zone,
	"settled_at" timestamp with time zone,
	"captured_vnd" bigint DEFAULT 0 NOT NULL,
	"refunded_vnd" bigint DEFAULT 0 NOT NULL,
	"refund_reserved_vnd" bigint DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_intents_txn_ref_unique" UNIQUE("txn_ref"),
	CONSTRAINT "payment_intents_amount_pos" CHECK ("payment_intents"."amount_vnd" > 0),
	CONSTRAINT "payment_intents_refund_bound_chk" CHECK ("payment_intents"."refunded_vnd" + "payment_intents"."refund_reserved_vnd" <= "payment_intents"."captured_vnd")
);
--> statement-breakpoint
CREATE TABLE "idempotency_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_scope" text NOT NULL,
	"operation" text NOT NULL,
	"key" text NOT NULL,
	"request_hash" text NOT NULL,
	"result_code" integer NOT NULL,
	"safe_result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cash_entries" ADD CONSTRAINT "cash_entries_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_entries" ADD CONSTRAINT "cash_entries_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_members" ADD CONSTRAINT "shift_members_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_members" ADD CONSTRAINT "shift_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_opened_by_users_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_access" ADD CONSTRAINT "order_access_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_access" ADD CONSTRAINT "order_access_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_batches" ADD CONSTRAINT "order_batches_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_batches" ADD CONSTRAINT "order_batches_accepted_by_users_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_units" ADD CONSTRAINT "order_units_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_units" ADD CONSTRAINT "order_units_batch_id_order_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."order_batches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_units" ADD CONSTRAINT "order_units_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_units" ADD CONSTRAINT "order_units_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_units" ADD CONSTRAINT "order_units_recipe_version_id_recipe_versions_id_fk" FOREIGN KEY ("recipe_version_id") REFERENCES "public"."recipe_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_assigned_shift_id_shifts_id_fk" FOREIGN KEY ("assigned_shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_attempts" ADD CONSTRAINT "preparation_attempts_order_unit_id_order_units_id_fk" FOREIGN KEY ("order_unit_id") REFERENCES "public"."order_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_order_unit_id_order_units_id_fk" FOREIGN KEY ("order_unit_id") REFERENCES "public"."order_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_actor_customer_id_customers_id_fk" FOREIGN KEY ("actor_customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_recipe_components" ADD CONSTRAINT "unit_recipe_components_order_unit_id_order_units_id_fk" FOREIGN KEY ("order_unit_id") REFERENCES "public"."order_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_recipe_components" ADD CONSTRAINT "unit_recipe_components_inventory_item_id_inventory_items_id_fk" FOREIGN KEY ("inventory_item_id") REFERENCES "public"."inventory_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_intent_id_payment_intents_id_fk" FOREIGN KEY ("payment_intent_id") REFERENCES "public"."payment_intents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_order_unit_id_order_units_id_fk" FOREIGN KEY ("order_unit_id") REFERENCES "public"."order_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cash_entries_opening_uidx" ON "cash_entries" USING btree ("shift_id") WHERE "cash_entries"."kind" = 'OPENING';--> statement-breakpoint
CREATE UNIQUE INDEX "cash_entries_payment_kind_uidx" ON "cash_entries" USING btree ("payment_intent_id","kind") WHERE "cash_entries"."payment_intent_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "shifts_open_register_uidx" ON "shifts" USING btree ("register_code") WHERE "shifts"."state" IN ('OPEN', 'CLOSING');--> statement-breakpoint
CREATE UNIQUE INDEX "order_batches_order_number_uidx" ON "order_batches" USING btree ("order_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "order_units_batch_ordinal_uidx" ON "order_units" USING btree ("batch_id","ordinal");--> statement-breakpoint
CREATE INDEX "orders_status_created_idx" ON "orders" USING btree ("admission_status","created_at");--> statement-breakpoint
CREATE INDEX "orders_customer_created_idx" ON "orders" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "preparation_attempts_unit_no_uidx" ON "preparation_attempts" USING btree ("order_unit_id","attempt_no");--> statement-breakpoint
CREATE INDEX "preparation_attempts_queue_idx" ON "preparation_attempts" USING btree ("state","accepted_at");--> statement-breakpoint
CREATE INDEX "unit_events_unit_time_idx" ON "unit_events" USING btree ("order_unit_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "unit_recipe_components_unit_item_uidx" ON "unit_recipe_components" USING btree ("order_unit_id","inventory_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_allocations_active_unit_uidx" ON "payment_allocations" USING btree ("order_unit_id") WHERE "payment_allocations"."state" IN ('CLAIMED', 'CAPTURED');--> statement-breakpoint
CREATE UNIQUE INDEX "idempotency_records_scope_op_key_uidx" ON "idempotency_records" USING btree ("actor_scope","operation","key");