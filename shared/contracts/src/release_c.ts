import { z } from "zod";

export const TableWithSessionSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  label: z.string(),
  qrPublicId: z.string(),
  active: z.boolean(),
  openSession: z
    .object({
      id: z.string().uuid(),
      openedAt: z.string().datetime(),
      version: z.number().int(),
    })
    .nullable(),
});
export type TableWithSession = z.infer<typeof TableWithSessionSchema>;

export const OpenTableSessionRequestSchema = z.object({
  tableId: z.string().uuid(),
});

export const MoveTableSessionRequestSchema = z.object({
  toTableId: z.string().uuid(),
  expectedVersion: z.number().int().min(1),
});

export const TransferTableSessionRequestSchema = z.object({
  targetTableId: z.string().uuid(),
  note: z.string().trim().max(240).optional(),
});
export type TransferTableSessionRequest = z.infer<
  typeof TransferTableSessionRequestSchema
>;

export const TransferTableSessionResponseSchema = z.object({
  id: z.string().uuid(),
  tableId: z.string().uuid(),
  previousTableId: z.string().uuid(),
  version: z.number().int(),
  movedOrderIds: z.array(z.string().uuid()),
});
export type TransferTableSessionResponse = z.infer<
  typeof TransferTableSessionResponseSchema
>;

export const CloseTableSessionRequestSchema = z.object({
  expectedVersion: z.number().int().min(1),
});

export const MemberRegisterRequestSchema = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(2).max(80),
});

export const MemberLoginRequestSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export const MemberAuthResponseSchema = z.object({
  customerId: z.string().uuid(),
  displayName: z.string(),
  csrfToken: z.string(),
  recoveryCode: z.string().optional(),
});
export type MemberAuthResponse = z.infer<typeof MemberAuthResponseSchema>;

export const LoyaltySummarySchema = z.object({
  customerId: z.string().uuid(),
  displayName: z.string(),
  balancePoints: z.number().int(),
  entries: z.array(
    z.object({
      id: z.string().uuid(),
      orderId: z.string().uuid().nullable(),
      kind: z.enum(["EARN", "REDEEM", "REVERSAL"]),
      signedPoints: z.number().int(),
      note: z.string().nullable(),
      createdAt: z.string().datetime(),
    }),
  ),
});
export type LoyaltySummary = z.infer<typeof LoyaltySummarySchema>;

export const PromotionDtoSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(["FIXED", "PERCENT"]),
  value: z.string(),
  minOrderVnd: z.string(),
  usageLimit: z.number().int().nullable(),
  usedCount: z.number().int(),
  active: z.boolean(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable(),
});
export type PromotionDto = z.infer<typeof PromotionDtoSchema>;

export const CreatePromotionRequestSchema = z.object({
  code: z.string().trim().min(3).max(32),
  name: z.string().trim().min(2).max(120),
  type: z.enum(["FIXED", "PERCENT"]),
  value: z.string().regex(/^[1-9]\d*$/),
  minOrderVnd: z.string().regex(/^\d+$/).default("0"),
  usageLimit: z.number().int().positive().nullable().optional(),
  active: z.boolean().default(true),
});

export const UpdatePromotionRequestSchema = z.object({
  active: z.boolean().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
});
