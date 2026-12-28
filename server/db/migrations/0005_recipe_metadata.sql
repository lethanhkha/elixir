CREATE TABLE "recipe_version_notes" (
	"recipe_version_id" uuid PRIMARY KEY NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipe_component_meta" (
	"component_id" uuid PRIMARY KEY NOT NULL,
	"recipe_version_id" uuid NOT NULL,
	"qty_per_unit" numeric(20, 6) NOT NULL,
	"waste_pct" numeric(6, 3) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recipe_version_notes" ADD CONSTRAINT "recipe_version_notes_recipe_version_id_recipe_versions_id_fk" FOREIGN KEY ("recipe_version_id") REFERENCES "public"."recipe_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_component_meta" ADD CONSTRAINT "recipe_component_meta_component_id_recipe_components_id_fk" FOREIGN KEY ("component_id") REFERENCES "public"."recipe_components"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_component_meta" ADD CONSTRAINT "recipe_component_meta_recipe_version_id_recipe_versions_id_fk" FOREIGN KEY ("recipe_version_id") REFERENCES "public"."recipe_versions"("id") ON DELETE restrict ON UPDATE no action;
