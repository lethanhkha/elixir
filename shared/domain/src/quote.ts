import { parseStrictDecimal } from "./decimal.js";

/**
 * Calculate unit cost (numeric(24,12)) from total value and quantity using ElixirDecimal.
 */
export function calculateUnitCost(totalValue: string, qty: string): string {
  const valueDec = parseStrictDecimal(totalValue);
  const qtyDec = parseStrictDecimal(qty);

  if (valueDec.isNegative()) {
    throw new Error(`Total value cannot be negative: ${totalValue}`);
  }
  if (qtyDec.lte(0)) {
    throw new Error(`Quantity must be positive: ${qty}`);
  }

  return valueDec.div(qtyDec).toFixed(12);
}

/**
 * Normalize Vietnamese text for diacritic-insensitive search (e.g., "Trà xoài" -> "tra xoai").
 */
export function normalizeVietnameseSearch(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
