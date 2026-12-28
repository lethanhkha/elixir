import { z } from "zod";

const BaseUnitSchema = z.enum(["G", "ML", "UNIT"]);
const InventoryKindSchema = z.enum([
  "RAW",
  "SEMI_FINISHED",
  "PACKAGING",
  "BOTTLED",
]);
const RecipeStateSchema = z.enum(["DRAFT", "PUBLISHED", "RETIRED"]);
const FlavorToneValueSchema = z.enum([
  "mango",
  "espresso",
  "avocado",
  "citrus",
  "botanical",
]);

const DecimalQtySchema = z
  .union([
    z.number().finite().positive(),
    z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,6})?$/, "Số lượng không hợp lệ.")
      .refine((v) => Number(v) > 0, "Số lượng phải lớn hơn 0."),
  ])
  .describe("So luong thap phan (number hoac string)");

const NonNegativeDecimalSchema = z
  .union([
    z.number().finite().nonnegative(),
    z.string().trim().regex(/^\d+(\.\d{1,6})?$/, "Giá trị không hợp lệ."),
  ])
  .default("0");

/* -------------------------------------------------------------------------- */
/*                          Categories / Option groups                        */
/* -------------------------------------------------------------------------- */

export const AdminCategoryCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang."),
  name: z.string().trim().min(1).max(120),
  sortOrder: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export type AdminCategoryCreate = z.infer<typeof AdminCategoryCreateSchema>;

export const AdminCategoryUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang.")
    .optional(),
  name: z.string().trim().min(1).max(120).optional(),
  sortOrder: z.coerce.number().int().optional(),
  active: z.boolean().optional(),
});
export type AdminCategoryUpdate = z.infer<typeof AdminCategoryUpdateSchema>;

export const AdminCategorySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  productCount: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminCategory = z.infer<typeof AdminCategorySchema>;

export const AdminOptionValueCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang."),
  name: z.string().trim().min(1).max(120),
  extraPriceVnd: z.coerce.number().int().nonnegative().default(0),
  isDefault: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export type AdminOptionValueCreate = z.infer<
  typeof AdminOptionValueCreateSchema
>;

export const AdminOptionValueSchema = z.object({
  id: z.string().uuid(),
  groupId: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  extraPriceVnd: z.number().int().nonnegative(),
  isDefault: z.boolean(),
  sortOrder: z.number().int(),
  active: z.boolean(),
});
export type AdminOptionValue = z.infer<typeof AdminOptionValueSchema>;

export const AdminOptionGroupCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang."),
  name: z.string().trim().min(1).max(120),
  minChoices: z.coerce.number().int().nonnegative().default(0),
  maxChoices: z.coerce.number().int().positive().default(1),
  active: z.boolean().default(true),
  values: z.array(AdminOptionValueCreateSchema).max(50).optional(),
});
export type AdminOptionGroupCreate = z.infer<
  typeof AdminOptionGroupCreateSchema
>;

export const AdminOptionGroupUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang.")
    .optional(),
  name: z.string().trim().min(1).max(120).optional(),
  minChoices: z.coerce.number().int().nonnegative().optional(),
  maxChoices: z.coerce.number().int().positive().optional(),
  active: z.boolean().optional(),
});
export type AdminOptionGroupUpdate = z.infer<
  typeof AdminOptionGroupUpdateSchema
>;

export const AdminOptionGroupSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  minChoices: z.number().int(),
  maxChoices: z.number().int(),
  active: z.boolean(),
  version: z.number().int(),
  values: z.array(AdminOptionValueSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminOptionGroup = z.infer<typeof AdminOptionGroupSchema>;

/* -------------------------------------------------------------------------- */
/*                                  Products                                  */
/* -------------------------------------------------------------------------- */

export const AdminProductVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sizeCode: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã size chỉ gồm chữ, số, gạch ngang."),
  label: z.string().trim().min(1).max(80),
  basePriceVnd: z.coerce.number().int().nonnegative(),
  active: z.boolean().default(true),
});
export type AdminProductVariantInput = z.infer<
  typeof AdminProductVariantInputSchema
>;

export const AdminProductCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang."),
  categoryId: z.string().uuid(),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).default(""),
  imageKey: z.string().trim().max(500).nullable().optional(),
  flavorTone: FlavorToneValueSchema.default("mango"),
  isConfigurable: z.boolean().default(true),
  active: z.boolean().default(true),
  temporarilyUnavailable: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
  optionGroupIds: z.array(z.string().uuid()).default([]),
  variants: z.array(AdminProductVariantInputSchema).min(1).max(20),
});
export type AdminProductCreate = z.infer<typeof AdminProductCreateSchema>;

