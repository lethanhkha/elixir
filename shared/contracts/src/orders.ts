import { z } from "zod";

export const OrderChannelSchema = z.enum(["DINE_IN", "COUNTER", "PICKUP"]);
export type OrderChannel = z.infer<typeof OrderChannelSchema>;

export const AdmissionStatusSchema = z.enum([
  "PENDING_ACCEPTANCE",
  "ACCEPTED",
  "REJECTED",
]);
export type AdmissionStatus = z.infer<typeof AdmissionStatusSchema>;

export const UnitStatusSchema = z.enum([
  "PENDING",
  "QUEUED",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
  "CANCELLED",
]);
export type UnitStatus = z.infer<typeof UnitStatusSchema>;

export const PaymentMethodSchema = z.enum(["CASH", "VNPAY", "MOCK"]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PaymentIntentStateSchema = z.enum([
  "PENDING",
  "CAPTURED",
  "FAILED",
  "EXPIRED",
  "RECONCILING",
  "NEEDS_REVIEW",
]);
export type PaymentIntentState = z.infer<typeof PaymentIntentStateSchema>;

export const OrderItemInputSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20),
  optionValueIds: z.array(z.string().uuid()).max(10).default([]),
  note: z.string().trim().max(200).optional(),
});
export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;

export const QuoteRequestSchema = z
  .object({
    channel: OrderChannelSchema,
    tableCode: z.string().trim().min(1).max(32).optional(),
    pickupAt: z.string().datetime().optional(),
    promoCode: z.string().trim().min(1).max(32).optional(),
    items: z.array(OrderItemInputSchema).min(1).max(50),
  })
  .superRefine((val, ctx) => {
    const totalUnits = val.items.reduce((sum, i) => sum + i.quantity, 0);
    if (totalUnits > 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Một đơn tối đa 50 ly.",
        path: ["items"],
      });
    }
  });
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

export const QuoteLineBreakdownSchema = z.object({
  variantId: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  variantName: z.string(),
  optionValueIds: z.array(z.string().uuid()),
  optionLabels: z.array(z.string()),
  note: z.string().nullable(),
  quantity: z.number().int().min(1),
  unitGrossVnd: z.string(),
  lineGrossVnd: z.string(),
});
export type QuoteLineBreakdown = z.infer<typeof QuoteLineBreakdownSchema>;

export const QuoteResponseSchema = z.object({
  quoteHash: z.string().min(32),
  expiresAt: z.string().datetime(),
  catalogVersion: z.number().int().nonnegative(),
  promoCode: z.string().nullable().optional(),
  grossTotalVnd: z.string(),
  discountTotalVnd: z.string(),
  netTotalVnd: z.string(),
  items: z.array(QuoteLineBreakdownSchema),
});
export type QuoteResponse = z.infer<typeof QuoteResponseSchema>;

export const CreateOrderRequestSchema = z.object({
  channel: OrderChannelSchema,
  tableCode: z.string().trim().min(1).max(32).optional(),
  pickupAt: z.string().datetime().optional(),
  promoCode: z.string().trim().min(1).max(32).optional(),
  contactName: z.string().trim().max(80).optional(),
  note: z.string().trim().max(200).optional(),
  items: z.array(OrderItemInputSchema).min(1).max(50),
  quoteHash: z.string().min(32),
  quoteExpiresAt: z.string().datetime(),
});
export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;

export const OrderPaymentSummarySchema = z.object({
  totalNetVnd: z.string(),
  paidVnd: z.string(),
  remainingVnd: z.string(),
  paymentStatus: z.enum(["UNPAID", "PARTIAL", "PAID"]),
});
export type OrderPaymentSummary = z.infer<typeof OrderPaymentSummarySchema>;

export const OrderUnitCustomerSchema = z.object({
  id: z.string().uuid(),
  ordinal: z.number().int().min(1),
  productName: z.string(),
  variantName: z.string(),
  options: z.array(z.string()),
  note: z.string().nullable(),
  grossVnd: z.string().optional(),
  discountVnd: z.string().optional(),
  netVnd: z.string(),
  status: UnitStatusSchema,
  deliveredAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  version: z.number().int().min(1),
});
export type OrderUnitCustomer = z.infer<typeof OrderUnitCustomerSchema>;

export const OrderDetailCustomerSchema = z.object({
  id: z.string().uuid(),
  publicCode: z.string(),
  channel: OrderChannelSchema,
  contactName: z.string().nullable(),
  note: z.string().nullable(),
  admissionStatus: AdmissionStatusSchema,
  rejectReason: z.string().nullable(),
  requestedPickupAt: z.string().datetime().nullable(),
  confirmedPickupAt: z.string().datetime().nullable(),
  version: z.number().int().min(1),
  createdAt: z.string().datetime(),
  paymentSummary: OrderPaymentSummarySchema,
  units: z.array(OrderUnitCustomerSchema),
});
export type OrderDetailCustomer = z.infer<typeof OrderDetailCustomerSchema>;

