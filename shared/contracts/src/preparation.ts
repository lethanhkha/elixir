import { z } from "zod";
import { OrderChannelSchema } from "./orders.js";

export const AttemptKindSchema = z.enum(["ORIGINAL", "REMAKE"]);
export const AttemptStateSchema = z.enum([
  "QUEUED",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "DISCARDED",
]);

export const PreparationQueueItemSchema = z.object({
  attemptId: z.string().uuid(),
  attemptNo: z.number().int().min(1),
  kind: AttemptKindSchema,
  state: AttemptStateSchema,
  attemptVersion: z.number().int().min(1),
  orderUnitId: z.string().uuid(),
  unitOrdinal: z.number().int().min(1),
  orderId: z.string().uuid(),
  publicCode: z.string(),
  channel: OrderChannelSchema,
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  productName: z.string(),
  variantName: z.string(),
  options: z.array(z.string()),
  note: z.string().nullable(),
  acceptedAt: z.string().datetime(),
  startedAt: z.string().datetime().nullable(),
  readyAt: z.string().datetime().nullable(),
});
export type PreparationQueueItem = z.infer<typeof PreparationQueueItemSchema>;

export const PreparationProductAvailabilitySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  temporarilyUnavailable: z.boolean(),
});
export type PreparationProductAvailability = z.infer<
  typeof PreparationProductAvailabilitySchema
>;

export const ToggleProductOutOfStockRequestSchema = z.object({
  temporarilyUnavailable: z.boolean().optional(),
});
export type ToggleProductOutOfStockRequest = z.infer<
  typeof ToggleProductOutOfStockRequestSchema
>;

export const RemakeUnitProposalRequestSchema = z.object({
  reason: z.string().trim().min(2).max(240),
});
export type RemakeUnitProposalRequest = z.infer<
  typeof RemakeUnitProposalRequestSchema
>;

export const RemakeUnitProposalResponseSchema = z.object({
  orderUnitId: z.string().uuid(),
  approvalId: z.string().uuid(),
  status: z.literal("PENDING"),
  message: z.string(),
});
export type RemakeUnitProposalResponse = z.infer<
  typeof RemakeUnitProposalResponseSchema
>;

export const PreparationQueueResponseSchema = z.object({
  items: z.array(PreparationQueueItemSchema),
});
export type PreparationQueueResponse = z.infer<
  typeof PreparationQueueResponseSchema
>;

export const AttemptTransitionRequestSchema = z.object({
  expectedVersion: z.number().int().min(1),
});
export type AttemptTransitionRequest = z.infer<
  typeof AttemptTransitionRequestSchema
>;

export const DeliverUnitRequestSchema = z.object({
  attemptId: z.string().uuid(),
  expectedVersion: z.number().int().min(1),
});
export type DeliverUnitRequest = z.infer<typeof DeliverUnitRequestSchema>;
