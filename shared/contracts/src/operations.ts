import { z } from "zod";

export const CreateApprovalRequestSchema = z.object({
  action: z.enum([
    "WASTE",
    "STOCK_COUNT_POST",
    "UNIT_CANCEL",
    "UNIT_REMAKE",
    "REFUND",
  ]),
  targetId: z.string().min(1),
  expectedVersion: z.number().int().positive().optional(),
  reason: z.string().trim().min(2).max(240),
});
export type CreateApprovalRequest = z.infer<typeof CreateApprovalRequestSchema>;

export const ApprovalResponseSchema = z.object({
  id: z.string().uuid(),
  action: z.string(),
  targetId: z.string(),
  reason: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  createdAt: z.string().datetime(),
});
export type ApprovalResponse = z.infer<typeof ApprovalResponseSchema>;

export const ApprovalStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ApprovalQueueItemSchema = z.object({
  id: z.string().uuid(),
  action: z.string(),
  targetId: z.string(),
  reason: z.string(),
  status: ApprovalStatusSchema,
  requesterId: z.string().uuid(),
  requesterName: z.string(),
  approverId: z.string().uuid().nullable(),
  approverName: z.string().nullable(),
  expectedVersion: z.number().int().nullable(),
  consumedAt: z.string().datetime().nullable(),
  decidedAt: z.string().datetime().nullable(),
  decisionNote: z.string().nullable(),
  createdAt: z.string().datetime(),
  target: z.object({
    type: z.string(),
    label: z.string(),
    reference: z.string().nullable(),
    link: z.string().nullable(),
  }),
});
export type ApprovalQueueItem = z.infer<typeof ApprovalQueueItemSchema>;

export const ApproveApprovalRequestSchema = z.object({
  note: z.string().trim().max(240).optional(),
});
export type ApproveApprovalRequest = z.infer<
  typeof ApproveApprovalRequestSchema
>;

export const RejectApprovalRequestSchema = z.object({
  reason: z.string().trim().min(2).max(240),
});
export type RejectApprovalRequest = z.infer<
  typeof RejectApprovalRequestSchema
>;

export const CreateProductionBatchRequestSchema = z.object({
  inputs: z
    .array(
      z.object({
        lotId: z.string().uuid(),
        qty: z.string().regex(/^\d+(\.\d{1,6})?$/),
      }),
    )
    .min(1)
    .max(20),
  outputItemId: z.string().uuid(),
  actualOutputQty: z.string().regex(/^\d+(\.\d{1,6})?$/),
  outputLotCode: z.string().trim().min(2).max(64).optional(),
  expiresAt: z.string().datetime().optional(),
  note: z.string().trim().max(240).optional(),
});
export type CreateProductionBatchRequest = z.infer<
  typeof CreateProductionBatchRequestSchema
>;

export const ProductionBatchResponseSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  state: z.enum(["POSTED", "FAILED_ZERO_OUTPUT"]),
  outputItemId: z.string().uuid(),
  outputItemName: z.string(),
  outputLotId: z.string().uuid().nullable(),
  outputLotCode: z.string().nullable(),
  actualOutputQty: z.string(),
  totalInputValue: z.string(),
  occurredAt: z.string().datetime(),
});
export type ProductionBatchResponse = z.infer<
  typeof ProductionBatchResponseSchema
>;

export const ProductionBatchDetailSchema =
  ProductionBatchResponseSchema.extend({
    documentId: z.string().uuid(),
    documentCode: z.string(),
    note: z.string().nullable(),
    actorName: z.string(),
    inputs: z.array(
      z.object({
        id: z.string().uuid(),
        inputLotId: z.string().uuid(),
        inputLotCode: z.string(),
        inputItemId: z.string().uuid(),
        inputItemName: z.string(),
        inputItemSku: z.string(),
        baseUnit: z.string(),
        qty: z.string(),
        value: z.string(),
      }),
    ),
  });
export type ProductionBatchDetail = z.infer<
  typeof ProductionBatchDetailSchema
>;

export const WasteDocumentLineSchema = z.object({
  id: z.string().uuid(),
  lineNo: z.number().int(),
  lotId: z.string().uuid(),
  lotCode: z.string(),
  itemId: z.string().uuid(),
  itemSku: z.string(),
  itemName: z.string(),
  baseUnit: z.string(),
  qty: z.string(),
  lossValue: z.string(),
  occurredAt: z.string().datetime(),
});

export const WasteDocumentListItemSchema = z.object({
  id: z.string().uuid(),
  documentCode: z.string(),
  state: z.enum(["DRAFT", "POSTED"]),
  reason: z.string().nullable(),
  postedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  lineCount: z.number().int(),
  totalQty: z.string(),
  lossValue: z.string(),
});
export type WasteDocumentListItem = z.infer<
  typeof WasteDocumentListItemSchema
>;

