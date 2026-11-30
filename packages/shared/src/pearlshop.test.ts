import { describe, expect, it } from "vitest";
import { PEARL_PACKS, checkoutOk, customId, invoicePayload, packPearls, parseInvoicePayload, purchaseById } from "./pearlshop";

describe("pearl shop", () => {
  it("packs give at least 1 pearl per star and a growing bonus", () => {
    let prev = -1;
    for (const p of PEARL_PACKS) {
      expect(packPearls(p)).toBeGreaterThanOrEqual(p.stars);
      const share = p.bonus / p.stars;
      expect(share).toBeGreaterThanOrEqual(prev);
      expect(share).toBeLessThanOrEqual(0.2);
      prev = share;
    }
  });
  it("payload round-trips and rejects junk", () => {
    const s = invoicePayload("pp_250", 42);
    expect(parseInvoicePayload(s)).toMatchObject({ playerId: 42, purchase: { id: "pp_250", stars: 250, pearls: 265 } });
    for (const bad of ["", "pearls:nope:42", "pearls:pp_250:x", "coins:pp_250:42", null, 5]) expect(parseInvoicePayload(bad)).toBeNull();
  });
  it("checkout needs the right payer, currency and amount", () => {
    const s = invoicePayload("pp_250", 42);
    expect(checkoutOk(s, 42, "XTR", 250)).toBe(true);
    expect(checkoutOk(s, 43, "XTR", 250)).toBe(false);
    expect(checkoutOk(s, 42, "USD", 250)).toBe(false);
    expect(checkoutOk(s, 42, "XTR", 1)).toBe(false);
  });
  it("a custom amount is 1 to 1 and bounded", () => {
    expect(purchaseById(customId(1))).toMatchObject({ stars: 1, pearls: 1 });
    expect(purchaseById(customId(10000))).toMatchObject({ stars: 10000, pearls: 10000 });
    for (const bad of ["c0", "c10001", "c01", "c1.5", "c-3", "c", "c999999999999"]) expect(purchaseById(bad)).toBeNull();
    const s = invoicePayload(customId(77), 42);
    expect(checkoutOk(s, 42, "XTR", 77)).toBe(true);
    expect(checkoutOk(s, 42, "XTR", 78)).toBe(false);
    expect(checkoutOk(invoicePayload("c20000", 42), 42, "XTR", 20000)).toBe(false);
  });
});