export const PaymentIntentResponseSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  method: PaymentMethodSchema,
  state: PaymentIntentStateSchema,
  amountVnd: z.string(),
  cashTenderedVnd: z.string().nullable(),
  changeVnd: z.string().nullable(),
  txnRef: z.string(),
  settledAt: z.string().datetime().nullable(),
  redirectUrl: z.string().nullable().optional(),
});
export type PaymentIntentResponse = z.infer<typeof PaymentIntentResponseSchema>;

export const MockPaymentNotifyRequestSchema = z.object({
  intentId: z.string().uuid(),
  txnRef: z.string().min(1),
  outcome: z.enum(["SUCCEEDED", "FAILED"]),
  providerRequestKey: z.string().min(1).max(128),
});
export type MockPaymentNotifyRequest = z.infer<
  typeof MockPaymentNotifyRequestSchema
>;

export const OrderUnitStaffSchema = OrderUnitCustomerSchema.extend({
  currentAttemptId: z.string().uuid().nullable(),
  currentAttemptState: z
    .enum(["QUEUED", "IN_PROGRESS", "READY", "DELIVERED", "DISCARDED"])
    .nullable(),
  currentAttemptVersion: z.number().int().nullable(),
});
export type OrderUnitStaff = z.infer<typeof OrderUnitStaffSchema>;

export const OrderDetailStaffSchema = OrderDetailCustomerSchema.extend({
  assignedShiftId: z.string().uuid().nullable(),
  units: z.array(OrderUnitStaffSchema),
  payments: z.array(PaymentIntentResponseSchema),
});
export type OrderDetailStaff = z.infer<typeof OrderDetailStaffSchema>;

export const StaffOrderListItemSchema = z.object({
  id: z.string().uuid(),
  publicCode: z.string(),
  channel: OrderChannelSchema,
  contactName: z.string().nullable(),
  admissionStatus: AdmissionStatusSchema,
  unitCount: z.number().int().nonnegative(),
  totalNetVnd: z.string(),
  paidVnd: z.string(),
  paymentStatus: z.enum(["UNPAID", "PARTIAL", "PAID"]),
  version: z.number().int().min(1),
  createdAt: z.string().datetime(),
});
export type StaffOrderListItem = z.infer<typeof StaffOrderListItemSchema>;

export const AcceptOrderRequestSchema = z.object({
  batchId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1),
  confirmedPickupAt: z.string().datetime().optional(),
});
export type AcceptOrderRequest = z.infer<typeof AcceptOrderRequestSchema>;

export const RejectOrderRequestSchema = z.object({
  reason: z.string().trim().min(2).max(200),
  expectedVersion: z.number().int().min(1),
});
export type RejectOrderRequest = z.infer<typeof RejectOrderRequestSchema>;

export const CreatePaymentIntentRequestSchema = z.object({
  orderId: z.string().uuid(),
  unitIds: z.array(z.string().uuid()).min(1).optional(),
  method: PaymentMethodSchema,
  expectedVersion: z.number().int().min(1),
  cashTenderedVnd: z.string().regex(/^\d+$/).optional(),
});
export type CreatePaymentIntentRequest = z.infer<
  typeof CreatePaymentIntentRequestSchema
>;

export const SplitOrderRequestSchema = z.object({
  unitIds: z.array(z.string().uuid()).min(1).max(50),
});
export type SplitOrderRequest = z.infer<typeof SplitOrderRequestSchema>;

export const SplitOrderResponseSchema = z.object({
  sourceOrder: OrderDetailStaffSchema,
  newOrder: OrderDetailStaffSchema,
});
export type SplitOrderResponse = z.infer<typeof SplitOrderResponseSchema>;

export const PaymentIntentLedgerItemSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  orderPublicCode: z.string(),
  method: PaymentMethodSchema,
  state: PaymentIntentStateSchema,
  amountVnd: z.string(),
  capturedVnd: z.string(),
  cashTenderedVnd: z.string().nullable(),
  changeVnd: z.string().nullable(),
  txnRef: z.string(),
  shiftId: z.string().uuid().nullable(),
  expiresAt: z.string().datetime().nullable(),
  settledAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  version: z.number().int(),
});
export type PaymentIntentLedgerItem = z.infer<
  typeof PaymentIntentLedgerItemSchema
>;

export const VerifyPaymentIntentResponseSchema = z.object({
  intent: PaymentIntentLedgerItemSchema,
  verified: z.boolean(),
  providerStatus: z.string(),
  message: z.string(),
});
export type VerifyPaymentIntentResponse = z.infer<
  typeof VerifyPaymentIntentResponseSchema
>;
