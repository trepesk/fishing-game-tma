import { describe, expect, it } from "vitest";
import { FISH, FISH_BY_ID } from "./data/fish";
import { LOCATIONS } from "./data/locations";
import { referenceLoadouts } from "./balance";
import { RARITY_CAP, spawnChances } from "./fishing";
import { KARMA, karmaForRelease, karmaNow, luckPct } from "./karma";

const share = (ch: { fishId: string; p: number }[], min: number) => ch.filter((c) => FISH_BY_ID[c.fishId]!.rarity >= min).reduce((a, c) => a + c.p, 0);

describe("karma", () => {
  it("rarer and heavier fish give more karma; common fish give less than one cast burns", () => {
    const byRarity = (r: number) => FISH.filter((f) => f.rarity === r);
    const mid = (r: number) => byRarity(r).map((f) => karmaForRelease(f, (f.minKg + f.maxKg) / 2));
    for (let r = 1; r < 5; r++) expect(Math.min(...mid(r + 1)), `r${r + 1}`).toBeGreaterThan(Math.max(...mid(r)));
    for (const f of FISH) expect(karmaForRelease(f, f.maxKg)).toBeGreaterThanOrEqual(karmaForRelease(f, f.minKg));
    for (const f of byRarity(1)) expect(karmaForRelease(f, f.maxKg)).toBeLessThan(KARMA.burnPerCast);
  });
  it("fades over time and never leaves 0..max", () => {
    expect(karmaNow(50, 3_600_000)).toBeCloseTo(50 - KARMA.decayPerHour);
    expect(karmaNow(1, 10 * 3_600_000)).toBe(0);
    expect(karmaNow(500, 0)).toBe(KARMA.max);
    expect(luckPct(KARMA.max)).toBe(100);
  });
  it("full karma lifts rare fish but keeps every cap within the karma ceiling", () => {
    let lifted = 0;
    for (const loc of LOCATIONS) {
      for (const g of referenceLoadouts(loc)) {
        if (g.bait.trophy) continue;
        const base = spawnChances(loc, g), lucky = spawnChances(loc, g, 1);
        expect(lucky.reduce((a, c) => a + c.p, 0)).toBeLessThanOrEqual(1 + 1e-9);
        for (const c of lucky) {
          const r = FISH_BY_ID[c.fishId]!.rarity;
          expect(c.p, `${loc.id}:${g.bait.id}:${c.fishId}`).toBeLessThanOrEqual(Math.min(1, RARITY_CAP[r]! * (r >= 3 ? 1 + KARMA.capBoost : 1)) + 1e-9);
        }
        expect(share(lucky, 3)).toBeGreaterThanOrEqual(share(base, 3) - 0.02);
        if (share(lucky, 3) > share(base, 3) + 1e-6) lifted++;
      }
    }
    expect(lifted).toBeGreaterThan(50);
  });
  it("karma does not stack on top of a trophy bait cap", () => {
    for (const loc of LOCATIONS) {
      for (const g of referenceLoadouts(loc)) {
        if (!g.bait.trophy) continue;
        for (const c of spawnChances(loc, g, 1)) expect(c.p).toBeLessThanOrEqual(Math.min(1, RARITY_CAP[FISH_BY_ID[c.fishId]!.rarity]! * g.bait.trophy) + 1e-9);
      }
    }
  });
});
