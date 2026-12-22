import { z } from "zod";

export const ShiftStateSchema = z.enum(["OPEN", "CLOSING", "CLOSED"]);
export type ShiftState = z.infer<typeof ShiftStateSchema>;

export const CashEntryKindSchema = z.enum([
  "OPENING",
  "SALE",
  "REFUND",
  "OTHER_IN",
  "OTHER_OUT",
]);
export type CashEntryKind = z.infer<typeof CashEntryKindSchema>;

export const OpenShiftRequestSchema = z.object({
  registerCode: z.string().trim().min(1).max(32).default("MAIN"),
  openingCashVnd: z.string().regex(/^\d+$/),
});
export type OpenShiftRequest = z.infer<typeof OpenShiftRequestSchema>;

export const CashEntryRequestSchema = z.object({
  kind: z.enum(["OTHER_IN", "OTHER_OUT"]),
  amountVnd: z.string().regex(/^[1-9]\d*$/),
  reason: z.string().trim().min(2).max(200),
});
export type CashEntryRequest = z.infer<typeof CashEntryRequestSchema>;

export const CloseShiftRequestSchema = z.object({
  actualCashVnd: z.string().regex(/^\d+$/),
  reason: z.string().trim().max(200).optional(),
  expectedVersion: z.number().int().min(1),
});
export type CloseShiftRequest = z.infer<typeof CloseShiftRequestSchema>;

export const CashEntryDtoSchema = z.object({
  id: z.string().uuid(),
  kind: CashEntryKindSchema,
  signedAmountVnd: z.string(),
  paymentIntentId: z.string().uuid().nullable(),
  reason: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type CashEntryDto = z.infer<typeof CashEntryDtoSchema>;

export const ShiftSummarySchema = z.object({
  id: z.string().uuid(),
  registerCode: z.string(),
  state: ShiftStateSchema,
  openingCashVnd: z.string(),
  expectedCashVnd: z.string(),
  actualCashVnd: z.string().nullable(),
  varianceVnd: z.string().nullable(),
  openedAt: z.string().datetime(),
  closedAt: z.string().datetime().nullable(),
  version: z.number().int().min(1),
  entries: z.array(CashEntryDtoSchema),
});
export type ShiftSummary = z.infer<typeof ShiftSummarySchema>;
