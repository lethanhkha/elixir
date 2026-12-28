import crypto from "node:crypto";
import {
  AcceptOrderRequestSchema,
  CreateOrderRequestSchema,
  CreatePaymentIntentRequestSchema,
  MockPaymentNotifyRequestSchema,
  type OrderDetailCustomer,
  type OrderDetailStaff,
  type OrderItemInput,
  type OrderPaymentSummary,
  type PaymentIntentLedgerItem,
  type PaymentIntentResponse,
  type QuoteLineBreakdown,
  QuoteRequestSchema,
  type QuoteResponse,
  RejectOrderRequestSchema,
  SplitOrderRequestSchema,
  type SplitOrderResponse,
  type StaffOrderListItem,
  type VerifyPaymentIntentResponse,
} from "@elixir/contracts";
import {
  allocateDiscountAcrossUnits,
  calculateUnitPriceVnd,
  computePromoDiscountVnd,
  parseStrictDecimal,
  signQuoteHash,
  splitOrderItemsToUnitSpecs,
  verifyQuoteHash,
} from "@elixir/domain";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  benefitClaims,
  cashEntries,
  diningTables,
  optionValues,
  orderAccess,
  orderBatches,
  orderUnits,
  orders,
  paymentAllocations,
  paymentIntents,
  preparationAttempts,
  products,
  productVariants,
  promotions,
  providerMessages,
  recipeComponents,
  recipeOptionEffects,
  recipeVersions,
  shopConfig,
  unitEvents,
  unitRecipeComponents,
} from "../../../db/schema/index.js";
import { recordAudit } from "../../platform/audit.js";
import type { ElixirDb } from "../../platform/db.js";
import { AppError } from "../../platform/errors.js";
import { type DbOrTx, withIdempotency } from "../../platform/idempotency.js";
import {
  type AttemptReservationInput,
  reserveFefoForUnits,
} from "../inventory/service.js";
import { getActiveOpenShiftRow } from "../shifts/service.js";

const QUOTE_TTL_MS = 5 * 60 * 1000;

function getQuoteSecret(): string {
  return process.env.QUOTE_HMAC_SECRET ?? "elixir-dev-quote-secret-2026";
}

