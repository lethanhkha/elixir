import { describe, expect, it } from "vitest";
import {
  computeProductionValuation,
  computeStockCountAdjustment,
} from "../src/index.js";

describe("production and stock count valuation", () => {
  it("transfers full input value to output lot (10,000g @ 300,000đ -> 6,000g @ 50đ/g)", () => {
    const res = computeProductionValuation(
      [{ qty: "10000.000000", value: "300000.000000" }],
      "6000.000000",
    );
    expect(res).toEqual({
      totalInputValue: "300000.000000",
      outputValue: "300000.000000",
      unitCost: "50.000000",
      lossValue: "0.000000",
      failedZeroOutput: false,
    });
  });

  it("classifies entire input value as LOSS when actualOutputQty is 0 (no division by zero)", () => {
    const res = computeProductionValuation(
      [{ qty: "500.000000", value: "15000.000000" }],
      "0",
    );
    expect(res).toEqual({
      totalInputValue: "15000.000000",
      outputValue: "0.000000",
      unitCost: null,
      lossValue: "15000.000000",
      failedZeroOutput: true,
    });
  });

  it("computes stock count shortage, full exhaustion, and surplus accurately", () => {
    // 5500g @ 275000đ (50đ/g) -> counted 5450g (short 50g = 2500đ loss)
    const shortage = computeStockCountAdjustment(
      "5500.000000",
      "275000.000000",
      "5450.000000",
    );
    expect(shortage).toEqual({
      qtyVariance: "-50.000000",
      valueAdjustment: "-2500.000000",
      lossValue: "2500.000000",
    });

    // Full shortage -> exact value conservation
    const zeroCount = computeStockCountAdjustment(
      "3.000000",
      "100.000000",
      "0",
    );
    expect(zeroCount).toEqual({
      qtyVariance: "-3.000000",
      valueAdjustment: "-100.000000",
      lossValue: "100.000000",
    });

    // Surplus -> 5500g @ 275000đ -> 5600g (+100g = +5000đ)
    const surplus = computeStockCountAdjustment(
      "5500.000000",
      "275000.000000",
      "5600.000000",
    );
    expect(surplus).toEqual({
      qtyVariance: "100.000000",
      valueAdjustment: "5000.000000",
      lossValue: "0.000000",
    });
  });
});
