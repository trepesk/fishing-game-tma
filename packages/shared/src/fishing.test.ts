import { describe, expect, it } from "vitest";
import {
  FISH, FISH_BY_ID, LOCATIONS, STARTER_LOADOUT, GEAR_BY_ID,
  Fight, fightParams, resolveLoadout, rollCast, simulateFight, validToggles, Retrieve, retrieveParams, simulateRetrieve, playRetrieveLikeHuman,
  GEAR, RODS, LOCATION_BY_ID, tackleProblem, spinRetrieveMs, sellPrice, xpForCatch, catchValue, incomePerHour, hoursForLevel, grossBetween, ECON, BOATS, boatClass, boatForClass, rentPrice, repairPrice, roundPrice, isRepairable, breakChance, rollBreak, breakRisk, gearRisk, isBreakable, isConsumable, packSize, referenceLoadouts, bestReference, locationTargets, levelFromXp, xpForLevel, MAX_LEVEL, MESSAGES, TICK_MS, landingReach, spawnChances, RARITY_CAP, referenceLoadouts as refLoadouts, LANDING_MAX_M, MIN_FIGHT_M, type FightParams, type Landing, type Chum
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
    for (const loc of LOCATIONS.filter((l) => l.id !== "reed_pond" && l.id !== "ghost_town" && !l.pearlFee)) {
      expect(loc.dailyFee / (incomePerHour(loc.econLevel) / 60), loc.id).toBeCloseTo(ECON.permitMinutes, 0);
    }
    // Город-призрак: дорогая путёвка за монеты, около часа дохода локации
    const town = LOCATION_BY_ID.ghost_town!;
    expect(town.dailyFee / incomePerHour(town.econLevel)).toBeGreaterThan(0.8);
    expect(town.dailyFee / incomePerHour(town.econLevel)).toBeLessThan(1.2);
  });
  it("a pearl location charges pearls instead of coins and pays like a higher level", () => {
    const farm = LOCATION_BY_ID.fish_farm!;
    expect(farm.pearlFee).toBeGreaterThan(0);
    expect(farm.dailyFee).toBe(0);
    expect(farm.econLevel).toBeGreaterThan(farm.minLevel);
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
    // Катушка ставится только на удилище своего вида
    const reel = (id: string) => { const g = GEAR_BY_ID[id]!; if (g.slot !== "reel") throw new Error(id); return g; };
    expect(tackleProblem(rod("rod_hazel"), bait("bait_worm"), pondLoc, reel("reel_simple"))).toBeNull();
    expect(tackleProblem(rod("rod_hazel"), bait("bait_worm"), pondLoc, reel("reel_multi"))).toBe("reel_mismatch");
    expect(tackleProblem(rod("spin_start"), bait("lure_spinner"), pondLoc, reel("reel_spin"))).toBe("reel_mismatch");
    expect(tackleProblem(rod("spin_start"), bait("lure_spinner"), pondLoc, reel("reel_start"))).toBeNull();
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
    // Обычная и необычная рыба изредка берёт и на чужую наживку, редкая только на свою
    const allowed = new Set([...Object.keys(corn.bait.attracts), ...pond.spawns.filter((x) => FISH_BY_ID[x.fishId]!.rarity <= 2).map((x) => x.fishId)]);
    for (let s = 1; s <= 300; s++) {
      const r = rollCast(s, pond, corn);
      if (!r.noBite) expect(allowed.has(r.fishId)).toBe(true);
    }
    // живец в пруду берёт только окунь; в протоке на кукурузу не берёт никто
    const creek = LOCATION_BY_ID.alder_creek!;
    for (let s = 1; s <= 50; s++) expect(rollCast(s, creek, corn).noBite).toBe(true);
  });

  it("spinning: some retrieves are empty, bites come during a good retrieve", () => {
    const spin = resolveLoadout({ ...STARTER_LOADOUT, rod: "spin_start", bait: "lure_spinner" });
    const creek = LOCATION_BY_ID.alder_creek!;
    let empty = 0;
    const startM: number[] = [];
    for (let s = 1; s <= 400; s++) {
      const r = rollCast(s, creek, spin);
      expect(r.castM).toBeGreaterThanOrEqual(80);
      expect(r.castM).toBeLessThanOrEqual(100);
      const rp = retrieveParams(r, spin);
      const rt = new Retrieve(rp);
      playRetrieveLikeHuman(rt, (rp.lo + rp.hi) / 2);
      if (r.noBite) { empty++; expect(rt.state.done).toBe("shore"); continue; }
      if (rt.state.done === "bite") startM.push(rt.state.dist);
    }
    // Аккуратная проводка почти всегда доводит до поклёвки
    expect(startM.length).toBeGreaterThan((400 - empty) * 0.95);
    expect(empty).toBeGreaterThan(400 * 0.25);
    expect(empty).toBeLessThan(400 * 0.45);
    // Клюёт на любой дистанции: и далеко, и у самого берега
    expect(Math.max(...startM)).toBeGreaterThan(70);
    expect(Math.min(...startM)).toBeLessThan(15);
  });
  it("retrieve: too fast or standing still never gets a bite; replay is deterministic", () => {
    const spin = resolveLoadout({ ...STARTER_LOADOUT, rod: "spin_start", bait: "lure_spinner" });
    const creek = LOCATION_BY_ID.alder_creek!;
    let s = 1;
    while (rollCast(s, creek, spin).noBite) s++;
    const rp = retrieveParams(rollCast(s, creek, spin), spin);
    expect(simulateRetrieve(rp, [0]).done).toBe("shore");
    expect(simulateRetrieve(rp, []).done).toBe("timeout");
    const rt = new Retrieve(rp);
    const toggles: number[] = [];
    let pressed = false;
    while (!rt.state.done) { const want = rt.state.speed < 0.5; if (want !== pressed) { toggles.push(rt.state.t); pressed = want; } rt.step(pressed); }
    expect(simulateRetrieve(rp, toggles)).toEqual(rt.state);
  });
});