export const WasteDocumentDetailSchema = WasteDocumentListItemSchema.extend({
  lines: z.array(WasteDocumentLineSchema),
});
export type WasteDocumentDetail = z.infer<typeof WasteDocumentDetailSchema>;

export const CreateWasteRequestSchema = z.object({
  lotId: z.string().uuid(),
  qty: z.string().regex(/^\d+(\.\d{1,6})?$/),
  approvalId: z.string().uuid(),
  reason: z.string().trim().min(2).max(240),
});
export type CreateWasteRequest = z.infer<typeof CreateWasteRequestSchema>;

export const WasteResponseSchema = z.object({
  documentCode: z.string(),
  lotId: z.string().uuid(),
  lotCode: z.string(),
  wastedQty: z.string(),
  lossValue: z.string(),
});
export type WasteResponse = z.infer<typeof WasteResponseSchema>;

export const CreateStockCountRequestSchema = z.object({
  lotIds: z.array(z.string().uuid()).min(1).max(30),
  note: z.string().trim().max(240).optional(),
});
export type CreateStockCountRequest = z.infer<
  typeof CreateStockCountRequestSchema
>;

export const SubmitStockCountRequestSchema = z.object({
  lines: z
    .array(
      z.object({
        lotId: z.string().uuid(),
        countedQty: z.string().regex(/^\d+(\.\d{1,6})?$/),
      }),
    )
    .min(1),
});
export type SubmitStockCountRequest = z.infer<
  typeof SubmitStockCountRequestSchema
>;

export const PostStockCountRequestSchema = z.object({
  approvalId: z.string().uuid(),
});
export type PostStockCountRequest = z.infer<typeof PostStockCountRequestSchema>;

export const StockCountLineSchema = z.object({
  lotId: z.string().uuid(),
  lotCode: z.string(),
  itemName: z.string(),
  baseUnit: z.enum(["G", "ML", "UNIT"]),
  snapshotQty: z.string(),
  snapshotValue: z.string(),
  countedQty: z.string().nullable(),
  qtyVariance: z.string().nullable(),
  valueAdjustment: z.string().nullable(),
});

export const StockCountSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  state: z.enum(["COUNTING", "SUBMITTED", "POSTED", "CANCELLED"]),
  note: z.string().nullable(),
  createdAt: z.string().datetime(),
  postedAt: z.string().datetime().nullable(),
  lines: z.array(StockCountLineSchema),
});
export type StockCountSummary = z.infer<typeof StockCountSummarySchema>;

export const CancelUnitRequestSchema = z.object({
  approvalId: z.string().uuid(),
  reason: z.string().trim().min(2).max(240),
});
export type CancelUnitRequest = z.infer<typeof CancelUnitRequestSchema>;

export const RemakeUnitRequestSchema = z.object({
  approvalId: z.string().uuid(),
  reason: z.string().trim().min(2).max(240),
});
export type RemakeUnitRequest = z.infer<typeof RemakeUnitRequestSchema>;

export const CreateRefundRequestSchema = z.object({
  paymentIntentId: z.string().uuid(),
  unitIds: z.array(z.string().uuid()).min(1).optional(),
  approvalId: z.string().uuid(),
  reason: z.string().trim().min(2).max(240),
});
export type CreateRefundRequest = z.infer<typeof CreateRefundRequestSchema>;

export const RefundResponseSchema = z.object({
  id: z.string().uuid(),
  paymentIntentId: z.string().uuid(),
  amountVnd: z.string(),
  method: z.string(),
  state: z.enum(["PENDING", "COMPLETED", "FAILED"]),
  reason: z.string(),
  resolvedAt: z.string().datetime().nullable(),
});
export type RefundResponse = z.infer<typeof RefundResponseSchema>;

export const UnitTraceResponseSchema = z.object({
  orderUnitId: z.string().uuid(),
  orderId: z.string().uuid(),
  publicCode: z.string(),
  ordinal: z.number().int(),
  productName: z.string(),
  variantName: z.string(),
  status: z.string(),
  deliveredAt: z.string().datetime().nullable(),
  attempts: z.array(
    z.object({
      attemptId: z.string().uuid(),
      attemptNo: z.number().int(),
      kind: z.string(),
      state: z.string(),
      movements: z.array(
        z.object({
          movementId: z.string().uuid(),
          documentCode: z.string(),
          lotId: z.string().uuid(),
          lotCode: z.string(),
          itemSku: z.string(),
          itemName: z.string(),
          qtyDelta: z.string(),
          valueDelta: z.string(),
          occurredAt: z.string().datetime(),
          productionBatch: z
            .object({
              code: z.string(),
              state: z.string(),
              inputs: z.array(
                z.object({
                  inputLotCode: z.string(),
                  inputItemName: z.string(),
                  qty: z.string(),
                  value: z.string(),
                }),
              ),
            })
            .nullable(),
        }),
      ),
    }),
  ),
});
export type UnitTraceResponse = z.infer<typeof UnitTraceResponseSchema>;
