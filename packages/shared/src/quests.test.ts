import { describe, expect, it } from "vitest";
import {
  BOAT_BY_ID, BUILDING_BY_ID, FISH_BY_ID, GEAR_BY_ID, LOCATIONS, LOCATION_BY_ID, QUESTS, QUEST_ECON, QUEST_FEATURES, REGIONS, grossBetween, itemCoinValue,
  questEnabled, questFeature, questIncrement, questProgress, questTarget, questVisible, speciesPool, type Quest
} from "./index";

const enabled = QUESTS.filter(questEnabled);
const coinValue = (q: Quest) => q.reward.coins + Object.entries(q.reward.items ?? {}).reduce((a, [id, n]) => a + itemCoinValue(id) * n, 0);

describe("quest data", () => {
  it("has about 250 live quests, unique ids, every region covered", () => {
    expect(enabled.length).toBeGreaterThanOrEqual(250);
    expect(new Set(QUESTS.map((q) => q.id)).size).toBe(QUESTS.length);
    for (const r of REGIONS.filter((x) => LOCATIONS.some((l) => l.regionId === x.id))) {
      expect(enabled.filter((q) => q.region === r.id).length, r.id).toBeGreaterThanOrEqual(15);
    }
  });

  it("references real fish, waters, gear and boats, at a level where they are reachable", () => {
    for (const q of QUESTS) {
      const g = q.goal;
      expect(REGIONS.some((r) => r.id === q.region), q.id).toBe(true);
      if (q.loc) {
        expect(LOCATION_BY_ID[q.loc], q.id).toBeDefined();
        expect(q.level, q.id).toBeGreaterThanOrEqual(LOCATION_BY_ID[q.loc]!.minLevel);
      }
      if (g.kind === "catch" || g.kind === "weight") {
        const locs = g.loc ?? LOCATIONS.filter((l) => !g.region || l.regionId === g.region).map((l) => l.id);
        for (const l of locs) expect(LOCATION_BY_ID[l], q.id).toBeDefined();
        for (const f of g.fish ?? []) {
          expect(FISH_BY_ID[f], q.id).toBeDefined();
          expect(locs.some((l) => LOCATION_BY_ID[l]!.spawns.some((s) => s.fishId === f)), `${q.id}: ${f}`).toBe(true);
          if (g.minKg) expect(g.minKg, q.id).toBeLessThan(FISH_BY_ID[f]!.maxKg);
        }
        // До уровня задания игрок может попасть хотя бы на один подходящий водоём
        expect(Math.min(...locs.map((l) => LOCATION_BY_ID[l]!.minLevel)), q.id).toBeLessThanOrEqual(q.level);
      }
      if (g.kind === "species") expect(g.n, q.id).toBeLessThanOrEqual(speciesPool(g).length);
      if (g.kind === "visit") expect(q.level, q.id).toBeGreaterThanOrEqual(LOCATION_BY_ID[g.loc]!.minLevel);
      if (g.kind === "own") {
        for (const id of g.items) {
          const item = GEAR_BY_ID[id] ?? BOAT_BY_ID[id];
          expect(item, `${q.id}: ${id}`).toBeDefined();
          expect(item!.minLevel, `${q.id}: ${id}`).toBeLessThanOrEqual(q.level);
        }
      }
      for (const id of Object.keys(q.reward.items ?? {})) expect(GEAR_BY_ID[id], `${q.id}: ${id}`).toBeDefined();
    }
  });

  it("every quest is doable: finite effort, the longest about a month of evenings", () => {
    for (const q of QUESTS) {
      expect(Number.isFinite(q.hours), q.id).toBe(true);
      expect(q.hours, q.id).toBeLessThanOrEqual(60);
    }
  });

  it("mixes easy, medium, hard and legendary quests; pearls only for hard ones", () => {
    const by = (t: number) => enabled.filter((q) => q.tier === t).length;
    expect(by(1)).toBeGreaterThanOrEqual(40);
    expect(by(2)).toBeGreaterThanOrEqual(40);
    expect(by(3)).toBeGreaterThanOrEqual(30);
    expect(by(4)).toBeGreaterThanOrEqual(20);
    for (const q of QUESTS) {
      if (q.tier <= 2) expect(q.reward.pearls, q.id).toBe(0);
      else expect(q.reward.pearls, q.id).toBeGreaterThan(0);
      expect(q.reward.pearls).toBeLessThanOrEqual(QUEST_ECON.pearlCap);
      expect(q.reward.coins, q.id).toBeGreaterThan(0);
      expect(q.reward.exclusive).toBeUndefined();
    }
  });

  it("harder quests at the same level pay more", () => {
    for (const a of enabled) for (const b of enabled) {
      if (a.level === b.level && a.hours > b.hours * 1.5 && !a.reward.items && !b.reward.items && a.goal.kind !== "visit" && b.goal.kind !== "visit") {
        expect(coinValue(a), `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(coinValue(b));
      }
    }
  });

  it("rewards stay within the economy: a share of what fishing earns", () => {
    // Задания, открытые к уровню L, игрок закрывает уровней за десять: сравниваем с заработком к L+10
    for (let L = 10; L <= 100; L += 10) {
      const coins = enabled.filter((q) => q.level <= L).reduce((a, q) => a + coinValue(q), 0);
      expect(coins / grossBetween(1, Math.min(101, L + 10)), `level ${L}`).toBeLessThan(0.4);
    }
    const all = enabled.reduce((a, q) => a + coinValue(q), 0);
    expect(all / grossBetween(1, 101)).toBeLessThan(0.25);
    expect(enabled.reduce((a, q) => a + q.reward.pearls, 0)).toBeLessThanOrEqual(1300);
  });

  it("quests of future systems are hidden until the system exists", () => {
    const gated = QUESTS.filter((q) => { const f = questFeature(q.goal); return f && !QUEST_FEATURES.has(f); });
    for (const q of gated) expect(questVisible(q, 100)).toBe(false);
    // Задания на постройки ссылаются на настоящие постройки и открываются не раньше их
    for (const q of QUESTS) {
      if (q.goal.kind !== "build" || !q.goal.building) continue;
      const b = BUILDING_BY_ID[q.goal.building];
      expect(b, q.id).toBeDefined();
      expect(q.level, q.id).toBeGreaterThanOrEqual(b!.minLevel);
    }
    // Мастерская и заказы уже в игре: их задания видны
    expect(questVisible(QUESTS.find((q) => q.id === "orders_first")!, 100)).toBe(true);
  });
});

describe("quest progress", () => {
  const ctx = (over: Partial<Parameters<typeof questProgress>[1]> = {}) => ({ counters: {}, trophies: {}, owned: new Set<string>(), locationId: "reed_pond", ...over });

  it("catch filters: fish, place, weight, rarity and tackle", () => {
    const pike = QUESTS.find((q) => q.id === "mill_deep_sig")!; // сом от 20 кг в яме
    const e = { type: "catch" as const, fishId: "catfish", locationId: "mill_deep", kg: 25, tackle: "float" as const };
    expect(questIncrement(pike.goal, e)).toBe(1);
    expect(questIncrement(pike.goal, { ...e, kg: 10 })).toBe(0);
    expect(questIncrement(pike.goal, { ...e, locationId: "mill_pool" })).toBe(0);
    const spin = QUESTS.find((q) => q.id === "lakeland_tackle")!;
    expect(questIncrement(spin.goal, { ...e, tackle: "spin" })).toBe(1);
    expect(questIncrement(spin.goal, e)).toBe(0);
    const weight = QUESTS.find((q) => q.id === "lakeland_weight")!;
    expect(questIncrement(weight.goal, e)).toBe(25);
    expect(questIncrement(weight.goal, { ...e, locationId: "sand_spit" })).toBe(0);
  });

  it("state goals: species, gear owned, the water you are on", () => {
    const all = QUESTS.find((q) => q.id === "lakeland_all")!;
    expect(questProgress(all, ctx({ trophies: { crucian: { locations: ["reed_pond"] }, vobla: { locations: ["sand_spit"] } } }))).toBe(1);
    const net = QUESTS.find((q) => q.id === "own_net")!;
    expect(questProgress(net, ctx({ owned: new Set(["net_basic"]) }))).toBe(1);
    const visit = QUESTS.find((q) => q.id === "visit_alder_creek")!;
    expect(questProgress(visit, ctx())).toBe(0);
    expect(questProgress(visit, ctx({ locationId: "alder_creek" }))).toBe(1);
    // Счётчик не выше цели
    const first = QUESTS.find((q) => q.id === "lakeland_first")!;
    expect(questProgress(first, ctx({ counters: { lakeland_first: 999 } }))).toBe(questTarget(first.goal));
  });
});
