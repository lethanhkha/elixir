import { parseStrictDecimal } from "./decimal.js";
import { calculateConsumptionValue } from "./fefo.js";

export interface ProductionInputValuation {
  qty: string;
  value: string;
}

export interface ProductionValuationResult {
  totalInputValue: string;
  outputValue: string;
  unitCost: string | null;
  lossValue: string;
  failedZeroOutput: boolean;
}

/**
 * Value conservation for production batches (TX-04):
 * - When actualOutputQty > 0: outputValue equals exact sum of input values (no artificial peel/seed loss).
 * - When actualOutputQty == 0: no empty lot created, entire input value recorded as LOSS.
 */
export function computeProductionValuation(
  inputs: readonly ProductionInputValuation[],
  actualOutputQty: string,
): ProductionValuationResult {
  const totalInput = inputs.reduce(
    (sum, item) => sum.plus(parseStrictDecimal(item.value)),
    parseStrictDecimal("0"),
  );
  const outQty = parseStrictDecimal(actualOutputQty);
  if (outQty.isNegative()) {
    throw new Error("Actual output quantity cannot be negative.");
  }

  if (outQty.eq(0)) {
    return {
      totalInputValue: totalInput.toFixed(6),
      outputValue: "0.000000",
      unitCost: null,
      lossValue: totalInput.toFixed(6),
      failedZeroOutput: true,
    };
  }

  return {
    totalInputValue: totalInput.toFixed(6),
    outputValue: totalInput.toFixed(6),
    unitCost: totalInput.div(outQty).toFixed(6),
    lossValue: "0.000000",
    failedZeroOutput: false,
  };
}

export interface StockCountAdjustmentResult {
  qtyVariance: string;
  valueAdjustment: string;
  lossValue: string;
}

/**
 * Compute stock count variance and value adjustment (TX-05).
 * Conserves exact snapshotValue when countedQty == 0.
 */
export function computeStockCountAdjustment(
  snapshotQty: string,
  snapshotValue: string,
  countedQty: string,
): StockCountAdjustmentResult {
  const snapQ = parseStrictDecimal(snapshotQty);
  const snapV = parseStrictDecimal(snapshotValue);
  const cntQ = parseStrictDecimal(countedQty);

  if (cntQ.isNegative()) {
    throw new Error("Counted quantity cannot be negative.");
  }

  const variance = cntQ.minus(snapQ);
  if (variance.eq(0)) {
    return {
      qtyVariance: "0.000000",
      valueAdjustment: "0.000000",
      lossValue: "0.000000",
    };
  }

  if (variance.isNegative()) {
    const shortageQty = variance.abs().toFixed(6);
    const lossStr = calculateConsumptionValue(
      snapQ.toFixed(6),
      snapV.toFixed(6),
      shortageQty,
    );
    const lossDec = parseStrictDecimal(lossStr);
    return {
      qtyVariance: variance.toFixed(6),
      valueAdjustment: lossDec.negated().toFixed(6),
      lossValue: lossDec.toFixed(6),
    };
  }

  // Surplus: value using lot snapshot unit cost (0 if snapshot qty is 0)
  const unitCost = snapQ.gt(0) ? snapV.div(snapQ) : parseStrictDecimal("0");
  const surplusValue = unitCost.mul(variance);
  return {
    qtyVariance: variance.toFixed(6),
    valueAdjustment: surplusValue.toFixed(6),
    lossValue: "0.000000",
  };
}
