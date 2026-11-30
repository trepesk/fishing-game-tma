import { describe, expect, it } from "vitest";
import { PEARL_PACKS, checkoutOk, invoicePayload, packPearls, parseInvoicePayload } from "./pearlshop";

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
    expect(parseInvoicePayload(s)).toMatchObject({ playerId: 42, pack: { id: "pp_250" } });
    for (const bad of ["", "pearls:nope:42", "pearls:pp_250:x", "coins:pp_250:42", null, 5]) expect(parseInvoicePayload(bad)).toBeNull();
  });
  it("checkout needs the right payer, currency and amount", () => {
    const s = invoicePayload("pp_250", 42);
    expect(checkoutOk(s, 42, "XTR", 250)).toBe(true);
    expect(checkoutOk(s, 43, "XTR", 250)).toBe(false);
    expect(checkoutOk(s, 42, "USD", 250)).toBe(false);
    expect(checkoutOk(s, 42, "XTR", 1)).toBe(false);
  });
});
