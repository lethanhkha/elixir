import { describe, expect, it } from "vitest";
import {
  allocateFefoLots,
  calculateConsumptionValue,
  type FefoLotCandidate,
} from "../src/index.js";

describe("FEFO allocation & cost conservation", () => {
  const nowMs = Date.parse("2026-12-25T10:00:00.000Z");

  const makeLot = (
    overrides: Partial<FefoLotCandidate> & { id: string; code: string },
  ): FefoLotCandidate => ({
    remainingQty: "100.000000",
    reservedQty: "0.000000",
    remainingValue: "5000.000000",
    expiresAt: "2027-01-10T00:00:00.000Z",
    receivedAt: "2026-12-20T00:00:00.000Z",
    state: "AVAILABLE",
    ...overrides,
  });

  it("allocates earliest non-expired lot first and skips expired or non-AVAILABLE lots", () => {
    const lots: FefoLotCandidate[] = [
      makeLot({
        id: "lot-expired",
        code: "LOT-EXP",
        expiresAt: "2026-12-24T00:00:00.000Z",
      }),
      makeLot({
        id: "lot-blocked",
        code: "LOT-BLK",
        state: "BLOCKED",
        expiresAt: "2026-12-26T00:00:00.000Z",
      }),
      makeLot({
        id: "lot-later",
        code: "LOT-LATER",
        expiresAt: "2027-02-01T00:00:00.000Z",
      }),
      makeLot({
        id: "lot-soon",
        code: "LOT-SOON",
        expiresAt: "2026-12-28T00:00:00.000Z",
        remainingQty: "60.000000",
      }),
    ];

    const allocs = allocateFefoLots(lots, "80.000000", nowMs);
    expect(allocs).toEqual([
      { lotId: "lot-soon", lotCode: "LOT-SOON", qty: "60.000000" },
      { lotId: "lot-later", lotCode: "LOT-LATER", qty: "20.000000" },
    ]);
  });

  it("respects reservedQty when computing available quantity", () => {
    const lots: FefoLotCandidate[] = [
      makeLot({
        id: "lot-1",
        code: "LOT-1",
        remainingQty: "100.000000",
        reservedQty: "70.000000",
      }),
    ];

    expect(() => allocateFefoLots(lots, "50.000000", nowMs)).toThrow(
      /INSUFFICIENT_STOCK/,
    );
  });

  it("conserves exact remaining value on full lot exhaustion with zero rounding drift", () => {
    // 3 equal draws from 100.000000 value across qty 3.000000
    const draw1 = calculateConsumptionValue("3.000000", "100.000000", "1.000000");
    expect(draw1).toBe("33.333333");

    const remValAfter1 = (100 - Number(draw1)).toFixed(6); // 66.666667
    const draw2 = calculateConsumptionValue("2.000000", remValAfter1, "1.000000");
    expect(draw2).toBe("33.333334");

    const remValAfter2 = (Number(remValAfter1) - Number(draw2)).toFixed(6); // 33.333333
    const draw3 = calculateConsumptionValue("1.000000", remValAfter2, "1.000000");
    expect(draw3).toBe(remValAfter2);
  });
});
