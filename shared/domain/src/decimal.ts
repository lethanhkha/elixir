import { Decimal } from "decimal.js";

/**
 * Canonical Elixir decimal configuration per ADR-10 & data-model.md:
 * 40 significant digits, ROUND_HALF_UP.
 */
export const ElixirDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
});

export type ElixirDecimalInstance = InstanceType<typeof ElixirDecimal>;

/**
 * Parse a decimal string/number strictly, rejecting NaN, Infinity, or empty inputs.
 */
export function parseStrictDecimal(value: string | number): ElixirDecimalInstance {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error(`Invalid non-finite number: ${value}`);
  }
  const str = String(value).trim();
  if (str.length === 0) {
    throw new Error("Empty decimal value");
  }
  const parsed = new ElixirDecimal(str);
  if (!parsed.isFinite()) {
    throw new Error(`Invalid non-finite decimal: ${str}`);
  }
  return parsed;
}