export const AdminProductUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang.")
    .optional(),
  categoryId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  imageKey: z.string().trim().max(500).nullable().optional(),
  flavorTone: FlavorToneValueSchema.optional(),
  isConfigurable: z.boolean().optional(),
  active: z.boolean().optional(),
  temporarilyUnavailable: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
  optionGroupIds: z.array(z.string().uuid()).optional(),
  variants: z.array(AdminProductVariantInputSchema).min(1).max(20).optional(),
});
export type AdminProductUpdate = z.infer<typeof AdminProductUpdateSchema>;

export const AdminVariantSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  sizeCode: z.string(),
  label: z.string(),
  basePriceVnd: z.number().int().nonnegative(),
  activeRecipeVersionId: z.string().uuid().nullable(),
  version: z.number().int(),
  active: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminVariant = z.infer<typeof AdminVariantSchema>;

export const AdminProductSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  categoryId: z.string().uuid(),
  categoryName: z.string(),
  name: z.string(),
  description: z.string(),
  imageKey: z.string().nullable(),
  flavorTone: FlavorToneValueSchema,
  isConfigurable: z.boolean(),
  active: z.boolean(),
  temporarilyUnavailable: z.boolean(),
  sortOrder: z.number().int(),
  variants: z.array(AdminVariantSchema),
  optionGroupIds: z.array(z.string().uuid()),
  publishedRecipeCount: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AdminProduct = z.infer<typeof AdminProductSchema>;

/* -------------------------------------------------------------------------- */
/*                                  Recipes                                   */
/* -------------------------------------------------------------------------- */

export const RecipeComponentInputSchema = z.object({
  inventoryItemId: z.string().uuid(),
  qtyPerUnit: DecimalQtySchema,
  wastePct: z.coerce.number().min(0).max(100).optional().default(0),
});
export type RecipeComponentInput = z.infer<typeof RecipeComponentInputSchema>;

export const RecipeDraftCreateSchema = z
  .object({
    variantId: z.string().uuid(),
    notes: z.string().trim().max(1000).optional().default(""),
    components: z.array(RecipeComponentInputSchema).min(1).max(100),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    for (const comp of value.components) {
      if (seen.has(comp.inventoryItemId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["components"],
          message: "Mỗi nguyên liệu chỉ được xuất hiện một lần trong công thức.",
        });
      }
      seen.add(comp.inventoryItemId);
    }
  });
export type RecipeDraftCreate = z.infer<typeof RecipeDraftCreateSchema>;

export const RecipeComponentSchema = z.object({
  id: z.string().uuid(),
  inventoryItemId: z.string().uuid(),
  inventoryItemSku: z.string(),
  inventoryItemName: z.string(),
  baseUnit: BaseUnitSchema,
  qtyPerUnit: z.string(),
  wastePct: z.number(),
  qtyBase: z.string(),
  unitCostVnd: z.number(),
  estimatedCostVnd: z.number(),
});
export type RecipeComponentDto = z.infer<typeof RecipeComponentSchema>;

export const RecipeVersionSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  variantId: z.string().uuid(),
  variantSizeCode: z.string(),
  variantLabel: z.string(),
  revision: z.number().int(),
  state: RecipeStateSchema,
  notes: z.string(),
  effectiveAt: z.string().datetime().nullable(),
  publishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  estimatedCostVnd: z.number(),
  components: z.array(RecipeComponentSchema),
});
export type RecipeVersionDto = z.infer<typeof RecipeVersionSchema>;

export const RecipeVariantSummarySchema = z.object({
  id: z.string().uuid(),
  sizeCode: z.string(),
  label: z.string(),
  basePriceVnd: z.number().int().nonnegative(),
  active: z.boolean(),
  activeRecipeVersionId: z.string().uuid().nullable(),
});
export type RecipeVariantSummary = z.infer<typeof RecipeVariantSummarySchema>;

export const RecipeCostBasisSchema = z.object({
  inventoryItemId: z.string().uuid(),
  sku: z.string(),
  name: z.string(),
  baseUnit: BaseUnitSchema,
  unitCostVnd: z.number(),
  availableQty: z.string(),
});
export type RecipeCostBasis = z.infer<typeof RecipeCostBasisSchema>;

export const RecipeProductDetailSchema = z.object({
  productId: z.string().uuid(),
  productCode: z.string(),
  productName: z.string(),
  categoryId: z.string().uuid(),
  categoryName: z.string(),
  imageKey: z.string().nullable(),
  active: z.boolean(),
  variants: z.array(RecipeVariantSummarySchema),
  versions: z.array(RecipeVersionSchema),
  costBasis: z.array(RecipeCostBasisSchema),
});
export type RecipeProductDetail = z.infer<typeof RecipeProductDetailSchema>;

