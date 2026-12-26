import { z } from "zod";
import { InventoryItemSummarySchema } from "./inventory.js";

export const SalesReportResponseSchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  grossRevenueVnd: z.string(),
  discountVnd: z.string(),
  netRevenueVnd: z.string(),
  capturedCashVnd: z.string(),
  capturedMockVnd: z.string(),
  totalCapturedVnd: z.string(),
  prepaidUnearnedVnd: z.string(),
  deliveredUnitCount: z.number().int().nonnegative(),
  snapshotAt: z.string().datetime(),
});
export type SalesReportResponse = z.infer<typeof SalesReportResponseSchema>;

export const CostReportResponseSchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  netRevenueVnd: z.string(),
  cogsVnd: z.string(),
  wipVnd: z.string(),
  lossVnd: z.string(),
  remakeLossVnd: z.string(),
  wasteLossVnd: z.string(),
  countLossVnd: z.string(),
  cancelLossVnd: z.string(),
  grossProfitVnd: z.string(),
  afterLossVnd: z.string(),
  snapshotAt: z.string().datetime(),
});
export type CostReportResponse = z.infer<typeof CostReportResponseSchema>;

export const InventoryReportResponseSchema = z.object({
  snapshotAt: z.string().datetime(),
  totalInventoryValue: z.string(),
  lowStockCount: z.number().int().nonnegative(),
  items: z.array(InventoryItemSummarySchema),
});
export type InventoryReportResponse = z.infer<
  typeof InventoryReportResponseSchema
>;