function generatePublicCode(): string {
  const bytes = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ELX-${bytes}`;
}

interface ResolvedQuoteResult {
  response: QuoteResponse;
  resolvedItems: Array<{
    variantId: string;
    productId: string;
    productName: string;
    variantName: string;
    optionValueIds: string[];
    optionLabels: string[];
    note: string | null;
    quantity: number;
    unitGrossVnd: bigint;
  }>;
  tableId: string | null;
  promo: typeof promotions.$inferSelect | null;
  discountTotalVnd: bigint;
}

async function computeQuoteFromDb(
  db: DbOrTx,
  input: {
    channel: "DINE_IN" | "COUNTER" | "PICKUP";
    tableCode?: string;
    pickupAt?: string;
    promoCode?: string;
    items: OrderItemInput[];
  },
  options: { lockPromo?: boolean } = {},
): Promise<ResolvedQuoteResult> {
  let tableId: string | null = null;
  if (input.channel === "DINE_IN" && input.tableCode) {
    const [table] = await db
      .select()
      .from(diningTables)
      .where(
        and(
          eq(diningTables.code, input.tableCode),
          eq(diningTables.active, true),
        ),
      )
      .limit(1);
    if (!table) {
      throw new AppError(422, "INVALID_INPUT", "Mã bàn không hợp lệ.");
    }
    tableId = table.id;
  }

  const [cfg] = await db.select().from(shopConfig).limit(1);
  const catalogVersion = cfg?.version ?? 1;

  const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
  const variantRows = await db
    .select({
      variantId: productVariants.id,
      productId: products.id,
      productName: products.name,
      variantLabel: productVariants.label,
      sizeCode: productVariants.sizeCode,
      basePriceVnd: productVariants.basePriceVnd,
      productActive: products.active,
      variantActive: productVariants.active,
      temporarilyUnavailable: products.temporarilyUnavailable,
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(inArray(productVariants.id, variantIds));

  const variantMap = new Map(variantRows.map((v) => [v.variantId, v]));

  const allOptIds = Array.from(
    new Set(input.items.flatMap((i) => i.optionValueIds ?? [])),
  );
  const optRows =
    allOptIds.length > 0
      ? await db
          .select()
          .from(optionValues)
          .where(inArray(optionValues.id, allOptIds))
      : [];
  const optMap = new Map(optRows.map((o) => [o.id, o]));

  let grossTotal = 0n;
  const breakdowns: QuoteLineBreakdown[] = [];
  const resolvedItems: ResolvedQuoteResult["resolvedItems"] = [];

  for (const item of input.items) {
    const v = variantMap.get(item.variantId);
    if (!v || !v.productActive || !v.variantActive) {
      throw new AppError(
        422,
        "INVALID_CONFIGURATION",
        "Sản phẩm hoặc size đã chọn không còn phục vụ.",
      );
    }
    if (v.temporarilyUnavailable) {
      throw new AppError(
        409,
        "INVALID_CONFIGURATION",
        `${v.productName} hiện tạm hết hàng.`,
      );
    }

    const optIds = item.optionValueIds ?? [];
    const extras: bigint[] = [];
    const optLabels: string[] = [];
    for (const optId of optIds) {
      const opt = optMap.get(optId);
      if (!opt || !opt.active) {
        throw new AppError(
          422,
          "INVALID_CONFIGURATION",
          "Tùy chọn món không hợp lệ.",
        );
      }
      extras.push(opt.extraPriceVnd);
      optLabels.push(opt.name);
    }

    const unitGross = calculateUnitPriceVnd(v.basePriceVnd, extras);
    const lineGross = unitGross * BigInt(item.quantity);
    grossTotal += lineGross;

    const note = item.note?.trim() ? item.note.trim() : null;
    breakdowns.push({
      variantId: v.variantId,
      productId: v.productId,
      productName: v.productName,
      variantName: `${v.sizeCode} · ${v.variantLabel}`,
      optionValueIds: optIds,
      optionLabels: optLabels,
      note,
      quantity: item.quantity,
      unitGrossVnd: unitGross.toString(),
      lineGrossVnd: lineGross.toString(),
    });

    resolvedItems.push({
      variantId: v.variantId,
      productId: v.productId,
      productName: v.productName,
      variantName: `${v.sizeCode} · ${v.variantLabel}`,
      optionValueIds: optIds,
      optionLabels: optLabels,
      note,
      quantity: item.quantity,
      unitGrossVnd: unitGross,
    });
  }

  let promo: typeof promotions.$inferSelect | null = null;
  let discountTotal = 0n;
  if (input.promoCode?.trim()) {
    const code = input.promoCode.trim().toUpperCase();
    const q = db
      .select()
      .from(promotions)
      .where(eq(promotions.code, code))
      .limit(1);
    const [found] = options.lockPromo ? await q.for("update") : await q;
    const now = new Date();
    if (
      !found ||
      !found.active ||
      found.startsAt > now ||
      (found.endsAt !== null && found.endsAt <= now)
    ) {
      throw new AppError(
        409,
        "PROMO_NOT_ELIGIBLE",
        "Mã khuyến mãi không tồn tại hoặc đã hết hạn.",
      );
    }
    if (found.usageLimit !== null && found.usedCount >= found.usageLimit) {
      throw new AppError(
        409,
        "PROMO_EXHAUSTED",
        "Mã khuyến mãi đã hết lượt sử dụng.",
      );
    }
    try {
      discountTotal = computePromoDiscountVnd(grossTotal, {
        type: found.type,
        value: found.value,
        minOrderVnd: found.minOrderVnd,
      });
    } catch {
      throw new AppError(
        409,
        "PROMO_NOT_ELIGIBLE",
        `Đơn hàng chưa đạt giá trị tối thiểu (${found.minOrderVnd.toString()}đ).`,
      );
    }
    promo = found;
  }

  const netTotal = grossTotal - discountTotal;

  const hashPayload = {
    channel: input.channel,
    tableCode: input.tableCode ?? null,
    pickupAt: input.pickupAt ?? null,
    catalogVersion,
    netTotalVnd: netTotal.toString(),
    items: breakdowns.map((b) => ({
      variantId: b.variantId,
      quantity: b.quantity,
      optionValueIds: b.optionValueIds,
      unitGrossVnd: b.unitGrossVnd,
      note: b.note,
    })),
  };

  const quoteHash = signQuoteHash(hashPayload, getQuoteSecret());
  const expiresAt = new Date(Date.now() + QUOTE_TTL_MS).toISOString();

  return {
    response: {
      quoteHash,
      expiresAt,
      catalogVersion,
      promoCode: promo?.code ?? null,
      grossTotalVnd: grossTotal.toString(),
      discountTotalVnd: discountTotal.toString(),
      netTotalVnd: netTotal.toString(),
      items: breakdowns,
    },
    resolvedItems,
    tableId,
    promo,
    discountTotalVnd: discountTotal,
  };
}

export async function createQuote(
  db: ElixirDb,
  rawInput: unknown,
): Promise<QuoteResponse> {
  const parsed = QuoteRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu báo giá không hợp lệ.");
  }
  const { response } = await computeQuoteFromDb(db, parsed.data);
  return response;
}

export async function createOrder(
  db: ElixirDb,
  actor: { customerId?: string; userId?: string },
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: OrderDetailCustomer }> {
  const parsed = CreateOrderRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Thông tin đặt đơn không hợp lệ.");
  }
  const input = parsed.data;
  const actorScope = actor.userId
    ? `STAFF:${actor.userId}`
    : `CUSTOMER:${actor.customerId ?? "anon"}`;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope,
        operation: "POST:/api/v1/orders",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        const {
          response: currentQuote,
          resolvedItems,
          tableId,
          promo,
          discountTotalVnd,
        } = await computeQuoteFromDb(tx, input, { lockPromo: true });

        const hashCheck = verifyQuoteHash(
          {
            channel: input.channel,
            tableCode: input.tableCode ?? null,
            pickupAt: input.pickupAt ?? null,
            catalogVersion: currentQuote.catalogVersion,
            netTotalVnd: currentQuote.netTotalVnd,
            items: currentQuote.items.map((b) => ({
              variantId: b.variantId,
              quantity: b.quantity,
              optionValueIds: b.optionValueIds,
              unitGrossVnd: b.unitGrossVnd,
              note: b.note,
            })),
          },
          input.quoteHash,
          input.quoteExpiresAt,
          Date.now(),
          getQuoteSecret(),
        );

        if (!hashCheck.ok) {
          throw new AppError(
            409,
            "QUOTE_CHANGED",
            hashCheck.reason === "EXPIRED"
              ? "Báo giá đã hết hạn, vui lòng tính lại giá trước khi đặt."
              : "Giá hoặc tùy chọn món đã thay đổi, vui lòng xác nhận lại.",
          );
        }

        const unitSpecs = splitOrderItemsToUnitSpecs(resolvedItems);
        const discounts = allocateDiscountAcrossUnits(
          unitSpecs.map((u) => u.grossVnd),
          discountTotalVnd,
        );
        for (let i = 0; i < unitSpecs.length; i++) {
          const disc = discounts[i] ?? 0n;
          unitSpecs[i]!.discountVnd = disc;
          unitSpecs[i]!.netVnd = unitSpecs[i]!.grossVnd - disc;
        }
        const publicCode = generatePublicCode();

        const [order] = await tx
          .insert(orders)
          .values({
            publicCode,
            customerId: actor.customerId ?? null,
            channel: input.channel,
            tableId,
            contactName: input.contactName?.trim() || null,
            note: input.note?.trim() || null,
            admissionStatus: "PENDING_ACCEPTANCE",
            requestedPickupAt: input.pickupAt ? new Date(input.pickupAt) : null,
          })
          .returning();

        if (!order) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo đơn hàng.");
        }

        const [batch] = await tx
          .insert(orderBatches)
          .values({
            orderId: order.id,
            number: 1,
            quoteSnapshot: currentQuote,
            quoteHash: input.quoteHash,
            status: "PENDING",
          })
          .returning();

        if (!batch) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo lô đơn hàng.");
        }

        const itemInfoByVariant = new Map(
          resolvedItems.map((r) => [r.variantId, r]),
        );

        const insertedUnits = [];
        for (const spec of unitSpecs) {
          const info = itemInfoByVariant.get(spec.variantId)!;
          const [unit] = await tx
            .insert(orderUnits)
            .values({
              orderId: order.id,
              batchId: batch.id,
              ordinal: spec.ordinal,
              productId: spec.productId,
              variantId: spec.variantId,
              configurationSnapshot: {
                productName: info.productName,
                variantName: info.variantName,
                optionValueIds: spec.optionValueIds,
                options: spec.optionLabels,
                note: spec.note,
              },
              grossVnd: spec.grossVnd,
              discountVnd: spec.discountVnd,
              netVnd: spec.netVnd,
              status: "PENDING",
            })
            .returning();

          if (!unit) {
            throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo ly đơn hàng.");
          }

          await tx.insert(unitEvents).values({
            orderUnitId: unit.id,
            eventType: "CREATED",
            oldState: null,
            newState: "PENDING",
            actorUserId: actor.userId ?? null,
            actorCustomerId: actor.customerId ?? null,
          });
          insertedUnits.push(unit);
        }

        if (promo && discountTotalVnd > 0n) {
          await tx.insert(benefitClaims).values({
            orderId: order.id,
            promoId: promo.id,
            discountVnd: discountTotalVnd,
            state: "USED",
          });
          await tx
            .update(promotions)
            .set({ usedCount: promo.usedCount + 1 })
            .where(eq(promotions.id, promo.id));
        }

        if (actor.customerId) {
          await tx.insert(orderAccess).values({
            orderId: order.id,
            customerId: actor.customerId,
          });
        }

        await recordAudit(tx, {
          actorUserId: actor.userId ?? null,
          actorCustomerId: actor.customerId ?? null,
          action: "ORDER_CREATED",
          objectType: "order",
          objectId: order.id,
          requestId,
          safeChanges: {
            publicCode: order.publicCode,
            unitCount: insertedUnits.length,
            netTotalVnd: currentQuote.netTotalVnd,
          },
        });

        const detail = await loadCustomerOrderDetail(tx, order.id);
        return { status: 201, body: detail };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

function computePaymentSummary(
  units: Array<typeof orderUnits.$inferSelect>,
  intents: Array<typeof paymentIntents.$inferSelect>,
): OrderPaymentSummary {
  const totalNet = units.reduce((sum, u) => sum + u.netVnd, 0n);
  const paid = intents
    .filter((p) => p.state === "CAPTURED")
    .reduce((sum, p) => sum + p.capturedVnd, 0n);
  const remaining = totalNet > paid ? totalNet - paid : 0n;
  const paymentStatus =
    paid === 0n ? "UNPAID" : remaining === 0n ? "PAID" : "PARTIAL";

  return {
    totalNetVnd: totalNet.toString(),
    paidVnd: paid.toString(),
    remainingVnd: remaining.toString(),
    paymentStatus,
  };
}

async function loadCustomerOrderDetail(
  db: DbOrTx,
  orderId: string,
): Promise<OrderDetailCustomer> {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
  }

  const units = await db
    .select()
    .from(orderUnits)
    .where(eq(orderUnits.orderId, orderId))
    .orderBy(asc(orderUnits.ordinal));

  const intents = await db
    .select()
    .from(paymentIntents)
    .where(eq(paymentIntents.orderId, orderId))
    .orderBy(asc(paymentIntents.createdAt));

  return {
    id: order.id,
    publicCode: order.publicCode,
    channel: order.channel,
    contactName: order.contactName,
    note: order.note,
    admissionStatus: order.admissionStatus,
    rejectReason: order.rejectReason,
    requestedPickupAt: order.requestedPickupAt
      ? order.requestedPickupAt.toISOString()
      : null,
    confirmedPickupAt: order.confirmedPickupAt
      ? order.confirmedPickupAt.toISOString()
      : null,
    version: order.version,
    createdAt: order.createdAt.toISOString(),
    paymentSummary: computePaymentSummary(units, intents),
    units: units.map((u) => {
      const cfg = u.configurationSnapshot as {
        productName: string;
        variantName: string;
        options?: string[];
        note?: string | null;
      };
      return {
        id: u.id,
        ordinal: u.ordinal,
        productName: cfg.productName,
        variantName: cfg.variantName,
        options: cfg.options ?? [],
        note: cfg.note ?? null,
        grossVnd: u.grossVnd.toString(),
        discountVnd: u.discountVnd.toString(),
        netVnd: u.netVnd.toString(),
        status: u.status,
        deliveredAt: u.deliveredAt ? u.deliveredAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
        version: u.version,
      };
    }),
  };
}

export async function getCustomerOrderDetail(
  db: ElixirDb,
  orderId: string,
  customerId: string,
): Promise<OrderDetailCustomer> {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
  }

  let hasAccess = order.customerId === customerId;
  if (!hasAccess) {
    const [grant] = await db
      .select()
      .from(orderAccess)
      .where(
        and(
          eq(orderAccess.orderId, orderId),
          eq(orderAccess.customerId, customerId),
        ),
      )
      .limit(1);
    hasAccess = Boolean(grant);
  }

  if (!hasAccess) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
  }

  return loadCustomerOrderDetail(db, orderId);
}

export async function listCustomerOrders(
  db: ElixirDb,
  customerId: string,
): Promise<OrderDetailCustomer[]> {
  const accessRows = await db
    .select({ orderId: orderAccess.orderId })
    .from(orderAccess)
    .where(eq(orderAccess.customerId, customerId));
  const ids = accessRows.map((r) => r.orderId);
  if (ids.length === 0) return [];

  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(inArray(orders.id, ids))
    .orderBy(desc(orders.createdAt))
    .limit(20);

  const result: OrderDetailCustomer[] = [];
  for (const r of rows) {
    result.push(await loadCustomerOrderDetail(db, r.id));
  }
  return result;
}

export async function listStaffOrders(
  db: ElixirDb,
): Promise<StaffOrderListItem[]> {
  const orderRows = await db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(50);

  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.id);

  const allUnits = await db
    .select()
    .from(orderUnits)
    .where(inArray(orderUnits.orderId, orderIds));

  const allIntents = await db
    .select()
    .from(paymentIntents)
    .where(inArray(paymentIntents.orderId, orderIds));

  return orderRows.map((o) => {
    const units = allUnits.filter((u) => u.orderId === o.id);
    const intents = allIntents.filter((p) => p.orderId === o.id);
    const summary = computePaymentSummary(units, intents);
    return {
      id: o.id,
      publicCode: o.publicCode,
      channel: o.channel,
      contactName: o.contactName,
      admissionStatus: o.admissionStatus,
      unitCount: units.length,
      totalNetVnd: summary.totalNetVnd,
      paidVnd: summary.paidVnd,
      paymentStatus: summary.paymentStatus,
      version: o.version,
      createdAt: o.createdAt.toISOString(),
    };
  });
}

export async function getStaffOrderDetail(
  db: DbOrTx,
  orderId: string,
): Promise<OrderDetailStaff> {
  const base = await loadCustomerOrderDetail(db, orderId);
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  const unitIds = base.units.map((u) => u.id);
  const attempts =
    unitIds.length > 0
      ? await db
          .select()
          .from(preparationAttempts)
          .where(inArray(preparationAttempts.orderUnitId, unitIds))
          .orderBy(desc(preparationAttempts.attemptNo))
      : [];

  const intents = await db
    .select()
    .from(paymentIntents)
    .where(eq(paymentIntents.orderId, orderId))
    .orderBy(asc(paymentIntents.createdAt));

  return {
    ...base,
    assignedShiftId: order?.assignedShiftId ?? null,
    units: base.units.map((u) => {
      const attempt = attempts.find((a) => a.orderUnitId === u.id) ?? null;
      return {
        ...u,
        currentAttemptId: attempt ? attempt.id : null,
        currentAttemptState: attempt ? attempt.state : null,
        currentAttemptVersion: attempt ? attempt.version : null,
      };
    }),
    payments: intents.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      method: p.method,
      state: p.state,
      amountVnd: p.amountVnd.toString(),
      cashTenderedVnd:
        p.cashTenderedVnd !== null ? p.cashTenderedVnd.toString() : null,
      changeVnd: p.changeVnd !== null ? p.changeVnd.toString() : null,
      txnRef: p.txnRef,
      settledAt: p.settledAt ? p.settledAt.toISOString() : null,
    })),
  };
}

export async function acceptOrder(
  db: ElixirDb,
  orderId: string,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: OrderDetailStaff }> {
  const parsed = AcceptOrderRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu tiếp nhận đơn không hợp lệ.");
  }
  const input = parsed.data;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: `POST:/api/v1/orders/${orderId}/accept`,
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        await tx.execute(
          sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`,
        );
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, orderId))
          .limit(1);

        if (!order) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
        }
        if (order.version !== input.expectedVersion) {
          throw new AppError(
            409,
            "VERSION_CONFLICT",
            "Đơn hàng đã được cập nhật bởi thao tác khác.",
          );
        }
        if (order.admissionStatus !== "PENDING_ACCEPTANCE") {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Đơn hàng không ở trạng thái chờ tiếp nhận.",
          );
        }

        const [batch] = await tx
          .select()
          .from(orderBatches)
          .where(eq(orderBatches.orderId, orderId))
          .orderBy(asc(orderBatches.number))
          .limit(1);

        if (!batch) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy lô món của đơn.");
        }

        const units = await tx
          .select()
          .from(orderUnits)
          .where(eq(orderUnits.batchId, batch.id))
          .orderBy(asc(orderUnits.ordinal));

        const now = new Date();
        const activeShift = await getActiveOpenShiftRow(tx);
        const reservationInputs: AttemptReservationInput[] = [];

        for (const unit of units) {
          const [recipe] = await tx
            .select()
            .from(recipeVersions)
            .where(
              and(
                eq(recipeVersions.variantId, unit.variantId),
                eq(recipeVersions.state, "PUBLISHED"),
              ),
            )
            .orderBy(desc(recipeVersions.revision))
            .limit(1);

          const unitComponents: Array<{
            inventoryItemId: string;
            qtyBase: string;
          }> = [];

          if (recipe) {
            const baseComps = await tx
              .select()
              .from(recipeComponents)
              .where(eq(recipeComponents.recipeVersionId, recipe.id));

            const cfg = unit.configurationSnapshot as {
              optionValueIds?: string[];
            };
            const optIds = cfg.optionValueIds ?? [];
            const effects =
              optIds.length > 0
                ? await tx
                    .select()
                    .from(recipeOptionEffects)
                    .where(
                      and(
                        eq(recipeOptionEffects.recipeVersionId, recipe.id),
                        inArray(recipeOptionEffects.optionValueId, optIds),
                      ),
                    )
                : [];

            const qtyByItem = new Map<string, string>();
            for (const c of baseComps) {
              qtyByItem.set(c.inventoryItemId, c.qtyBase);
            }
            for (const ef of effects) {
              const prev = qtyByItem.get(ef.inventoryItemId) ?? "0";
              const next = parseStrictDecimal(prev)
                .plus(parseStrictDecimal(ef.qtyDelta))
                .toFixed(6);
              qtyByItem.set(ef.inventoryItemId, next);
            }

            for (const [itemId, qtyStr] of qtyByItem.entries()) {
              if (parseStrictDecimal(qtyStr).gt(0)) {
                await tx.insert(unitRecipeComponents).values({
                  orderUnitId: unit.id,
                  inventoryItemId: itemId,
                  qtyBase: qtyStr,
                });
                unitComponents.push({
                  inventoryItemId: itemId,
                  qtyBase: qtyStr,
                });
              }
            }
          }

          await tx
            .update(orderUnits)
            .set({
              recipeVersionId: recipe?.id ?? null,
              status: "QUEUED",
              version: unit.version + 1,
            })
            .where(eq(orderUnits.id, unit.id));

          const [attempt] = await tx
            .insert(preparationAttempts)
            .values({
              orderUnitId: unit.id,
              attemptNo: 1,
              kind: "ORIGINAL",
              state: "QUEUED",
              acceptedAt: now,
            })
            .returning();

          if (!attempt) {
            throw new AppError(
              500,
              "INTERNAL_ERROR",
              "Không thể tạo lượt pha chế.",
            );
          }

          if (unitComponents.length > 0) {
            reservationInputs.push({
              attemptId: attempt.id,
              components: unitComponents,
            });
          }

          await tx.insert(unitEvents).values({
            orderUnitId: unit.id,
            eventType: "ACCEPTED",
            oldState: unit.status,
            newState: "QUEUED",
            actorUserId,
          });
        }

        // Reserve stock atomically via FEFO (rolls back entire acceptance on INSUFFICIENT_STOCK)
        await reserveFefoForUnits(tx, reservationInputs);

        await tx
          .update(orderBatches)
          .set({
            status: "ACCEPTED",
            acceptedAt: now,
            acceptedBy: actorUserId,
          })
          .where(eq(orderBatches.id, batch.id));

        await tx
          .update(orders)
          .set({
            admissionStatus: "ACCEPTED",
            assignedShiftId: order.assignedShiftId ?? activeShift?.id ?? null,
            confirmedPickupAt: input.confirmedPickupAt
              ? new Date(input.confirmedPickupAt)
              : order.requestedPickupAt,
            version: order.version + 1,
            updatedAt: now,
          })
          .where(eq(orders.id, orderId));

        await recordAudit(tx, {
          actorUserId,
          action: "ORDER_ACCEPTED",
          objectType: "order",
          objectId: orderId,
          requestId,
          safeChanges: { unitCount: units.length },
        });

        const detail = await getStaffOrderDetail(tx, orderId);
        return { status: 200, body: detail };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export async function rejectOrder(
  db: ElixirDb,
  orderId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<OrderDetailStaff> {
  const parsed = RejectOrderRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Vui lòng nhập lý do từ chối.");
  }
  const input = parsed.data;

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`,
    );
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
    }
    if (order.version !== input.expectedVersion) {
      throw new AppError(409, "VERSION_CONFLICT", "Đơn hàng đã thay đổi.");
    }
    if (order.admissionStatus !== "PENDING_ACCEPTANCE") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Chỉ có thể từ chối đơn đang chờ tiếp nhận.",
      );
    }

    const units = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.orderId, orderId));

    for (const u of units) {
      await tx
        .update(orderUnits)
        .set({ status: "CANCELLED", version: u.version + 1 })
        .where(eq(orderUnits.id, u.id));
      await tx.insert(unitEvents).values({
        orderUnitId: u.id,
        eventType: "REJECTED",
        oldState: u.status,
        newState: "CANCELLED",
        actorUserId,
        reason: input.reason,
      });
    }

    await tx
      .update(orderBatches)
      .set({ status: "REJECTED" })
      .where(eq(orderBatches.orderId, orderId));

    await tx
      .update(orders)
      .set({
        admissionStatus: "REJECTED",
        rejectReason: input.reason,
        version: order.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId));

    await recordAudit(tx, {
      actorUserId,
      action: "ORDER_REJECTED",
      objectType: "order",
      objectId: orderId,
      reason: input.reason,
      requestId,
    });

    return getStaffOrderDetail(tx, orderId);
  });
}

export async function createCashPaymentIntent(
  db: ElixirDb,
  actorUserId: string,
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: PaymentIntentResponse }> {
  const parsed = CreatePaymentIntentRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu thanh toán không hợp lệ.");
  }
  const input = parsed.data;

  if (input.method !== "CASH") {
    throw new AppError(
      501,
      "NOT_IMPLEMENTED",
      "Thanh toán trực tuyến sẽ kích hoạt ở Giai đoạn 3.",
    );
  }

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope: `STAFF:${actorUserId}`,
        operation: "POST:/api/v1/payment-intents",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        const shift = await getActiveOpenShiftRow(tx);
        if (!shift || shift.state !== "OPEN") {
          throw new AppError(
            409,
            "SHIFT_NOT_OPEN",
            "Vui lòng mở ca làm việc trước khi thu tiền mặt.",
          );
        }

        await tx.execute(
          sql`SELECT id FROM orders WHERE id = ${input.orderId} FOR UPDATE`,
        );
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, input.orderId))
          .limit(1);

        if (!order) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
        }
        if (order.version !== input.expectedVersion) {
          throw new AppError(
            409,
            "VERSION_CONFLICT",
            "Đơn hàng đã thay đổi, vui lòng tải lại trước khi thu tiền.",
          );
        }

        const allUnits = await tx
          .select()
          .from(orderUnits)
          .where(eq(orderUnits.orderId, order.id))
          .orderBy(asc(orderUnits.ordinal));

        const targetUnits = input.unitIds
          ? allUnits.filter((u) => input.unitIds!.includes(u.id))
          : allUnits.filter((u) => u.status !== "CANCELLED");

        if (targetUnits.length === 0) {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Không có ly hợp lệ để thanh toán.",
          );
        }

        const targetIds = targetUnits.map((u) => u.id);
        const activeAllocations = await tx
          .select()
          .from(paymentAllocations)
          .where(
            and(
              inArray(paymentAllocations.orderUnitId, targetIds),
              inArray(paymentAllocations.state, ["CLAIMED", "CAPTURED"]),
            ),
          );

        if (activeAllocations.length > 0) {
          throw new AppError(
            409,
            "PAYMENT_UNRESOLVED",
            "Một hoặc nhiều ly trong đơn đã được thanh toán.",
          );
        }

        const amountVnd = targetUnits.reduce((sum, u) => sum + u.netVnd, 0n);
        if (amountVnd <= 0n) {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Đơn không phát sinh số tiền cần thu.",
          );
        }

        const tendered = input.cashTenderedVnd
          ? BigInt(input.cashTenderedVnd)
          : amountVnd;
        if (tendered < amountVnd) {
          throw new AppError(
            422,
            "INVALID_INPUT",
            "Tiền khách đưa nhỏ hơn số tiền cần thu.",
          );
        }
        const changeVnd = tendered - amountVnd;
        const now = new Date();
        const txnRef = `CASH-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

        const [intent] = await tx
          .insert(paymentIntents)
          .values({
            orderId: order.id,
            method: "CASH",
            state: "CAPTURED",
            amountVnd,
            cashTenderedVnd: tendered,
            changeVnd,
            txnRef,
            shiftId: shift.id,
            settledAt: now,
            capturedVnd: amountVnd,
          })
          .returning();

        if (!intent) {
          throw new AppError(500, "INTERNAL_ERROR", "Không thể ghi giao dịch tiền mặt.");
        }

        for (const u of targetUnits) {
          await tx.insert(paymentAllocations).values({
            paymentIntentId: intent.id,
            orderUnitId: u.id,
            allocatedVnd: u.netVnd,
            state: "CAPTURED",
          });
        }

        await tx.insert(cashEntries).values({
          shiftId: shift.id,
          kind: "SALE",
          signedAmountVnd: amountVnd,
          paymentIntentId: intent.id,
          reason: `Thu tiền mặt đơn ${order.publicCode}`,
          actorUserId,
        });

        await tx
          .update(orders)
          .set({
            assignedShiftId: order.assignedShiftId ?? shift.id,
            version: order.version + 1,
            updatedAt: now,
          })
          .where(eq(orders.id, order.id));

        await recordAudit(tx, {
          actorUserId,
          action: "PAYMENT_CASH_CAPTURED",
          objectType: "payment_intent",
          objectId: intent.id,
          requestId,
          safeChanges: {
            orderId: order.id,
            amountVnd: amountVnd.toString(),
            changeVnd: changeVnd.toString(),
          },
        });

        return {
          status: 201,
          body: {
            id: intent.id,
            orderId: intent.orderId,
            method: intent.method,
            state: intent.state,
            amountVnd: intent.amountVnd.toString(),
            cashTenderedVnd:
              intent.cashTenderedVnd !== null
                ? intent.cashTenderedVnd.toString()
                : null,
            changeVnd:
              intent.changeVnd !== null ? intent.changeVnd.toString() : null,
            txnRef: intent.txnRef,
            settledAt: intent.settledAt ? intent.settledAt.toISOString() : null,
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export async function createMockPaymentIntent(
  db: ElixirDb,
  actor: { customerId?: string; userId?: string; isStaffPrivileged: boolean },
  rawInput: unknown,
  idempotencyKey: string,
  requestId: string,
): Promise<{ status: number; body: PaymentIntentResponse }> {
  const parsed = CreatePaymentIntentRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(422, "INVALID_INPUT", "Dữ liệu thanh toán không hợp lệ.");
  }
  const input = parsed.data;
  const actorScope = actor.userId
    ? `STAFF:${actor.userId}`
    : `CUSTOMER:${actor.customerId ?? "anon"}`;

  const outcome = await db.transaction(async (tx) => {
    return await withIdempotency(
      tx,
      {
        actorScope,
        operation: "POST:/api/v1/payment-intents:MOCK",
        key: idempotencyKey,
        requestBody: input,
      },
      async () => {
        await tx.execute(
          sql`SELECT id FROM orders WHERE id = ${input.orderId} FOR UPDATE`,
        );
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, input.orderId))
          .limit(1);

        if (!order) {
          throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
        }

        if (!actor.isStaffPrivileged) {
          let hasAccess =
            Boolean(actor.customerId) && order.customerId === actor.customerId;
          if (!hasAccess && actor.customerId) {
            const [grant] = await tx
              .select()
              .from(orderAccess)
              .where(
                and(
                  eq(orderAccess.orderId, order.id),
                  eq(orderAccess.customerId, actor.customerId),
                ),
              )
              .limit(1);
            hasAccess = Boolean(grant);
          }
          if (!hasAccess) {
            throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
          }
        }

        if (order.version !== input.expectedVersion) {
          throw new AppError(
            409,
            "VERSION_CONFLICT",
            "Đơn hàng đã thay đổi, vui lòng tải lại trước khi thanh toán.",
          );
        }

        const allUnits = await tx
          .select()
          .from(orderUnits)
          .where(eq(orderUnits.orderId, order.id))
          .orderBy(asc(orderUnits.ordinal));

        const targetUnits = input.unitIds
          ? allUnits.filter((u) => input.unitIds!.includes(u.id))
          : allUnits.filter((u) => u.status !== "CANCELLED");

        if (targetUnits.length === 0) {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Không có ly hợp lệ để thanh toán.",
          );
        }

        const targetIds = targetUnits.map((u) => u.id);
        const activeAllocations = await tx
          .select()
          .from(paymentAllocations)
          .where(
            and(
              inArray(paymentAllocations.orderUnitId, targetIds),
              inArray(paymentAllocations.state, ["CLAIMED", "CAPTURED"]),
            ),
          );

        if (activeAllocations.length > 0) {
          throw new AppError(
            409,
            "PAYMENT_UNRESOLVED",
            "Đơn hàng đang có giao dịch thanh toán chờ xác minh hoặc đã thu.",
          );
        }

        const amountVnd = targetUnits.reduce((sum, u) => sum + u.netVnd, 0n);
        if (amountVnd <= 0n) {
          throw new AppError(
            409,
            "INVALID_TRANSITION",
            "Đơn không phát sinh số tiền cần thu.",
          );
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + 15 * 60_000);
        const txnRef = `MOCK-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

        const [intent] = await tx
          .insert(paymentIntents)
          .values({
            orderId: order.id,
            method: "MOCK",
            state: "PENDING",
            amountVnd,
            txnRef,
            expiresAt,
            capturedVnd: 0n,
          })
          .returning();

        if (!intent) {
          throw new AppError(
            500,
            "INTERNAL_ERROR",
            "Không thể khởi tạo giao dịch MOCK.",
          );
        }

        for (const u of targetUnits) {
          await tx.insert(paymentAllocations).values({
            paymentIntentId: intent.id,
            orderUnitId: u.id,
            allocatedVnd: u.netVnd,
            state: "CLAIMED",
          });
        }

        await recordAudit(tx, {
          actorUserId: actor.userId ?? null,
          actorCustomerId: actor.customerId ?? null,
          action: "PAYMENT_MOCK_INITIATED",
          objectType: "payment_intent",
          objectId: intent.id,
          requestId,
          safeChanges: {
            orderId: order.id,
            amountVnd: amountVnd.toString(),
          },
        });

        const redirectUrl = `/mock-gateway/pay?intentId=${encodeURIComponent(intent.id)}&txnRef=${encodeURIComponent(intent.txnRef)}&orderId=${encodeURIComponent(order.id)}`;

        return {
          status: 201,
          body: {
            id: intent.id,
            orderId: intent.orderId,
            method: intent.method,
            state: intent.state,
            amountVnd: intent.amountVnd.toString(),
            cashTenderedVnd: null,
            changeVnd: null,
            txnRef: intent.txnRef,
            settledAt: null,
            redirectUrl,
          },
        };
      },
    );
  });

  return { status: outcome.status, body: outcome.body };
}

export async function handleMockPaymentNotify(
  db: ElixirDb,
  rawInput: unknown,
  requestId: string,
): Promise<{ duplicate: boolean; state: string; orderId: string }> {
  const parsed = MockPaymentNotifyRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Thông báo thanh toán MOCK không hợp lệ.",
    );
  }
  const input = parsed.data;

  return await db.transaction(async (tx) => {
    const [existingMsg] = await tx
      .select()
      .from(providerMessages)
      .where(
        and(
          eq(providerMessages.provider, "MOCK"),
          eq(providerMessages.providerRequestKey, input.providerRequestKey),
        ),
      )
      .limit(1);

    if (existingMsg) {
      const [intent] = await tx
        .select({ state: paymentIntents.state, orderId: paymentIntents.orderId })
        .from(paymentIntents)
        .where(eq(paymentIntents.id, input.intentId))
        .limit(1);
      return {
        duplicate: true,
        state: intent?.state ?? existingMsg.outcome,
        orderId: intent?.orderId ?? "",
      };
    }

    await tx.execute(
      sql`SELECT id FROM payment_intents WHERE id = ${input.intentId} FOR UPDATE`,
    );
    const [intent] = await tx
      .select()
      .from(paymentIntents)
      .where(eq(paymentIntents.id, input.intentId))
      .limit(1);

    if (!intent || intent.method !== "MOCK" || intent.txnRef !== input.txnRef) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy giao dịch MOCK.");
    }

    if (intent.state === "CAPTURED") {
      await tx.insert(providerMessages).values({
        provider: "MOCK",
        providerRequestKey: input.providerRequestKey,
        intentId: intent.id,
        verified: true,
        outcome: "DUPLICATE_CAPTURED",
        safePayload: { txnRef: input.txnRef, outcome: input.outcome },
      });
      return { duplicate: true, state: "CAPTURED", orderId: intent.orderId };
    }

    const now = new Date();
    if (input.outcome === "SUCCEEDED") {
      await tx
        .update(paymentIntents)
        .set({
          state: "CAPTURED",
          capturedVnd: intent.amountVnd,
          settledAt: now,
          version: intent.version + 1,
        })
        .where(eq(paymentIntents.id, intent.id));

      await tx
        .update(paymentAllocations)
        .set({ state: "CAPTURED" })
        .where(eq(paymentAllocations.paymentIntentId, intent.id));

      await tx.insert(providerMessages).values({
        provider: "MOCK",
        providerRequestKey: input.providerRequestKey,
        intentId: intent.id,
        verified: true,
        outcome: "CAPTURED",
        safePayload: {
          txnRef: input.txnRef,
          amountVnd: intent.amountVnd.toString(),
        },
      });

      await recordAudit(tx, {
        action: "PAYMENT_MOCK_CAPTURED",
        objectType: "payment_intent",
        objectId: intent.id,
        requestId,
        safeChanges: {
          orderId: intent.orderId,
          amountVnd: intent.amountVnd.toString(),
        },
      });

      return { duplicate: false, state: "CAPTURED", orderId: intent.orderId };
    }

    await tx
      .update(paymentIntents)
      .set({ state: "FAILED", version: intent.version + 1 })
      .where(eq(paymentIntents.id, intent.id));

    await tx
      .update(paymentAllocations)
      .set({ state: "RELEASED" })
      .where(eq(paymentAllocations.paymentIntentId, intent.id));

    await tx.insert(providerMessages).values({
      provider: "MOCK",
      providerRequestKey: input.providerRequestKey,
      intentId: intent.id,
      verified: true,
      outcome: "FAILED",
      safePayload: { txnRef: input.txnRef },
    });

    return { duplicate: false, state: "FAILED", orderId: intent.orderId };
  });
}

export async function getPaymentIntentDetail(
  db: ElixirDb,
  intentId: string,
  actor: { customerId?: string; isStaffPrivileged: boolean },
): Promise<PaymentIntentResponse> {
  const [intent] = await db
    .select()
    .from(paymentIntents)
    .where(eq(paymentIntents.id, intentId))
    .limit(1);

  if (!intent) {
    throw new AppError(404, "NOT_FOUND", "Không tìm thấy giao dịch.");
  }

  if (!actor.isStaffPrivileged) {
    const [order] = await db
      .select({ customerId: orders.customerId })
      .from(orders)
      .where(eq(orders.id, intent.orderId))
      .limit(1);
    let hasAccess =
      Boolean(actor.customerId) && order?.customerId === actor.customerId;
    if (!hasAccess && actor.customerId) {
      const [grant] = await db
        .select()
        .from(orderAccess)
        .where(
          and(
            eq(orderAccess.orderId, intent.orderId),
            eq(orderAccess.customerId, actor.customerId),
          ),
        )
        .limit(1);
      hasAccess = Boolean(grant);
    }
    if (!hasAccess) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy giao dịch.");
    }
  }

  return {
    id: intent.id,
    orderId: intent.orderId,
    method: intent.method,
    state: intent.state,
    amountVnd: intent.amountVnd.toString(),
    cashTenderedVnd:
      intent.cashTenderedVnd !== null
        ? intent.cashTenderedVnd.toString()
        : null,
    changeVnd: intent.changeVnd !== null ? intent.changeVnd.toString() : null,
    txnRef: intent.txnRef,
    settledAt: intent.settledAt ? intent.settledAt.toISOString() : null,
    redirectUrl: null,
  };
}

export async function splitOrder(
  db: ElixirDb,
  orderId: string,
  actorUserId: string,
  rawInput: unknown,
  requestId: string,
): Promise<SplitOrderResponse> {
  const parsed = SplitOrderRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      422,
      "INVALID_INPUT",
      "Vui lòng chọn ít nhất một ly hợp lệ để tách đơn.",
    );
  }
  const requestedIds = Array.from(new Set(parsed.data.unitIds));

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`,
    );
    const [source] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!source) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy đơn hàng.");
    }
    if (source.admissionStatus === "REJECTED") {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Không thể tách đơn đã bị từ chối.",
      );
    }

    const sourceUnits = await tx
      .select()
      .from(orderUnits)
      .where(eq(orderUnits.orderId, orderId))
      .orderBy(asc(orderUnits.ordinal))
      .for("update");

    const unitById = new Map(sourceUnits.map((u) => [u.id, u]));
    for (const id of requestedIds) {
      if (!unitById.has(id)) {
        throw new AppError(
          422,
          "INVALID_INPUT",
          "Một hoặc nhiều ly không thuộc đơn hàng này.",
        );
      }
    }

    const selectedUnits = requestedIds
      .map((id) => unitById.get(id)!)
      .sort((a, b) => a.ordinal - b.ordinal);

    for (const unit of selectedUnits) {
      if (unit.status === "CANCELLED") {
        throw new AppError(
          409,
          "INVALID_TRANSITION",
          "Không thể tách ly đã hủy.",
        );
      }
    }

    const activeAllocations = await tx
      .select({ id: paymentAllocations.id })
      .from(paymentAllocations)
      .where(
        and(
          inArray(
            paymentAllocations.orderUnitId,
            selectedUnits.map((u) => u.id),
          ),
          inArray(paymentAllocations.state, ["CLAIMED", "CAPTURED"]),
        ),
      );
    if (activeAllocations.length > 0) {
      throw new AppError(
        409,
        "PAYMENT_UNRESOLVED",
        "Ly đã chọn đang có giao dịch thanh toán, không thể tách đơn.",
      );
    }

    const selectedIdSet = new Set(requestedIds);
    const remainingUnits = sourceUnits.filter((u) => !selectedIdSet.has(u.id));
    const remainingActive = remainingUnits.filter(
      (u) => u.status !== "CANCELLED",
    );
    if (remainingUnits.length === 0 || remainingActive.length === 0) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        "Đơn gốc phải còn ít nhất một ly chưa hủy sau khi tách.",
      );
    }

    const now = new Date();
    const newPublicCode = generatePublicCode();
    const newAdmissionStatus =
      source.admissionStatus === "ACCEPTED"
        ? "ACCEPTED"
        : "PENDING_ACCEPTANCE";

    const [newOrder] = await tx
      .insert(orders)
      .values({
        publicCode: newPublicCode,
        customerId: source.customerId,
        channel: source.channel,
        tableId: source.tableId,
        assignedShiftId: source.assignedShiftId,
        contactName: source.contactName,
        note: source.note,
        admissionStatus: newAdmissionStatus,
        requestedPickupAt: source.requestedPickupAt,
        confirmedPickupAt: source.confirmedPickupAt,
      })
      .returning();
    if (!newOrder) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo đơn tách.");
    }

    const snapshot = {
      kind: "SPLIT",
      splitFromOrderId: source.id,
      splitFromPublicCode: source.publicCode,
      items: selectedUnits.map((u) => ({
        unitId: u.id,
        productId: u.productId,
        variantId: u.variantId,
        configurationSnapshot: u.configurationSnapshot,
        grossVnd: u.grossVnd.toString(),
        discountVnd: u.discountVnd.toString(),
        netVnd: u.netVnd.toString(),
      })),
    };
    const [newBatch] = await tx
      .insert(orderBatches)
      .values({
        orderId: newOrder.id,
        number: 1,
        quoteSnapshot: snapshot,
        quoteHash: crypto
          .createHash("sha256")
          .update(JSON.stringify(snapshot))
          .digest("hex"),
        status: newAdmissionStatus === "ACCEPTED" ? "ACCEPTED" : "PENDING",
        acceptedAt: newAdmissionStatus === "ACCEPTED" ? now : null,
        acceptedBy: newAdmissionStatus === "ACCEPTED" ? actorUserId : null,
      })
      .returning();
    if (!newBatch) {
      throw new AppError(500, "INTERNAL_ERROR", "Không thể tạo lô đơn tách.");
    }

    for (let i = 0; i < selectedUnits.length; i++) {
      const unit = selectedUnits[i]!;
      const newOrdinal = i + 1;
      await tx
        .update(orderUnits)
        .set({
          orderId: newOrder.id,
          batchId: newBatch.id,
          ordinal: newOrdinal,
          version: unit.version + 1,
        })
        .where(eq(orderUnits.id, unit.id));

      await tx.insert(unitEvents).values({
        orderUnitId: unit.id,
        eventType: "SPLIT",
        oldState: unit.status,
        newState: unit.status,
        actorUserId,
        reason: `Tách từ đơn ${source.publicCode} sang đơn ${newPublicCode}`,
      });
    }

    await tx
      .update(orders)
      .set({ version: source.version + 1, updatedAt: now })
      .where(eq(orders.id, source.id));

    if (source.customerId) {
      await tx
        .insert(orderAccess)
        .values({ orderId: newOrder.id, customerId: source.customerId })
        .onConflictDoNothing();
    }

    await recordAudit(tx, {
      actorUserId,
      action: "ORDER_SPLIT",
      objectType: "order",
      objectId: source.id,
      requestId,
      safeChanges: {
        sourcePublicCode: source.publicCode,
        newOrderId: newOrder.id,
        newPublicCode,
        movedUnitIds: selectedUnits.map((u) => u.id),
      },
    });

    const sourceOrder = await getStaffOrderDetail(tx, source.id);
    const createdOrder = await getStaffOrderDetail(tx, newOrder.id);
    return { sourceOrder, newOrder: createdOrder };
  });
}

