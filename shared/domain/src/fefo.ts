import { ElixirDecimal, parseStrictDecimal } from "./decimal.js";

export interface FefoLotCandidate {
  id: string;
  code: string;
  remainingQty: string;
  reservedQty: string;
  remainingValue: string;
  expiresAt: string | null;
  receivedAt: string;
  state: string;
}

export interface FefoAllocation {
  lotId: string;
  lotCode: string;
  qty: string;
}

/**
 * Allocate needed quantity across available non-expired lots ordered by FEFO:
 * expiresAt ASC NULLS LAST, receivedAt ASC, id ASC.
 */
export function allocateFefoLots(
  lots: readonly FefoLotCandidate[],
  neededQty: string,
  nowMs: number,
): FefoAllocation[] {
  let remainingNeed = parseStrictDecimal(neededQty);
  if (remainingNeed.lte(0)) {
    return [];
  }

  const eligible = lots
    .filter((lot) => {
      if (lot.state !== "AVAILABLE") return false;
      if (lot.expiresAt !== null) {
        const expMs = Date.parse(lot.expiresAt);
        if (Number.isNaN(expMs) || expMs <= nowMs) return false;
      }
      const avail = parseStrictDecimal(lot.remainingQty).minus(
        parseStrictDecimal(lot.reservedQty),
      );
      return avail.gt(0);
    })
    .sort((a, b) => {
      const aExp = a.expiresAt ? Date.parse(a.expiresAt) : Number.POSITIVE_INFINITY;
      const bExp = b.expiresAt ? Date.parse(b.expiresAt) : Number.POSITIVE_INFINITY;
      if (aExp !== bExp) return aExp - bExp;
      const aRec = Date.parse(a.receivedAt);
      const bRec = Date.parse(b.receivedAt);
      if (aRec !== bRec) return aRec - bRec;
      return a.id.localeCompare(b.id);
    });

  const allocations: FefoAllocation[] = [];

  for (const lot of eligible) {
    if (remainingNeed.lte(0)) break;
    const avail = parseStrictDecimal(lot.remainingQty).minus(
      parseStrictDecimal(lot.reservedQty),
    );
    const take = ElixirDecimal.min(avail, remainingNeed);
    if (take.gt(0)) {
      allocations.push({
        lotId: lot.id,
        lotCode: lot.code,
        qty: take.toFixed(6),
      });
      remainingNeed = remainingNeed.minus(take);
    }
  }

  if (remainingNeed.gt(0)) {
    throw new Error(
      `INSUFFICIENT_STOCK: short by ${remainingNeed.toFixed(6)}`,
    );
  }

  return allocations;
}

/**
 * Compute consumption value using ElixirDecimal with exact residual conservation:
 * when exhausting the lot completely, returns the exact remainingValue.
 */
export function calculateConsumptionValue(
  remainingQty: string,
  remainingValue: string,
  consumeQty: string,
): string {
  const remQ = parseStrictDecimal(remainingQty);
  const remV = parseStrictDecimal(remainingValue);
  const conQ = parseStrictDecimal(consumeQty);

  if (conQ.lte(0)) {
    return "0.000000";
  }
  if (remQ.lte(0)) {
    throw new Error("Cannot consume from an empty lot.");
  }
  if (conQ.gt(remQ)) {
    throw new Error("Consumption quantity exceeds remaining lot quantity.");
  }
  if (conQ.eq(remQ)) {
    return remV.toFixed(6);
  }
  return remV.mul(conQ).div(remQ).toFixed(6);
}
