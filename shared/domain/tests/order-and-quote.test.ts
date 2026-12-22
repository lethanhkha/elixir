import { describe, expect, it } from "vitest";
import {
  assertValidAttemptTransition,
  signQuoteHash,
  splitOrderItemsToUnitSpecs,
  verifyQuoteHash,
} from "../src/index.js";

describe("quote-hash", () => {
  const secret = "test-quote-secret-key";
  const basePayload = {
    channel: "PICKUP",
    tableCode: null,
    pickupAt: "2026-12-22T05:00:00.000Z",
    catalogVersion: 1,
    netTotalVnd: "110000",
    items: [
      {
        variantId: "11111111-1111-1111-1111-111111111111",
        quantity: 2,
        optionValueIds: [
          "33333333-3333-3333-3333-333333333333",
          "22222222-2222-2222-2222-222222222222",
        ],
        unitGrossVnd: "55000",
        note: "Ít đá",
      },
    ],
  };

  it("produces identical hash regardless of optionValueIds order and verifies within TTL", () => {
    const nowMs = Date.parse("2026-12-22T04:00:00.000Z");
    const expiresAt = "2026-12-22T04:05:00.000Z";
    const hash = signQuoteHash(basePayload, secret);

    const reordered = {
      ...basePayload,
      items: [
        {
          ...basePayload.items[0],
          optionValueIds: [
            "22222222-2222-2222-2222-222222222222",
            "33333333-3333-3333-3333-333333333333",
          ],
        },
      ],
    };

    expect(verifyQuoteHash(reordered, hash, expiresAt, nowMs, secret)).toEqual({
      ok: true,
    });
  });

  it("rejects tampered payload with MISMATCH", () => {
    const nowMs = Date.parse("2026-12-22T04:00:00.000Z");
    const expiresAt = "2026-12-22T04:05:00.000Z";
    const hash = signQuoteHash(basePayload, secret);
    const tampered = { ...basePayload, netTotalVnd: "10000" };

    expect(verifyQuoteHash(tampered, hash, expiresAt, nowMs, secret)).toEqual({
      ok: false,
      reason: "MISMATCH",
    });
  });

  it("rejects expired quote with EXPIRED", () => {
    const nowMs = Date.parse("2026-12-22T04:06:00.000Z");
    const expiresAt = "2026-12-22T04:05:00.000Z";
    const hash = signQuoteHash(basePayload, secret);

    expect(verifyQuoteHash(basePayload, hash, expiresAt, nowMs, secret)).toEqual({
      ok: false,
      reason: "EXPIRED",
    });
  });
});

describe("order-state", () => {
  it("splits quantity N into N sequential unit specs", () => {
    const units = splitOrderItemsToUnitSpecs([
      {
        variantId: "v1",
        productId: "p1",
        quantity: 3,
        optionValueIds: ["o1"],
        optionLabels: ["Ít đá"],
        note: null,
        unitGrossVnd: 55000n,
      },
      {
        variantId: "v2",
        productId: "p2",
        quantity: 1,
        optionValueIds: [],
        optionLabels: [],
        note: "Nóng",
        unitGrossVnd: 45000n,
      },
    ]);

    expect(units).toHaveLength(4);
    expect(units.map((u) => u.ordinal)).toEqual([1, 2, 3, 4]);
    expect(units[0].grossVnd).toBe(55000n);
    expect(units[3].note).toBe("Nóng");
  });

  it("throws when total units exceed 50", () => {
    expect(() =>
      splitOrderItemsToUnitSpecs([
        {
          variantId: "v1",
          productId: "p1",
          quantity: 51,
          optionValueIds: [],
          optionLabels: [],
          note: null,
          unitGrossVnd: 50000n,
        },
      ]),
    ).toThrow(/50/);
  });

  it("enforces valid preparation attempt state transitions", () => {
    expect(() =>
      assertValidAttemptTransition("QUEUED", "IN_PROGRESS"),
    ).not.toThrow();
    expect(() =>
      assertValidAttemptTransition("IN_PROGRESS", "READY"),
    ).not.toThrow();
    expect(() =>
      assertValidAttemptTransition("READY", "DELIVERED"),
    ).not.toThrow();
    expect(() =>
      assertValidAttemptTransition("QUEUED", "READY"),
    ).toThrow();
    expect(() =>
      assertValidAttemptTransition("DELIVERED", "IN_PROGRESS"),
    ).toThrow();
  });
});
