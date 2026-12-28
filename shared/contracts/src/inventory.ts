import { z } from "zod";

export const InventoryItemSummarySchema = z.object({
  id: z.string().uuid(),
  sku: z.string(),
  name: z.string(),
  baseUnit: z.enum(["G", "ML", "UNIT"]),
  kind: z.enum(["RAW", "SEMI_FINISHED", "PACKAGING", "BOTTLED"]),
  lowStockThreshold: z.string(),
  totalRemainingQty: z.string(),
  totalReservedQty: z.string(),
  totalAvailableQty: z.string(),
  totalRemainingValue: z.string(),
  isLowStock: z.boolean(),
  perishable: z.boolean(),
  active: z.boolean(),
  version: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type InventoryItemSummary = z.infer<typeof InventoryItemSummarySchema>;

export const LotSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  itemId: z.string().uuid(),
  itemSku: z.string(),
  itemName: z.string(),
  baseUnit: z.enum(["G", "ML", "UNIT"]),
  receivedAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
  initialQty: z.string(),
  remainingQty: z.string(),
  reservedQty: z.string(),
  availableQty: z.string(),
  remainingValue: z.string(),
  state: z.enum(["AVAILABLE", "BLOCKED", "COUNTING"]),
  isExpired: z.boolean(),
});
export type LotSummary = z.infer<typeof LotSummarySchema>;

export const CreateGoodsReceiptLineSchema = z.object({
  itemId: z.string().uuid(),
  qtyBase: z.string().regex(/^\d+(\.\d{1,6})?$/),
  totalValue: z.string().regex(/^\d+(\.\d{1,6})?$/),
  expiresAt: z.string().datetime().optional(),
  lotCode: z.string().trim().min(2).max(64).optional(),
});
export type CreateGoodsReceiptLine = z.infer<
  typeof CreateGoodsReceiptLineSchema
>;

export const CreateGoodsReceiptRequestSchema = z.object({
  source: z.enum(["OPENING", "SUPPLIER"]).default("SUPPLIER"),
  supplierName: z.string().trim().max(120).optional(),
  note: z.string().trim().max(240).optional(),
  lines: z.array(CreateGoodsReceiptLineSchema).min(1).max(30),
});
export type CreateGoodsReceiptRequest = z.infer<
  typeof CreateGoodsReceiptRequestSchema
>;

export const GoodsReceiptResponseSchema = z.object({
  receiptId: z.string().uuid(),
  documentCode: z.string(),
  receivedAt: z.string().datetime(),
  lotsCreated: z.array(
    z.object({
      lotId: z.string().uuid(),
      code: z.string(),
      itemId: z.string().uuid(),
      qtyBase: z.string(),
      totalValue: z.string(),
    }),
  ),
});
export type GoodsReceiptResponse = z.infer<typeof GoodsReceiptResponseSchema>;
