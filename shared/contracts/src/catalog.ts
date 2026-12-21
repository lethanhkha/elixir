import { z } from "zod";

export const PublicOptionValueSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  extraPriceVnd: z.number().int().nonnegative(),
  isDefault: z.boolean(),
});

export type PublicOptionValue = z.infer<typeof PublicOptionValueSchema>;

export const PublicOptionGroupSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  minChoices: z.number().int().nonnegative(),
  maxChoices: z.number().int().positive(),
  values: z.array(PublicOptionValueSchema),
});

export type PublicOptionGroup = z.infer<typeof PublicOptionGroupSchema>;

export const PublicVariantSchema = z.object({
  id: z.string().uuid(),
  sizeCode: z.string(),
  label: z.string(),
  basePriceVnd: z.number().int().nonnegative(),
});

export type PublicVariant = z.infer<typeof PublicVariantSchema>;

export const FlavorToneSchema = z.enum([
  "mango",
  "espresso",
  "avocado",
  "citrus",
  "botanical",
]);

export type FlavorTone = z.infer<typeof FlavorToneSchema>;

export const PublicProductSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  categoryId: z.string().uuid(),
  name: z.string(),
  description: z.string(),
  imageKey: z.string().nullable(),
  temporarilyUnavailable: z.boolean(),
  isConfigurable: z.boolean(),
  flavorTone: FlavorToneSchema,
  variants: z.array(PublicVariantSchema).min(1),
  optionGroups: z.array(PublicOptionGroupSchema),
});

export type PublicProduct = z.infer<typeof PublicProductSchema>;

export const PublicCategorySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  products: z.array(PublicProductSchema),
});

export type PublicCategory = z.infer<typeof PublicCategorySchema>;

export const PublicMenuResponseSchema = z.object({
  categories: z.array(PublicCategorySchema),
  updatedAt: z.string(),
});

export type PublicMenuResponse = z.infer<typeof PublicMenuResponseSchema>;
