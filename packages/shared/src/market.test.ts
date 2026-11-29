import { describe, expect, it } from "vitest";
import { MARKET, isTradeable, marketName, priceAllowed, refPrice, sellerGets } from "./market";

describe("market rules", () => {
  it("only materials, finds and craft-only groundbait are tradeable", () => {
    for (const id of ["mat_amber", "mat_scale", "art_lakeland", "ticket_zone", "chum_master"]) expect(isTradeable(id)).toBe(true);
    for (const id of ["rod_start", "chum_lakeland", "snack_soup", "nope"]) expect(isTradeable(id)).toBe(false);
    expect(marketName("mat_amber")?.ru).toBe("Янтарь");
  });

  it("fee, average and price corridor", () => {
    expect(sellerGets(100, 3)).toBe(285);
    expect(sellerGets(100, 3, "pearls")).toBe(285);
    expect(sellerGets(3, 3, "pearls")).toBe(9);
    expect(sellerGets(10, 1, "pearls")).toBe(9);
    expect(sellerGets(10, 3, "pearls")).toBe(28);
    expect(refPrice([1, 2, 3, 4])).toBeNull();
    expect(refPrice([10, 1000, 20, 30, 40])).toBe(30);
    expect(priceAllowed(5, null)).toBe(true);
    expect(priceAllowed(0, null)).toBe(false);
    expect(priceAllowed(1.5, null)).toBe(false);
    expect(priceAllowed(MARKET.maxPrice + 1, null)).toBe(false);
    expect(priceAllowed(5, 30)).toBe(false);
    expect(priceAllowed(6, 30)).toBe(true);
    expect(priceAllowed(150, 30)).toBe(true);
    expect(priceAllowed(151, 30)).toBe(false);
  });
});
