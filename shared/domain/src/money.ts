export const MAX_ORDER_VND = 100_000_000n;
export const MAX_CASH_OPERATION_VND = 1_000_000_000n;

/**
 * Format a VND integer amount using Vietnamese dot separators and `đ` suffix.
 * Example: 35000n -> "35.000đ", 0n -> "0đ".
 */
export function formatVnd(amount: bigint | number | string): string {
  let value: bigint;
  if (typeof amount === "bigint") {
    value = amount;
  } else if (typeof amount === "number") {
    if (!Number.isSafeInteger(amount)) {
      throw new Error(`VND amount must be a safe integer, got: ${amount}`);
    }
    value = BigInt(amount);
  } else {
    const trimmed = amount.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      throw new Error(`Invalid VND integer string: ${amount}`);
    }
    value = BigInt(trimmed);
  }

  const isNegative = value < 0n;
  const absStr = (isNegative ? -value : value).toString();
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${isNegative ? "-" : ""}${formatted}đ`;
}

/**
 * Sum a drink variant base price and selected option extras in VND using bigint.
 * Enforces non-negative inputs and MAX_ORDER_VND ceiling.
 */
export function calculateUnitPriceVnd(
  basePriceVnd: bigint,
  optionExtrasVnd: readonly bigint[],
): bigint {
  if (basePriceVnd < 0n) {
    throw new Error(`Base price cannot be negative: ${basePriceVnd}`);
  }
  let total = basePriceVnd;
  for (const extra of optionExtrasVnd) {
    if (extra < 0n) {
      throw new Error(`Option extra cannot be negative: ${extra}`);
    }
    total += extra;
  }
  if (total > MAX_ORDER_VND) {
    throw new Error(
      `Unit price ${total} exceeds MAX_ORDER_VND (${MAX_ORDER_VND})`,
    );
  }
  return total;
}
