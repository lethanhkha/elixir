import { describe, expect, it } from "vitest";
import {
  MAX_ORDER_VND,
  calculateUnitCost,
  calculateUnitPriceVnd,
  formatVnd,
} from "../index.js";

describe("Elixir domain money & cost math", () => {
  it("formats VND amounts cleanly with dot separators and đ suffix", () => {
    expect(formatVnd(0n)).toBe("0đ");
    expect(formatVnd(35000n)).toBe("35.000đ");
    expect(formatVnd(1250000)).toBe("1.250.000đ");
    expect(formatVnd("50000")).toBe("50.000đ");
  });

  it("calculates unit price in VND using bigint without overflow up to MAX_ORDER_VND", () => {
    expect(calculateUnitPriceVnd(45000n, [5000n, 0n])).toBe(50000n);
    expect(calculateUnitPriceVnd(0n, [0n])).toBe(0n);
    expect(() => calculateUnitPriceVnd(-1000n, [])).toThrow();
    expect(() => calculateUnitPriceVnd(45000n, [-500n])).toThrow();
    expect(() => calculateUnitPriceVnd(MAX_ORDER_VND, [1n])).toThrow();
  });

  it("calculates unit cost using Decimal precision 40 ROUND_HALF_UP without float drift", () => {
    // 300.000đ / 6.000g puree = 50.000000000000đ/g (demo-scenarios.md)
    expect(calculateUnitCost("300000", "6000")).toBe("50.000000000000");
    // Fractional division: 100 / 3 -> 12 decimal places ROUND_HALF_UP
    expect(calculateUnitCost("100", "3")).toBe("33.333333333333");
    // Reject invalid quantities
    expect(() => calculateUnitCost("100", "0")).toThrow();
    expect(() => calculateUnitCost("100", "-5")).toThrow();
    expect(() => calculateUnitCost("NaN", "10")).toThrow();
  });
});
