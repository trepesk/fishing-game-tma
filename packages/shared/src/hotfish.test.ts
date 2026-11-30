import { describe, expect, it } from "vitest";
import { FISH_BY_ID } from "./data/fish";
import { HOT_FISH, hotFishOfDay, hotMultiplier, hotFishUntil } from "./hotfish";
import { sellPrice } from "./economy";

const DAY = 86_400_000;

describe("рыбы дня", () => {
  it("три разные рыбы, не эпические и не легендарные, надбавка 10–30%", () => {
    for (let d = 0; d < 400; d++) {
      const list = hotFishOfDay(Date.UTC(2026, 0, 1) + d * DAY);
      expect(list).toHaveLength(3);
      expect(new Set(list.map((h) => h.fishId)).size).toBe(3);
      for (const h of list) {
        expect(FISH_BY_ID[h.fishId]!.rarity).toBeLessThanOrEqual(HOT_FISH.maxRarity);
        expect(h.pct).toBeGreaterThanOrEqual(10);
        expect(h.pct).toBeLessThanOrEqual(30);
      }
    }
  });

  it("в течение суток список один и тот же, на следующий день меняется", () => {
    const morning = Date.UTC(2026, 10, 30, 0, 5), night = Date.UTC(2026, 10, 30, 23, 55);
    expect(hotFishOfDay(night)).toEqual(hotFishOfDay(morning));
    expect(hotFishOfDay(night + 10 * 60_000)).not.toEqual(hotFishOfDay(morning));
    expect(hotFishUntil(morning)).toBe(Date.UTC(2026, 11, 1));
  });

  it("надбавка действует только при продаже (с временем)", () => {
    const now = Date.UTC(2026, 10, 30, 12);
    const h = hotFishOfDay(now)[0]!;
    const fish = FISH_BY_ID[h.fishId]!;
    const loc = "reed_pond";
    const base = sellPrice(fish, fish.maxKg, loc, 0);
    expect(hotMultiplier(h.fishId, now)).toBeCloseTo(1 + h.pct / 100);
    expect(Math.abs(sellPrice(fish, fish.maxKg, loc, 0, now) - base * (1 + h.pct / 100))).toBeLessThanOrEqual(1 + h.pct / 100);
  });
});
