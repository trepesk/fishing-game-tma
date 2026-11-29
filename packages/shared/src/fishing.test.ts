import { describe, expect, it } from "vitest";
import {
  FISH, FISH_BY_ID, LOCATIONS, STARTER_LOADOUT, GEAR_BY_ID,
  Fight, fightParams, resolveLoadout, rollCast, simulateFight, validToggles,
  GEAR, RODS, LOCATION_BY_ID, tackleProblem, spinRetrieveMs, sellPrice, xpForCatch, catchValue, incomePerHour, hoursForLevel, grossBetween, ECON, bestReference, locationTargets, levelFromXp, xpForLevel, MAX_LEVEL, MESSAGES, TICK_MS, type FightParams
} from "./index";

const gear = resolveLoadout(STARTER_LOADOUT);
const pond = LOCATIONS[0]!;

/** Простой «игрок»: тянет, пока натяжение ниже порога. Возвращает журнал нажатий. */
function playBangBang(p: FightParams, threshold = 0.6): number[] {
  const f = new Fight(p);
  const toggles: number[] = [];
  let pressed = false;
  while (!f.state.done) {
    const want = f.state.tension < threshold;
    if (want !== pressed) { toggles.push(f.state.t); pressed = want; }
    f.step(pressed);
  }
  return toggles;
}

describe("data", () => {
  it("every spawn and bait refers to a known fish", () => {
    for (const l of LOCATIONS) for (const s of l.spawns) expect(FISH_BY_ID[s.fishId]).toBeDefined();
    for (const g of Object.values(GEAR_BY_ID)) if (g.slot === "bait") for (const id of Object.keys(g.attracts)) expect(FISH_BY_ID[id]).toBeDefined();
  });
  it("ru and en have the same keys", () => {
    expect(Object.keys(MESSAGES.en).sort()).toEqual(Object.keys(MESSAGES.ru).sort());
  });
});

describe("rollCast", () => {
  it("is deterministic for a seed", () => {
    expect(rollCast(42, pond, gear)).toEqual(rollCast(42, pond, gear));
  });
  it("produces fish from the location within weight range", () => {
    for (let s = 1; s < 500; s++) {
      const r = rollCast(s, pond, gear);
      const f = FISH_BY_ID[r.fishId]!;
      expect(pond.spawns.some((x) => x.fishId === r.fishId)).toBe(true);
      expect(r.weightKg).toBeGreaterThanOrEqual(f.minKg - 0.001);
      expect(r.weightKg).toBeLessThanOrEqual(f.maxKg + 0.001);
    }
  });
});

describe("fight", () => {
  it("replay of the same toggles gives the same result", () => {
    const p = fightParams(rollCast(7, pond, gear), pond, gear);
    const toggles = playBangBang(p);
    const a = simulateFight(p, toggles);
    const b = simulateFight(p, toggles);
    expect(a).toEqual(b);
  });
  it("holding the button all the time never lands a heavy fish", () => {
    const p: FightParams = { seed: 1, weightKg: 1.5, power: 0.5, startDistance: 14, reelSpeed: 1.1, drag: 0.3, breakKg: 2, rodMaxKg: 1.5 };
    expect(simulateFight(p, [0]).done).toBe("line_broke");
  });
  it("never pressing loses the fish", () => {
    const p = fightParams(rollCast(3, pond, gear), pond, gear);
    expect(simulateFight(p, []).done).not.toBe("landed");
  });
  it("a careful player lands most starter-pond fish with starter gear", () => {
    let landed = 0, total = 0, ms = 0;
    for (let s = 1; s <= 300; s++) {
      const p = fightParams(rollCast(s, pond, gear), pond, gear);
      const res = simulateFight(p, playBangBang(p));
      total++;
      if (res.done === "landed") { landed++; ms += res.t; }
    }
    const rate = landed / total;
    console.log("land rate", rate.toFixed(2), "avg sec", (ms / landed / 1000).toFixed(1));
    expect(rate).toBeGreaterThan(0.8);
    expect(ms / landed).toBeLessThan(45_000);
    expect(ms / landed).toBeGreaterThan(8_000);
  });
  it("validates toggles", () => {
    expect(validToggles([0, 100, 250])).toBe(true);
    expect(validToggles([100, 50])).toBe(false);
    expect(validToggles([NaN])).toBe(false);
    expect(validToggles("x")).toBe(false);
    expect(TICK_MS).toBe(50);
  });
});