describe("breakage", () => {
  it("never breaks within the limit; odds grow with overload up to the cap", () => {
    expect(breakChance("reel", 10, 10)).toBe(0);
    expect(breakChance("reel", 5, 10)).toBe(0);
    expect(1 / breakChance("reel", 10.5, 10)).toBeGreaterThan(400);
    expect(1 / breakChance("reel", 10.5, 10)).toBeLessThan(500);
    expect(1 / breakChance("reel", 20, 10)).toBeCloseTo(95, 0);
    expect(breakChance("reel", 100, 10)).toBe(0.5);
    expect(breakChance("reel", 1000, 10)).toBe(0.5);
    // Удилище ломается вдвое реже и не чаще 1 из 4
    expect(breakChance("rod", 20, 10)).toBeCloseTo(breakChance("reel", 20, 10) / 2);
    expect(breakChance("rod", 1000, 10)).toBe(0.25);
  });
  it("starter and pearl gear never breaks or runs out", () => {
    for (const id of Object.values(STARTER_LOADOUT)) {
      const g = GEAR_BY_ID[id]!;
      expect(isBreakable(g), id).toBe(false);
      expect(isConsumable(g), id).toBe(false);
    }
    for (const g of GEAR.filter((x) => x.premium)) {
      expect(isBreakable(g), g.id).toBe(false);
      expect(isConsumable(g), g.id).toBe(false);
    }
    expect(packSize(GEAR_BY_ID.line_braid!)).toBe(ECON.spool);
    expect(packSize(GEAR_BY_ID.hook_mid!)).toBe(ECON.spool);
    expect(packSize(GEAR_BY_ID.reel_spin!)).toBe(1);
  });
  it("a weak reel on a huge fish breaks about every second fight, and the fight ends with it", () => {
    const loc = LOCATION_BY_ID.open_sea!;
    const weak = resolveLoadout({ rod: "sea_wolf", reel: "reel_spin", line: "line_sea800", hook: "hook_sea", bait: "lure_troll" });
    let broke = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const at = rollBreak({ noBite: false, fishId: "marlin", weightKg: 400, biteDelayMs: 0, fightSeed: i * 7919 + 1 }, weak);
      if (at) { broke++; expect(at.what).toBe("reel"); expect(at.ms % TICK_MS).toBe(0); }
    }
    expect(broke / N).toBeGreaterThan(0.45);
    expect(broke / N).toBeLessThan(0.55);
    const roll = { noBite: false, fishId: "marlin", weightKg: 400, biteDelayMs: 0, fightSeed: 1 };
    let seed = 1;
    while (!rollBreak({ ...roll, fightSeed: seed }, weak)) seed++;
    const p = fightParams({ ...roll, fightSeed: seed }, loc, weak);
    const f = new Fight(p);
    while (!f.state.done) f.step(f.state.tension < 0.5);
    expect(f.state.done).toBe("reel_broke");
    expect(f.state.t).toBe(p.breakAt!.ms);
  });
  it("gear of the location level is not dangerous; starter-level gear in the open sea is", () => {
    for (const loc of LOCATIONS) {
      const ref = bestReference(loc, 3)!;
      expect(gearRisk(loc, ref.gear), loc.id).not.toBe("danger");
      // Расходы на поломки у подходящей снасти малы: реже одной поломки на 2000 поклёвок
      expect(breakRisk(loc, ref.gear), loc.id).toBeLessThan(1 / 2000);
    }
    const sea = LOCATION_BY_ID.open_sea!;
    const weak = resolveLoadout({ rod: "sea_pier", reel: "reel_spin", line: "line_sea800", hook: "hook_sea", bait: "lure_troll" });
    expect(gearRisk(sea, weak)).toBe("danger");
    expect(gearRisk(LOCATION_BY_ID.reed_pond!, resolveLoadout(STARTER_LOADOUT))).toBe("safe");
    expect(referenceLoadouts(sea).length).toBeGreaterThan(0);
  });
});

