export interface PromoRuleInput {
  type: "FIXED" | "PERCENT";
  value: bigint;
  minOrderVnd: bigint;
}

/**
 * Compute promo discount VND capped at grossTotalVnd.
 */
export function computePromoDiscountVnd(
  grossTotalVnd: bigint,
  promo: PromoRuleInput,
): bigint {
  if (grossTotalVnd < promo.minOrderVnd) {
    throw new Error("PROMO_NOT_ELIGIBLE: order does not meet minimum value.");
  }
  let rawDiscount = 0n;
  if (promo.type === "FIXED") {
    rawDiscount = promo.value;
  } else {
    rawDiscount = (grossTotalVnd * promo.value) / 100n;
  }
  if (rawDiscount < 0n) return 0n;
  return rawDiscount > grossTotalVnd ? grossTotalVnd : rawDiscount;
}

/**
 * Allocate totalDiscountVnd proportionally across unitGrossVnds using the
 * Largest Remainder Method (ties broken by ordinal ascending).
 * Guarantees sum(result) === totalDiscountVnd and 0 <= result[i] <= unitGrossVnds[i].
 */
export function allocateDiscountAcrossUnits(
  unitGrossVnds: readonly bigint[],
  totalDiscountVnd: bigint,
): bigint[] {
  if (unitGrossVnds.length === 0 || totalDiscountVnd <= 0n) {
    return unitGrossVnds.map(() => 0n);
  }
  const totalGross = unitGrossVnds.reduce((sum, g) => sum + g, 0n);
  if (totalGross <= 0n) {
    return unitGrossVnds.map(() => 0n);
  }
  const capped = totalDiscountVnd > totalGross ? totalGross : totalDiscountVnd;

  const floors: bigint[] = [];
  const remainders: Array<{ index: number; rem: bigint }> = [];
  let sumFloors = 0n;

  for (let i = 0; i < unitGrossVnds.length; i++) {
    const gross = unitGrossVnds[i]!;
    const numerator = gross * capped;
    const base = numerator / totalGross;
    const rem = numerator % totalGross;
    floors.push(base);
    remainders.push({ index: i, rem });
    sumFloors += base;
  }

  let left = capped - sumFloors;
  remainders.sort((a, b) => {
    if (a.rem !== b.rem) return a.rem > b.rem ? -1 : 1;
    return a.index - b.index;
  });

  const result = [...floors];
  for (let i = 0; i < remainders.length && left > 0n; i++) {
    const idx = remainders[i]!.index;
    if (result[idx]! < unitGrossVnds[idx]!) {
      result[idx] = result[idx]! + 1n;
      left -= 1n;
    }
  }
  return result;
}

/**
 * Earn 1 loyalty point per 10,000 VND net order value.
 */
export function calculateEarnedPoints(netTotalVnd: bigint): number {
  if (netTotalVnd <= 0n) return 0;
  return Number(netTotalVnd / 10000n);
}
