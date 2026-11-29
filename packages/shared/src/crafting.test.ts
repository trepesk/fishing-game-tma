import { describe, expect, it } from "vitest";
import { FISH, FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { LOCATION_BY_ID, REGIONS } from "./data/locations";
import { ECON, sellPrice } from "./economy";
import { CRAFT, MATERIALS, MATERIAL_BY_ID, RECIPES, butcherYield, canCraft, ordersFor, rollFind } from "./crafting";
import { SNACK_BY_ID } from "./tonus";
import { t } from "./i18n";

describe("materials", () => {
  it("every open region has two common finds and one rare", () => {
    for (const r of REGIONS.filter((x) => !x.soon)) {
      const mats = MATERIALS.filter((m) => typeof m.source === "object" && m.source.regionId === r.id);
      expect(mats.filter((m) => !m.rare).length, r.id).toBe(2);
      expect(mats.filter((m) => m.rare).length, r.id).toBe(1);
    }
  });
  it("find chance grows with rarity, rare finds are rare", () => {
    const common = FISH.find((f) => f.rarity === 1)!, rare = FISH.find((f) => f.rarity === 5)!;
    expect(rollFind("lakeland", common, 0.13, 0.5)).toBeNull();
    expect(rollFind("lakeland", rare, 0.13, 0.5)).not.toBeNull();
    let rares = 0, total = 0;
    for (let i = 0; i < 1000; i++) {
      const id = rollFind("lakeland", common, 0, i / 1000);
      total++;
      if (id && MATERIAL_BY_ID[id]!.rare) rares++;
    }
    expect(rares / total).toBeGreaterThan(0.03);
    expect(rares / total).toBeLessThan(0.1);
  });
  it("butchering: scales always, roe from rare fish, oil from big fish", () => {
    const small = FISH.find((f) => f.rarity === 1 && f.maxKg < 2)!;
    expect(butcherYield(small, 0.3)).toEqual({ mat_scale: 1 });
    const rare = FISH.find((f) => f.rarity >= 3)!;
    expect(butcherYield(rare, 12)).toMatchObject({ mat_roe: expect.any(Number), mat_fat: 2 });
  });
  it("every material has a name in both languages", () => {
    for (const m of MATERIALS) { expect(m.name.ru).toBeTruthy(); expect(m.name.en).toBeTruthy(); }
  });
});

describe("recipes", () => {
  it("make real items from real materials", () => {
    expect(RECIPES.length).toBeGreaterThan(10);
    for (const r of RECIPES) {
      expect(GEAR_BY_ID[r.out] ?? SNACK_BY_ID[r.out], r.id).toBeTruthy();
      for (const id of Object.keys(r.needs)) expect(MATERIAL_BY_ID[id], `${r.id}: ${id}`).toBeTruthy();
    }
  });
  it("crafting a regional groundbait costs less coins than buying it", () => {
    for (const r of RECIPES.filter((x) => x.out.startsWith("chum_") && x.out !== "chum_master")) {
      expect(r.coins).toBeLessThan(GEAR_BY_ID[r.out]!.price);
    }
  });
  it("master groundbait is craft-only", () => {
    expect(GEAR_BY_ID.chum_master?.slot === "chum" && GEAR_BY_ID.chum_master.craftOnly).toBe(true);
    expect(RECIPES.some((r) => r.out === "chum_master")).toBe(true);
  });
  it("canCraft checks every ingredient", () => {
    const r = RECIPES[0]!;
    expect(canCraft(r, {})).toBe(false);
    expect(canCraft(r, { ...r.needs })).toBe(true);
  });
});

describe("orders", () => {
  it("same player and day give the same board, other days differ", () => {
    expect(ordersFor(42, 300, 12)).toEqual(ordersFor(42, 300, 12));
    expect(JSON.stringify(ordersFor(42, 301, 12))).not.toEqual(JSON.stringify(ordersFor(42, 300, 12)));
  });
  it("orders ask for real fish and pay more than the buyer", () => {
    for (const level of [1, 5, 20, 45, 80]) {
      for (let d = 0; d < 30; d++) {
        const board = ordersFor(7, d, level);
        expect(board.length).toBe(CRAFT.ordersPerDay);
        for (const o of board) {
          const f = FISH_BY_ID[o.fishId]!;
          expect(f).toBeTruthy();
          expect(o.minKg).toBeGreaterThanOrEqual(f.minKg);
          expect(o.minKg).toBeLessThan(f.maxKg);
          expect(MATERIAL_BY_ID[o.material]).toBeTruthy();
          expect(o.coins).toBeGreaterThan(0);
        }
      }
    }
  });
  it("a starter can fill at least one order on the first location", () => {
    const first = LOCATION_BY_ID.reed_pond ?? Object.values(LOCATION_BY_ID).find((l) => l.minLevel === 1)!;
    const fish = new Set(first.spawns.map((s) => s.fishId));
    let ok = 0;
    for (let d = 0; d < 20; d++) if (ordersFor(1, d, 1).some((o) => fish.has(o.fishId))) ok++;
    expect(ok).toBeGreaterThan(15);
  });
});

describe("buyer saturation", () => {
  it("first fish of a species go at full price, then cheaper, never below the floor", () => {
    const f = FISH[0]!;
    const loc = Object.values(LOCATION_BY_ID)[0]!.id;
    const full = sellPrice(f, f.maxKg, loc, 0);
    expect(sellPrice(f, f.maxKg, loc, ECON.saturationFree)).toBe(full);
    expect(sellPrice(f, f.maxKg, loc, ECON.saturationFree + 10)).toBeLessThan(full);
    expect(sellPrice(f, f.maxKg, loc, 10_000)).toBeGreaterThanOrEqual(Math.floor(full * ECON.saturationFloor));
  });
});

describe("texts", () => {
  it("crafting texts exist", () => {
    for (const k of ["slot_mat", "craft", "orders", "butcher"] as const) { expect(t("ru", k)).toBeTruthy(); expect(t("en", k)).toBeTruthy(); }
  });
});
