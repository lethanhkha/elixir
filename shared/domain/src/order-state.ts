export type PreparationAttemptState =
  | "QUEUED"
  | "IN_PROGRESS"
  | "READY"
  | "DELIVERED"
  | "DISCARDED";

const ALLOWED_ATTEMPT_TRANSITIONS: Record<
  PreparationAttemptState,
  readonly PreparationAttemptState[]
> = {
  QUEUED: ["IN_PROGRESS", "DISCARDED"],
  IN_PROGRESS: ["READY", "DISCARDED"],
  READY: ["DELIVERED", "DISCARDED"],
  DELIVERED: [],
  DISCARDED: [],
};

export function assertValidAttemptTransition(
  from: PreparationAttemptState,
  to: PreparationAttemptState,
): void {
  const allowed = ALLOWED_ATTEMPT_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid preparation attempt transition: ${from} -> ${to}`);
  }
}

export interface OrderItemForSplit {
  variantId: string;
  productId: string;
  quantity: number;
  optionValueIds: string[];
  optionLabels: string[];
  note: string | null;
  unitGrossVnd: bigint;
}

export interface OrderUnitSpec {
  ordinal: number;
  variantId: string;
  productId: string;
  optionValueIds: string[];
  optionLabels: string[];
  note: string | null;
  grossVnd: bigint;
  discountVnd: bigint;
  netVnd: bigint;
}

export function splitOrderItemsToUnitSpecs(
  items: readonly OrderItemForSplit[],
): OrderUnitSpec[] {
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  if (totalUnits < 1) {
    throw new Error("Order must contain at least 1 unit.");
  }
  if (totalUnits > 50) {
    throw new Error("Order cannot exceed 50 units.");
  }

  const units: OrderUnitSpec[] = [];
  let ordinal = 1;
  for (const item of items) {
    for (let i = 0; i < item.quantity; i += 1) {
      units.push({
        ordinal,
        variantId: item.variantId,
        productId: item.productId,
        optionValueIds: [...item.optionValueIds],
        optionLabels: [...item.optionLabels],
        note: item.note,
        grossVnd: item.unitGrossVnd,
        discountVnd: 0n,
        netVnd: item.unitGrossVnd,
      });
      ordinal += 1;
    }
  }
  return units;
}
