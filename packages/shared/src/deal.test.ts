import { describe, expect, it } from "vitest";
import { dailyDeal, gearPriceFor } from "./deal";
import { GEAR_BY_ID } from "./data/gear";

const DAY = 86_400_000;

describe("акция дня", () => {
  it("снасть за жемчуг по уровню игрока, скидка 20–40% шагом 5", () => {
    for (let d = 0; d < 200; d++) {
      for (const level of [5, 20, 60, 100]) {
        const deal = dailyDeal(7, level, Date.UTC(2026, 0, 1) + d * DAY)!;
        expect(deal.gear.premium).toBe(true);
        expect(deal.gear.minLevel).toBeLessThanOrEqual(level);
        expect(deal.pct % 5).toBe(0);
        expect(deal.pct).toBeGreaterThanOrEqual(20);
        expect(deal.pct).toBeLessThanOrEqual(40);
        expect(deal.price).toBeLessThan(deal.gear.price);
      }
    }
  });

  it("одна на сутки и своя у каждого игрока", () => {
    const a = Date.UTC(2026, 10, 30, 1), b = Date.UTC(2026, 10, 30, 22);
    expect(dailyDeal(1, 50, a)).toEqual(dailyDeal(1, 50, b));
    const ids = new Set(Array.from({ length: 30 }, (_, i) => dailyDeal(i + 1, 100, a)!.gear.id));
    expect(ids.size).toBeGreaterThan(1);
  });

  it("цена со скидкой только у акционной снасти", () => {
    const now = Date.UTC(2026, 10, 30, 12);
    const deal = dailyDeal(3, 100, now)!;
    expect(gearPriceFor(deal.gear, 3, 100, now)).toBe(deal.price);
    const other = Object.values(GEAR_BY_ID).find((g) => g.premium && g.id !== deal.gear.id)!;
    expect(gearPriceFor(other, 3, 100, now)).toBe(other.price);
    expect(dailyDeal(3, 1, now)).toBeNull();
  });
});