export const RecipeProductSummarySchema = z.object({
  productId: z.string().uuid(),
  productCode: z.string(),
  productName: z.string(),
  categoryName: z.string(),
  imageKey: z.string().nullable(),
  active: z.boolean(),
  temporarilyUnavailable: z.boolean(),
  variantCount: z.number().int(),
  publishedRecipeCount: z.number().int(),
  activeRecipeVersionId: z.string().uuid().nullable(),
  activeRecipeRevision: z.number().int().nullable(),
  activeRecipeState: RecipeStateSchema.nullable(),
  estimatedCostVnd: z.number(),
  activeRecipe: RecipeVersionSchema.nullable(),
});
export type RecipeProductSummary = z.infer<typeof RecipeProductSummarySchema>;

/* -------------------------------------------------------------------------- */
/*                             Inventory & Suppliers                           */
/* -------------------------------------------------------------------------- */

export const InventoryItemCreateSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã SKU chỉ gồm chữ, số, gạch ngang."),
  name: z.string().trim().min(1).max(160),
  baseUnit: BaseUnitSchema,
  kind: InventoryKindSchema,
  lowStockThreshold: NonNegativeDecimalSchema,
  perishable: z.boolean().default(true),
  active: z.boolean().default(true),
});
export type InventoryItemCreate = z.infer<typeof InventoryItemCreateSchema>;

export const InventoryItemUpdateSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã SKU chỉ gồm chữ, số, gạch ngang.")
    .optional(),
  name: z.string().trim().min(1).max(160).optional(),
  baseUnit: BaseUnitSchema.optional(),
  kind: InventoryKindSchema.optional(),
  lowStockThreshold: NonNegativeDecimalSchema.optional(),
  perishable: z.boolean().optional(),
  active: z.boolean().optional(),
});
export type InventoryItemUpdate = z.infer<typeof InventoryItemUpdateSchema>;

export const InventoryItemLotDetailSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  receivedAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
  initialQty: z.string(),
  remainingQty: z.string(),
  reservedQty: z.string(),
  availableQty: z.string(),
  state: z.enum(["AVAILABLE", "BLOCKED", "COUNTING"]),
  isExpired: z.boolean(),
  unitCostVnd: z.number().optional(),
  remainingValue: z.string().optional(),
});
export type InventoryItemLotDetail = z.infer<
  typeof InventoryItemLotDetailSchema
>;

export const InventoryItemMovementDetailSchema = z.object({
  id: z.string().uuid(),
  occurredAt: z.string().datetime(),
  documentId: z.string().uuid(),
  documentCode: z.string(),
  documentType: z.string(),
  lotId: z.string().uuid(),
  lotCode: z.string(),
  qtyDelta: z.string(),
  valueDelta: z.string().optional(),
});
export type InventoryItemMovementDetail = z.infer<
  typeof InventoryItemMovementDetailSchema
>;

export const InventoryItemDetailSchema = z.object({
  id: z.string().uuid(),
  sku: z.string(),
  name: z.string(),
  baseUnit: BaseUnitSchema,
  kind: InventoryKindSchema,
  lowStockThreshold: z.string(),
  perishable: z.boolean(),
  active: z.boolean(),
  version: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  onHandQty: z.string(),
  reservedQty: z.string(),
  availableQty: z.string(),
  isLowStock: z.boolean(),
  canViewCosts: z.boolean(),
  totalRemainingValue: z.string().optional(),
  lots: z.array(InventoryItemLotDetailSchema),
  recentMovements: z.array(InventoryItemMovementDetailSchema),
});
export type InventoryItemDetail = z.infer<typeof InventoryItemDetailSchema>;

export const SupplierCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang."),
  displayName: z.string().trim().min(1).max(160),
  contactNote: z.string().trim().max(300).nullable().optional(),
  active: z.boolean().default(true),
});
export type SupplierCreate = z.infer<typeof SupplierCreateSchema>;

export const SupplierUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ, số, gạch ngang.")
    .optional(),
  displayName: z.string().trim().min(1).max(160).optional(),
  contactNote: z.string().trim().max(300).nullable().optional(),
  active: z.boolean().optional(),
});
export type SupplierUpdate = z.infer<typeof SupplierUpdateSchema>;

export const SupplierSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  displayName: z.string(),
  active: z.boolean(),
  contactNote: z.string().nullable(),
  createdAt: z.string().datetime(),
  receiptCount: z.number().int(),
});
export type SupplierDto = z.infer<typeof SupplierSchema>;

export const SupplierGoodsReceiptSchema = z.object({
  id: z.string().uuid(),
  source: z.enum(["OPENING", "SUPPLIER"]),
  note: z.string().nullable(),
  receivedAt: z.string().datetime(),
  receivedBy: z.string().uuid(),
  receivedByName: z.string(),
  stockDocumentId: z.string().uuid(),
  documentCode: z.string(),
  lineCount: z.number().int(),
  totalValue: z.string(),
});
export type SupplierGoodsReceipt = z.infer<typeof SupplierGoodsReceiptSchema>;

export const SupplierDetailSchema = SupplierSchema.extend({
  receipts: z.array(SupplierGoodsReceiptSchema),
});
export type SupplierDetail = z.infer<typeof SupplierDetailSchema>;