describe("boats and repair", () => {
  it("six boat classes, each several times dearer than the last and dearer than any rod of its level", () => {
    expect(BOATS.map((b) => b.cls)).toEqual([1, 2, 3, 4, 5, 6]);
    for (let i = 1; i < BOATS.length; i++) {
      expect(BOATS[i]!.price / BOATS[i - 1]!.price).toBeGreaterThan(3);
      expect(BOATS[i]!.price / grossBetween(BOATS[i - 1]!.minLevel, BOATS[i]!.minLevel)).toBeCloseTo(ECON.share.boat, 1);
    }
    for (const b of BOATS) {
      const rods = RODS.filter((r) => !r.premium && r.minLevel <= b.minLevel);
      expect(b.price, b.id).toBeGreaterThan(Math.max(...rods.map((r) => r.price)));
      expect(rentPrice(b) / b.price).toBeCloseTo(ECON.rentShare, 1);
    }
  });
  it("a bigger boat replaces the smaller ones; every boat location has a boat that opens it", () => {
    expect(boatClass([])).toBe(0);
    expect(boatClass(["rod_hazel", "boat_inflatable"])).toBe(1);
    expect(boatClass(["boat_inflatable", "boat_sea"])).toBe(4);
    for (const loc of LOCATIONS.filter((l) => l.boat)) {
      const b = boatForClass(loc.boat!)!;
      expect(b, loc.id).toBeTruthy();
      // Лодку можно купить не позже, чем открывается локация
      expect(b.minLevel, loc.id).toBeLessThanOrEqual(loc.minLevel);
    }
    expect(LOCATION_BY_ID.reed_pond!.boat).toBeUndefined();
    expect(LOCATION_BY_ID.open_sea!.boat).toBe(4);
  });
  it("only coin rods are repaired, for half the price", () => {
    const rod = GEAR_BY_ID.rod_master!;
    expect(isRepairable(rod)).toBe(true);
    expect(repairPrice(rod)).toBe(roundPrice(rod.price * ECON.repairShare));
    expect(isRepairable(GEAR_BY_ID.reel_spin!)).toBe(false);
    expect(isRepairable(GEAR_BY_ID.rod_hazel!)).toBe(false);
    expect(isRepairable(GEAR_BY_ID.rod_heron!)).toBe(false);
  });
});

describe("сила заброса", () => {
  it("метка ходит 0→1→0 по кругу", async () => {
    const { castPowerAt, CAST_POWER } = await import("./fishing");
    const c = CAST_POWER.cycleMs;
    expect(castPowerAt(0)).toBe(0);
    expect(castPowerAt(c / 2)).toBe(1);
    expect(castPowerAt(c / 4)).toBeCloseTo(0.5);
    expect(castPowerAt((3 * c) / 4)).toBeCloseTo(0.5);
    expect(castPowerAt(c)).toBe(0);
    expect(castPowerAt(c * 1.5)).toBe(1);
  });
  it("дальность и пустые проводки зависят от силы", async () => {
    const { castMeters, castEmptyChance, SPIN_EMPTY_CHANCE } = await import("./fishing");
    expect(castMeters("spin", 0)).toBe(20);
    expect(castMeters("spin", 1)).toBe(100);
    expect(castMeters("sea", 1)).toBe(110);
    expect(castEmptyChance(1)).toBe(SPIN_EMPTY_CHANCE);
    expect(castEmptyChance(0)).toBeGreaterThan(castEmptyChance(0.5));
  });
  it("пустые забросы от потолка редкости и от проводки не складываются", async () => {
    const { emptyAfterCap, castEmptyChance, spawnChances, resolveLoadout, rollCast } = await import("./fishing");
    const { LOCATION_BY_ID } = await import("./data/locations");
    // Где шансы в сумме 1, всё как раньше
    expect(emptyAfterCap([{ fishId: "a", p: 1 }], 0.35)).toBeCloseTo(0.35);
    // Бездна на глубинный джиг: клевать некому в 40% забросов, проводка пустая в 35%. Клюёт в 60%, а не в 39%.
    const loc = LOCATION_BY_ID.the_abyss!;
    const gear = resolveLoadout({ rod: "sea_deep", reel: "reel_abyss", line: "line_02", hook: "hook_small", bait: "lure_deepjig" } as never);
    const ch = spawnChances(loc, gear);
    expect(ch.reduce((a, c) => a + c.p, 0)).toBeCloseTo(0.6);
    expect(0.6 * (1 - emptyAfterCap(ch, castEmptyChance(1)))).toBeCloseTo(0.6);
    let bites = 0;
    for (let s = 1; s <= 4000; s++) if (!rollCast(s, loc, gear, 1).noBite) bites++;
    expect(bites / 4000).toBeGreaterThan(0.55);
  });
});

