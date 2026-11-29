import { FISH_BY_ID } from "./data/fish";
import { GEAR } from "./data/gear";
import { ECON, catchValue, incomePerHour, sellPrice, xpForCatch, xpPerHourTarget } from "./economy";
import { Fight, Retrieve, fightParams, isRetrieve, retrieveParams, rollCast, tackleProblem, type ResolvedGear } from "./fishing";
import type { Bait, Gear, Hook, Line, Location, Reel, Rod, RodKind } from "./types";

/**
 * Проверка баланса: расчётный бот ловит на локации снастью её уровня, и мы смотрим,
 * сколько монет и опыта выходит за час. Используется та же логика, что и в игре (rollCast, Fight).
 */

/** Время вокруг одного заброса, мс: замах, реакция на поклёвку, экран улова и новый заброс */
const CAST_MS = 750;
const REACTION_MS = 400;
const AFTER_CATCH_MS = 3500;
const AFTER_MISS_MS = 800;

/** Лучшая снасть за монеты, доступная на уровне локации. По комплекту на каждую подходящую наживку. */
export function referenceLoadouts(loc: Location, kind?: RodKind): ResolvedGear[] {
  const k: RodKind = kind ?? loc.refKind ?? (loc.water === "sea" ? "sea" : "float");
  const ok = (g: Gear) => !g.premium && g.minLevel <= loc.econLevel;
  const best = <T extends Gear>(slot: T["slot"], pred: (g: T) => boolean = () => true): T | undefined =>
    (GEAR.filter((g) => g.slot === slot && ok(g)) as T[]).filter(pred).sort((a, b) => b.minLevel - a.minLevel)[0];
  const rod = best<Rod>("rod", (r) => r.kind === k);
  const reel = best<Reel>("reel", (r) => r.kind === k);
  const hook = best<Hook>("hook");
  if (!rod || !reel || !hook) return [];
  // Леска подходит на любое удилище, и слишком прочная перекладывает рывки на удилище.
  // Разумный игрок берёт самую прочную, что не сильно сильнее удилища (не больше чем в 1,5 раза).
  const lines = (GEAR.filter((g) => g.slot === "line" && ok(g)) as Line[]).sort((a, b) => b.breakKg - a.breakKg);
  const line = lines.find((l) => l.breakKg <= rod.maxKg * 1.5) ?? lines[lines.length - 1];
  if (!line) return [];
  return (GEAR.filter((g) => g.slot === "bait" && ok(g) && g.tackle === k) as Bait[])
    .map((bait) => ({ rod, reel, line, hook, bait }))
    .filter((g) => !tackleProblem(g.rod, g.bait, loc, g.reel));
}

export interface HourStats {
  /** Сумма ценности улова за час (без привязки к монетам) */
  valuePerHour: number;
  coinsPerHour: number;
  xpPerHour: number;
  catchesPerHour: number;
  /** Доля поклёвок, закончившихся уловом */
  landRate: number;
}

/** Реакция живого игрока: решает по тому, что видел на шкале столько тиков назад */
export const HUMAN_LAG_TICKS = 3;
/** Бот как аккуратный игрок: тянет, пока натяжение ниже середины, но с задержкой реакции.
 *  Поэтому на крупной рыбе, где шкала летает, он тоже иногда рвёт леску или упускает рыбу. */
export function playLikeHuman(fight: Fight, lag = HUMAN_LAG_TICKS): void {
  const seen: number[] = [];
  while (!fight.state.done) {
    seen.push(fight.state.tension);
    const t = seen.length > lag ? seen[seen.length - 1 - lag]! : seen[0]!;
    fight.step(t < 0.5);
  }
}

/** Бот на проводке: жмёт, пока скорость ниже цели, видит шкалу с задержкой реакции */
export function playRetrieveLikeHuman(r: Retrieve, target: number, lag = HUMAN_LAG_TICKS): void {
  const seen: number[] = [];
  while (!r.state.done) {
    seen.push(r.state.speed);
    const v = seen.length > lag ? seen[seen.length - 1 - lag]! : seen[0]!;
    r.step(v < target);
  }
}

/** Бот: тянет, пока натяжение ниже середины шкалы, с задержкой реакции человека. */
export function simulateHour(loc: Location, gear: ResolvedGear, casts = 2500, seed = 1): HourStats {
  let ms = 0, value = 0, coins = 0, xp = 0, landed = 0, bites = 0;
  for (let i = 0; i < casts; i++) {
    // Сила заброса как у человека: целится в максимум, но отпускает чуть раньше или позже
    const power = 1 - Math.abs(((i * 0.6180339887) % 1) - 0.5) * 0.3;
    const roll = rollCast(seed * 100003 + i * 7919, loc, gear, power);
    let startM: number | undefined;
    if (isRetrieve(gear)) {
      // Проводка: бот держит скорость в середине зоны игры, с той же задержкой реакции
      const rp = retrieveParams(roll, gear);
      const rt = new Retrieve(rp);
      playRetrieveLikeHuman(rt, (rp.lo + rp.hi) / 2);
      ms += CAST_MS + rt.state.t;
      if (rt.state.done !== "bite") { ms += AFTER_MISS_MS; continue; }
      startM = rt.state.dist;
    } else {
      ms += CAST_MS + roll.biteDelayMs;
      if (roll.noBite) { ms += AFTER_MISS_MS; continue; }
    }
    bites++;
    const fight = new Fight(fightParams(roll, loc, gear, startM));
    playLikeHuman(fight);
    ms += REACTION_MS + fight.state.t + AFTER_CATCH_MS;
    if (fight.state.done !== "landed") continue;
    const fish = FISH_BY_ID[roll.fishId]!;
    landed++;
    value += catchValue(fish, roll.weightKg);
    coins += sellPrice(fish, roll.weightKg, loc.id);
    xp += xpForCatch(fish, roll.weightKg, loc.id);
  }
  const hours = ms / 3_600_000;
  return {
    valuePerHour: value / hours, coinsPerHour: coins / hours, xpPerHour: xp / hours,
    catchesPerHour: landed / hours, landRate: bites ? landed / bites : 0
  };
}

/** Лучший из расчётных комплектов: по нему калибруется локация */
export function bestReference(loc: Location, seed = 1): { gear: ResolvedGear; stats: HourStats } | null {
  let top: { gear: ResolvedGear; stats: HourStats } | null = null;
  for (const gear of referenceLoadouts(loc)) {
    const stats = simulateHour(loc, gear, 2500, seed);
    if (!top || stats.valuePerHour > top.stats.valuePerHour) top = { gear, stats };
  }
  return top;
}

/** Цели локации: монеты от улова и опыт за час для живого игрока */
export function locationTargets(loc: Location) {
  return { coins: ECON.fishShare * incomePerHour(loc.econLevel), xp: xpPerHourTarget(loc.econLevel) };
}