describe("economy", () => {
  it("values fish by rarity and size within its species, not by kilograms", () => {
    const crucian = FISH_BY_ID.crucian!, marlin = FISH_BY_ID.marlin!, eel = FISH_BY_ID.eel!;
    // Рекордный карась стоит столько же, сколько рекордная рыба той же редкости, сколько бы та ни весила
    expect(catchValue(crucian, crucian.maxKg)).toBeCloseTo(ECON.sizeMin + ECON.sizeSpan);
    expect(catchValue(crucian, crucian.minKg)).toBeCloseTo(ECON.sizeMin);
    expect(catchValue(marlin, marlin.maxKg) / catchValue(eel, eel.maxKg)).toBeCloseTo(1);
    expect(catchValue(eel, 1)).toBeGreaterThan(catchValue(crucian, 1));
    // Та же рыба на локации выше уровнем дороже
    const perch = FISH_BY_ID.perch!;
    expect(sellPrice(perch, 1, "mill_pool")).toBeGreaterThan(sellPrice(perch, 1, "reed_pond"));
    expect(sellPrice(perch, 0.1, "reed_pond")).toBeGreaterThanOrEqual(1);
    expect(xpForCatch(perch, 1, "mill_pool")).toBeGreaterThan(xpForCatch(perch, 1, "reed_pond"));
  });
  it("income doubles every 12 levels and level 100 takes about 180 hours", () => {
    expect(incomePerHour(13) / incomePerHour(1)).toBeCloseTo(2);
    let hours = 0;
    for (let l = 1; l < MAX_LEVEL; l++) hours += hoursForLevel(l);
    expect(hours).toBeGreaterThan(160);
    expect(hours).toBeLessThan(200);
  });
  it("prices coin gear by formula: every next step of a branch costs more", () => {
    for (const g of GEAR) {
      expect(g.price, g.id).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(g.price), g.id).toBe(true);
    }
    for (const kind of ["float", "spin", "sea"] as const) {
      const branch = RODS.filter((r) => !r.premium && r.kind === kind).sort((a, b) => a.minLevel - b.minLevel);
      for (let i = 1; i < branch.length; i++) expect(branch[i]!.price, branch[i]!.id).toBeGreaterThan(branch[i - 1]!.price);
    }
    // Разброс: топовое морское удилище стоит больше миллиона, а в начале шаг небольшой
    expect(RODS.find((r) => r.id === "sea_wolf")!.price).toBeGreaterThan(1_000_000);
    expect(RODS.find((r) => r.id === "rod_willow")!.price).toBeLessThan(200);
    // Удилище стоит примерно 30% заработанного с прошлой ступени
    const a = RODS.find((r) => r.id === "rod_tench")!, b = RODS.find((r) => r.id === "rod_master")!;
    expect(b.price / grossBetween(a.minLevel, b.minLevel)).toBeCloseTo(ECON.share.rod, 1);
  });
  it("permits cost a few minutes of the location income; the first pond is free", () => {
    expect(LOCATION_BY_ID.reed_pond!.dailyFee).toBe(0);
    for (const loc of LOCATIONS.filter((l) => l.id !== "reed_pond")) {
      expect(loc.dailyFee / (incomePerHour(loc.econLevel) / 60), loc.id).toBeCloseTo(ECON.permitMinutes, 0);
    }
  });
  it("has 100 levels", () => {
    expect(MAX_LEVEL).toBe(100);
    expect(levelFromXp(Number.MAX_SAFE_INTEGER)).toBe(100);
    for (let n = 1; n < MAX_LEVEL; n++) expect(xpForLevel(n + 1)).toBeGreaterThan(xpForLevel(n));
  });
  it("levels are monotonic", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(xpForLevel(5))).toBe(5);
    expect(levelFromXp(xpForLevel(5) - 1)).toBe(4);
  });
});

// Проверка баланса. Если она упала после правки рыбы, снастей или чисел экономики: pnpm calibrate
describe("balance", () => {
  for (const loc of LOCATIONS) {
    it(`${loc.id}: coins and xp per hour are within 15% of the target`, () => {
      // Сид не тот, что у калибровки: проверяем не подгонку под одну выборку
      const ref = bestReference(loc, 7)!;
      expect(ref, "reference gear").toBeTruthy();
      const target = locationTargets(loc);
      const coins = ref.stats.coinsPerHour * ECON.humanEfficiency, xp = ref.stats.xpPerHour * ECON.humanEfficiency;
      expect(coins / target.coins).toBeGreaterThan(0.85);
      expect(coins / target.coins).toBeLessThan(1.15);
      expect(xp / target.xp).toBeGreaterThan(0.85);
      expect(xp / target.xp).toBeLessThan(1.15);
    });
  }
});