describe("landing gear", () => {
  const net = GEAR_BY_ID["net_fold"] as Landing;
  const harpoon = GEAR_BY_ID["harp_hand"] as Landing;
  it("reaches only fish that fit by weight and water", () => {
    expect(landingReach(net, 2, "fresh")).toBe(1.5);
    expect(landingReach(net, 20, "fresh")).toBe(0);
    expect(landingReach(harpoon, 100, "fresh")).toBe(0);
    expect(landingReach(harpoon, 100, "sea")).toBe(5);
    expect(landingReach(undefined, 2, "fresh")).toBe(0);
  });
  it("never reaches further than the cap and the fight never starts closer than the minimum", () => {
    expect(landingReach({ ...harpoon, reachM: 50 }, 100, "sea")).toBe(LANDING_MAX_M);
    for (const g of GEAR.filter((x) => x.slot === "landing")) expect((g as Landing).reachM).toBeLessThanOrEqual(LANDING_MAX_M);
    for (const loc of LOCATIONS) {
      const roll = rollCast(11, loc, gear);
      if (!roll.noBite) expect(fightParams(roll, loc, gear, 1).startDistance).toBeGreaterThanOrEqual(MIN_FIGHT_M);
    }
  });
  it("lands the fish earlier in the fight", () => {
    const base = { seed: 7, weightKg: 1, power: 0.3, startDistance: 20, reelSpeed: 3, drag: 0.5, breakKg: 10, rodMaxKg: 10 };
    const run = (landAt: number) => {
      const f = new Fight({ ...base, landAt });
      let pressed = true;
      while (!f.state.done) { pressed = f.state.tension < 0.5 ? true : f.state.tension > 0.7 ? false : pressed; f.step(pressed); }
      return f.state;
    };
    const plain = run(0), withNet = run(3);
    expect(plain.done).toBe("landed");
    expect(withNet.done).toBe("landed");
    expect(withNet.t).toBeLessThan(plain.t);
  });
  it("is priced and sold for every item", () => {
    for (const g of GEAR.filter((x) => x.slot === "landing")) expect(g.price).toBeGreaterThan(0);
  });
});

describe("tonus", () => {
  it("high tonus lands fish faster, low tonus slower; 75 is neutral", async () => {
    const { LOCATION_BY_ID, referenceLoadouts, rollCast, fightParams, Fight, playLikeHuman, vigorEffect, tonusDrain, tonusNow, snackPrice, SNACKS } = await import("./index");
    const loc = LOCATION_BY_ID.reed_pond!;
    const gear = referenceLoadouts(loc)[0]!;
    const avg = (v?: number) => {
      let ms = 0, n = 0;
      for (let i = 0; i < 200; i++) {
        const roll = rollCast(i * 7919 + 3, loc, gear);
        if (roll.noBite) continue;
        const f = new Fight(fightParams(roll, loc, gear, undefined, v));
        playLikeHuman(f);
        ms += f.state.t; n++;
      }
      return ms / n;
    };
    expect(avg(0.75)).toBe(avg(undefined));
    expect(avg(1)).toBeLessThan(avg(0.75) * 0.92);
    expect(avg(0)).toBeGreaterThan(avg(0.75) * 1.3);
    expect(vigorEffect(undefined)).toEqual({ reel: 1, pull: 1 });
    // Крупная рыба отнимает больше тонуса за то же время
    expect(tonusDrain(20, 30_000)).toBeGreaterThan(tonusDrain(0.3, 30_000) * 2);
    expect(tonusNow(95, 3_600_000, 1)).toBe(100);
    // Еда дорожает вместе с доходом, энергетик дороже кофе, кофе дороже бутерброда
    for (const lv of [1, 50, 100]) {
      const p = SNACKS.map((s) => snackPrice(s, lv));
      expect(p[0]! < p[1]! && p[1]! < p[2]!).toBe(true);
    }
  });
});