function toPaymentIntentLedgerItem(
  intent: typeof paymentIntents.$inferSelect,
  orderPublicCode: string,
): PaymentIntentLedgerItem {
  return {
    id: intent.id,
    orderId: intent.orderId,
    orderPublicCode,
    method: intent.method,
    state: intent.state,
    amountVnd: intent.amountVnd.toString(),
    capturedVnd: intent.capturedVnd.toString(),
    cashTenderedVnd:
      intent.cashTenderedVnd !== null
        ? intent.cashTenderedVnd.toString()
        : null,
    changeVnd: intent.changeVnd !== null ? intent.changeVnd.toString() : null,
    txnRef: intent.txnRef,
    shiftId: intent.shiftId,
    expiresAt: intent.expiresAt ? intent.expiresAt.toISOString() : null,
    settledAt: intent.settledAt ? intent.settledAt.toISOString() : null,
    createdAt: intent.createdAt.toISOString(),
    version: intent.version,
  };
}

export async function listPaymentIntents(
  db: ElixirDb,
  filters: {
    status?: string;
    provider?: string;
    from?: string;
    to?: string;
  },
): Promise<PaymentIntentLedgerItem[]> {
  const conditions = [];
  const validStatuses = [
    "PENDING",
    "CAPTURED",
    "FAILED",
    "EXPIRED",
    "RECONCILING",
    "NEEDS_REVIEW",
  ];
  const validProviders = ["CASH", "VNPAY", "MOCK"];

  if (filters.status) {
    if (!validStatuses.includes(filters.status)) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Bộ lọc trạng thái giao dịch không hợp lệ.",
      );
    }
    conditions.push(eq(paymentIntents.state, filters.status as never));
  }
  if (filters.provider) {
    if (!validProviders.includes(filters.provider)) {
      throw new AppError(
        422,
        "INVALID_INPUT",
        "Bộ lọc nhà cung cấp thanh toán không hợp lệ.",
      );
    }
    conditions.push(eq(paymentIntents.method, filters.provider as never));
  }
  if (filters.from) {
    const fromDate = new Date(filters.from);
    if (Number.isNaN(fromDate.getTime())) {
      throw new AppError(422, "INVALID_INPUT", "Thời gian bắt đầu không hợp lệ.");
    }
    conditions.push(sql`${paymentIntents.createdAt} >= ${fromDate}`);
  }
  if (filters.to) {
    const toDate = new Date(filters.to);
    if (Number.isNaN(toDate.getTime())) {
      throw new AppError(422, "INVALID_INPUT", "Thời gian kết thúc không hợp lệ.");
    }
    conditions.push(sql`${paymentIntents.createdAt} <= ${toDate}`);
  }

  const rows = await db
    .select({
      intent: paymentIntents,
      orderPublicCode: orders.publicCode,
    })
    .from(paymentIntents)
    .innerJoin(orders, eq(paymentIntents.orderId, orders.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(paymentIntents.createdAt))
    .limit(100);

  return rows.map((r) =>
    toPaymentIntentLedgerItem(r.intent, r.orderPublicCode),
  );
}

