import { describe, expect, it } from "vitest";
import {
  allocateDiscountAcrossUnits,
  calculateEarnedPoints,
  computePromoDiscountVnd,
} from "../src/index.js";

describe("promo allocation & loyalty", () => {
  it("computes FIXED and PERCENT discounts and enforces minOrderVnd", () => {
    expect(
      computePromoDiscountVnd(45000n, {
        type: "FIXED",
        value: 10000n,
        minOrderVnd: 40000n,
      }),
    ).toBe(10000n);

    expect(() =>
      computePromoDiscountVnd(30000n, {
        type: "FIXED",
        value: 10000n,
        minOrderVnd: 40000n,
      }),
    ).toThrow(/PROMO_NOT_ELIGIBLE/);

    expect(
      computePromoDiscountVnd(50000n, {
        type: "PERCENT",
        value: 20n,
        minOrderVnd: 0n,
      }),
    ).toBe(10000n);

    // Caps discount at gross total
    expect(
      computePromoDiscountVnd(8000n, {
        type: "FIXED",
        value: 10000n,
        minOrderVnd: 0n,
      }),
    ).toBe(8000n);
  });

  it("allocates discount across units using Largest Remainder Method (tie-broken by ordinal)", () => {
    expect(
      allocateDiscountAcrossUnits([30000n, 30000n, 30000n], 10000n),
    ).toEqual([3334n, 3333n, 3333n]);

    expect(allocateDiscountAcrossUnits([60000n, 30000n], 10000n)).toEqual([
      6667n,
      3333n,
    ]);
  });

  it("calculates earned loyalty points (1 point per 10,000 VND)", () => {
    expect(calculateEarnedPoints(50000n)).toBe(5);
    expect(calculateEarnedPoints(39000n)).toBe(3);
    expect(calculateEarnedPoints(9000n)).toBe(0);
  });
});