describe("rarity caps", () => {
  it("no rare, epic or legendary fish takes more than its cap on any ordinary bait", () => {
    for (const loc of LOCATIONS) {
      for (const g of refLoadouts(loc)) {
        if (g.bait.trophy) continue;
        const ch = spawnChances(loc, g);
        const sum = ch.reduce((a, c) => a + c.p, 0);
        expect(sum, loc.id).toBeLessThanOrEqual(1 + 1e-9);
        for (const c of ch) expect(c.p, `${loc.id}:${g.bait.id}:${c.fishId}`).toBeLessThanOrEqual(RARITY_CAP[FISH_BY_ID[c.fishId]!.rarity]! + 1e-9);
      }
    }
  });
  it("rare fish never come as bycatch and a pearl trophy bait lifts the cap", () => {
    const corn = resolveLoadout({ ...STARTER_LOADOUT, bait: "bait_corn" });
    for (const c of spawnChances(pond, corn)) if (FISH_BY_ID[c.fishId]!.rarity >= 3) expect(corn.bait.attracts[c.fishId]).toBeGreaterThan(0);
    const gold = resolveLoadout({ ...STARTER_LOADOUT, bait: "bait_goldworm" });
    const plain = Math.max(...spawnChances(pond, resolveLoadout({ ...STARTER_LOADOUT, bait: "bait_pea" })).filter((c) => FISH_BY_ID[c.fishId]!.rarity === 3).map((c) => c.p), 0);
    expect(plain).toBeLessThanOrEqual(0.4 + 1e-9);
    for (const c of spawnChances(pond, gold)) if (FISH_BY_ID[c.fishId]!.rarity === 3) expect(c.p).toBeLessThanOrEqual(0.6 + 1e-9);
  });
});

describe("groundbait", () => {
  const delta = LOCATION_BY_ID.reed_delta!;
  const base = resolveLoadout({ rod: "rod_hazel", reel: "reel_simple", line: "line_02", hook: "hook_cat", bait: "bait_corn" });
  const p = (g: typeof base, id: string) => spawnChances(delta, g).find((c) => c.fishId === id)?.p ?? 0;
  it("a regional groundbait lifts its own rare fish and never beats the raised cap", () => {
    const chum = GEAR_BY_ID.chum_bigriver as Chum;
    const withChum = { ...base, chum };
    const epic = delta.spawns.map((s) => FISH_BY_ID[s.fishId]!).find((f) => f.rarity >= 3 && (base.bait.attracts[f.id] ?? 0) > 0)!;
    expect(chum.targets).toContain(epic.id);
    expect(p(withChum, epic.id)).toBeGreaterThanOrEqual(p(base, epic.id));
    for (const c of spawnChances(delta, withChum)) expect(c.p).toBeLessThanOrEqual(Math.min(1, RARITY_CAP[FISH_BY_ID[c.fishId]!.rarity]! * chum.capMul) + 1e-9);
    // Рыба не из списка наживки не появляется от прицельной прикормки
    for (const c of spawnChances(delta, withChum)) if (FISH_BY_ID[c.fishId]!.rarity >= 3) expect(base.bait.attracts[c.fishId]).toBeGreaterThan(0);
  });
  it("a pearl groundbait makes every fish of the location bite and come bigger", () => {
    const chum = GEAR_BY_ID.chum_royal as Chum;
    const withChum = { ...base, chum };
    expect(spawnChances(delta, withChum).filter((c) => c.p > 0).length).toBe(delta.spawns.length);
    let plain = 0, fed = 0, n = 0;
    for (let s = 1; s <= 4000; s++) {
      const a = rollCast(s, pond, gear), b = rollCast(s, pond, { ...gear, chum });
      if (!a.noBite && !b.noBite && a.fishId === b.fishId) { plain += a.weightKg; fed += b.weightKg; n++; }
    }
    expect(n).toBeGreaterThan(50);
    expect(fed).toBeGreaterThan(plain * 1.2);
  });
  it("every regional groundbait has fish and a price", () => {
    // Прикормка мастера только из мастерской: у неё нет цены и она на всю рыбу
    const chums = GEAR.filter((g) => g.slot === "chum" && !g.craftOnly) as Chum[];
    expect(chums.length).toBe(12);
    for (const c of chums) { expect(c.price).toBeGreaterThan(0); if (!c.premium) expect(c.targets!.length).toBeGreaterThan(0); }
  });
});