export async function verifyPaymentIntent(
  db: ElixirDb,
  intentId: string,
  actorUserId: string,
  requestId: string,
): Promise<VerifyPaymentIntentResponse> {
  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM payment_intents WHERE id = ${intentId} FOR UPDATE`,
    );
    const [row] = await tx
      .select({
        intent: paymentIntents,
        orderPublicCode: orders.publicCode,
      })
      .from(paymentIntents)
      .innerJoin(orders, eq(paymentIntents.orderId, orders.id))
      .where(eq(paymentIntents.id, intentId))
      .limit(1);
    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy giao dịch.");
    }
    const intent = row.intent;
    const now = new Date();

    // Auto-expire stale pending MOCK intents based on real expiry state only.
    if (
      intent.state === "PENDING" &&
      intent.expiresAt !== null &&
      intent.expiresAt.getTime() <= now.getTime()
    ) {
      const [expired] = await tx
        .update(paymentIntents)
        .set({ state: "EXPIRED", version: intent.version + 1 })
        .where(eq(paymentIntents.id, intent.id))
        .returning();
      await tx
        .update(paymentAllocations)
        .set({ state: "RELEASED" })
        .where(
          and(
            eq(paymentAllocations.paymentIntentId, intent.id),
            eq(paymentAllocations.state, "CLAIMED"),
          ),
        );
      await recordAudit(tx, {
        actorUserId,
        action: "PAYMENT_INTENT_EXPIRED",
        objectType: "payment_intent",
        objectId: intent.id,
        requestId,
        safeChanges: { orderId: intent.orderId },
      });
      const updated = expired ?? { ...intent, state: "EXPIRED" as const };
      return {
        intent: toPaymentIntentLedgerItem(updated, row.orderPublicCode),
        verified: false,
        providerStatus: "EXPIRED",
        message: "Giao dịch MOCK đã hết hạn và được chuyển sang trạng thái hết hạn.",
      };
    }

    const latestMessages = await tx
      .select()
      .from(providerMessages)
      .where(eq(providerMessages.intentId, intent.id))
      .orderBy(desc(providerMessages.receivedAt))
      .limit(5);

    let verified = false;
    let providerStatus: string = intent.state;
    let message = "Trạng thái giao dịch khớp với cơ sở dữ liệu.";

    if (intent.method === "CASH") {
      if (intent.state === "CAPTURED" && intent.capturedVnd > 0n) {
        verified = true;
        providerStatus = "CAPTURED";
        message = "Đã đối soát giao dịch tiền mặt: tiền đã được ghi nhận vào két ca.";
      } else {
        verified = false;
        providerStatus = intent.state;
        message = "Giao dịch tiền mặt chưa được ghi nhận thu tiền.";
      }
    } else if (intent.method === "MOCK") {
      const successMessage = latestMessages.find(
        (m) =>
          m.verified &&
          (m.outcome === "CAPTURED" || m.outcome === "DUPLICATE_CAPTURED"),
      );
      if (intent.state === "CAPTURED" && successMessage) {
        verified = true;
        providerStatus = "CAPTURED";
        message = "Đã xác minh với cổng MOCK: giao dịch thành công và đã ghi nhận tiền.";
      } else if (intent.state === "CAPTURED") {
        verified = false;
        providerStatus = "CAPTURED_UNVERIFIED";
        message = "Cơ sở dữ liệu ghi nhận đã thu nhưng chưa có bản ghi xác nhận từ cổng MOCK.";
      } else if (intent.state === "FAILED") {
        verified = false;
        providerStatus = "FAILED";
        message = "Cổng MOCK xác nhận giao dịch thất bại; tiền chưa được thu.";
      } else if (intent.state === "PENDING") {
        verified = false;
        providerStatus = latestMessages[0]?.outcome ?? "PENDING";
        message =
          "Cổng MOCK chưa xác nhận thanh toán; giao dịch vẫn đang chờ khách hoàn tất.";
      } else {
        verified = false;
        providerStatus = intent.state;
        message = "Giao dịch chưa ở trạng thái đã thu tiền.";
      }
    } else {
      verified = false;
      providerStatus = intent.state;
      message = "Chưa có tích hợp xác minh cho phương thức thanh toán này.";
    }

    await recordAudit(tx, {
      actorUserId,
      action: "PAYMENT_INTENT_VERIFIED",
      objectType: "payment_intent",
      objectId: intent.id,
      requestId,
      safeChanges: { verified, providerStatus },
    });

    return {
      intent: toPaymentIntentLedgerItem(intent, row.orderPublicCode),
      verified,
      providerStatus,
      message,
    };
  });
}