describe("tackle kinds", () => {
  const bait = (id: string) => { const g = GEAR_BY_ID[id]!; if (g.slot !== "bait") throw new Error(id); return g; };
  const rod = (id: string) => RODS.find((r) => r.id === id)!;

  it("has 35 coin rods: 15 float, 10 spinning, 10 sea, with unique ids and both names", () => {
    const coin = RODS.filter((r) => !r.premium);
    expect(coin.filter((r) => r.kind === "float")).toHaveLength(15);
    expect(coin.filter((r) => r.kind === "spin")).toHaveLength(10);
    expect(coin.filter((r) => r.kind === "sea")).toHaveLength(10);
    expect(new Set(GEAR.map((g) => g.id)).size).toBe(GEAR.length);
    for (const g of GEAR) { expect(g.name.ru).toBeTruthy(); expect(g.name.en).toBeTruthy(); }
  });

  it("bait must match the rod kind and the rod must match the water", () => {
    const pondLoc = LOCATION_BY_ID.reed_pond!, sea = LOCATION_BY_ID.stone_cape!;
    expect(tackleProblem(rod("rod_hazel"), bait("bait_worm"), pondLoc)).toBeNull();
    expect(tackleProblem(rod("rod_hazel"), bait("lure_spinner"), pondLoc)).toBe("bait_mismatch");
    expect(tackleProblem(rod("spin_start"), bait("bait_worm"), pondLoc)).toBe("bait_mismatch");
    expect(tackleProblem(rod("spin_start"), bait("lure_spinner"), pondLoc)).toBeNull();
    expect(tackleProblem(rod("rod_hazel"), bait("bait_worm"), sea)).toBe("water_mismatch");
    expect(tackleProblem(rod("sea_pier"), bait("bait_shrimp"), pondLoc)).toBe("water_mismatch");
    expect(tackleProblem(rod("sea_pier"), bait("bait_shrimp"), sea)).toBeNull();
  });

  it("every bait attracts only known fish, and every location is fishable with some bait of a fitting kind", () => {
    for (const g of GEAR) if (g.slot === "bait") for (const id of Object.keys(g.attracts)) expect(FISH_BY_ID[id], `${g.id}:${id}`).toBeTruthy();
    for (const loc of LOCATIONS) {
      const kinds = loc.water === "sea" ? ["sea"] : ["float", "spin"];
      const ok = GEAR.some((g) => g.slot === "bait" && kinds.includes(g.tackle) && loc.spawns.some((s) => (g.attracts[s.fishId] ?? 0) > 0));
      expect(ok, loc.id).toBe(true);
    }
  });

  it("fish only bite on bait that attracts them", () => {
    const corn = resolveLoadout({ ...STARTER_LOADOUT, bait: "bait_corn" });
    const allowed = new Set(Object.keys(corn.bait.attracts));
    for (let s = 1; s <= 300; s++) {
      const r = rollCast(s, pond, corn);
      if (!r.noBite) expect(allowed.has(r.fishId)).toBe(true);
    }
    // живец в пруду берёт только окунь; в протоке на кукурузу не берёт никто
    const creek = LOCATION_BY_ID.alder_creek!;
    for (let s = 1; s <= 50; s++) expect(rollCast(s, creek, corn).noBite).toBe(true);
  });

  it("spinning: some retrieves are empty, bites come during the retrieve", () => {
    const spin = resolveLoadout({ ...STARTER_LOADOUT, rod: "spin_start", bait: "lure_spinner" });
    const creek = LOCATION_BY_ID.alder_creek!;
    let empty = 0;
    for (let s = 1; s <= 400; s++) {
      const r = rollCast(s, creek, spin);
      if (r.noBite) empty++;
      else expect(r.biteDelayMs).toBeLessThan(spinRetrieveMs(creek));
    }
    expect(empty).toBeGreaterThan(400 * 0.25);
    expect(empty).toBeLessThan(400 * 0.45);
  });
});
