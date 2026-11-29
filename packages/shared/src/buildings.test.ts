import { describe, expect, it } from "vitest";
import { BUILD, BUILDINGS, biteRate, buildingIncome, buildingLevelReq, canIssue, shiftDone, upgradeCost } from "./buildings";
import { MATERIAL_BY_ID } from "./crafting";
import { REGIONS } from "./data/locations";

describe("buildings", () => {
  it("15 buildings, ids unique, every region valid, sorted by level", () => {
    expect(BUILDINGS).toHaveLength(15);
    expect(new Set(BUILDINGS.map((b) => b.id)).size).toBe(15);
    for (const b of BUILDINGS) expect(REGIONS.some((r) => r.id === b.regionId)).toBe(true);
    const lv = BUILDINGS.map((b) => b.minLevel);
    expect(lv).toEqual([...lv].sort((a, b) => a - b));
  });

  it("pearl buildings pay back in about 60 days at the peak", () => {
    for (const b of BUILDINGS.filter((x) => x.currency === "pearls")) {
      expect(b.price / b.income).toBeGreaterThan(58);
      expect(b.price / b.income).toBeLessThan(62);
    }
  });

  it("levels add 40% each, need player level and regional materials", () => {
    const b = BUILDINGS.find((x) => x.id === "b_smokehouse")!;
    expect(buildingIncome(b, 5)).toBeCloseTo(b.income * 2.6);
    expect(buildingLevelReq(b, 5)).toBe(b.minLevel + 20);
    for (let n = 2; n <= BUILD.maxLevel; n++) {
      const c = upgradeCost(b, n);
      expect(c.price).toBe(b.price / 2);
      for (const m of Object.keys(c.needs)) expect(MATERIAL_BY_ID[m]).toBeTruthy();
    }
    expect(Object.keys(upgradeCost(b, 4).needs)).toContain("mat_mussel");
  });

  it("shift, bite rate and issuance", () => {
    const b = BUILDINGS[0]!;
    expect(shiftDone(b, { casts: 19, fish: 0, kg: 0, sea: 0 })).toBe(false);
    expect(shiftDone(b, { casts: 20, fish: 0, kg: 0, sea: 0 })).toBe(true);
    expect(biteRate(50, 100)).toBe(0.5);
    expect(biteRate(500, 100)).toBe(1);
    expect(biteRate(0, 0)).toBe(1);
    const base = { currency: "pearls" as const, income: 10, capacity: 0, inflow: 1000, fund: 30000, lastK: 1 };
    expect(canIssue(base)).toBe(true);
    expect(canIssue({ ...base, lastK: 0.9 })).toBe(false);
    expect(canIssue({ ...base, fund: 29000 })).toBe(false);
    expect(canIssue({ ...base, capacity: 1795 })).toBe(false);
    expect(canIssue({ ...base, currency: "coins", capacity: 195 })).toBe(false);
  });
});
