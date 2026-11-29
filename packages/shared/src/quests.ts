import { referenceLoadouts } from "./balance";
import { BOAT_BY_ID } from "./data/boats";
import { FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { LOCATIONS, LOCATION_BY_ID, REGIONS } from "./data/locations";
import { ECON, incomePerHour, roundPrice } from "./economy";
import { spawnChances } from "./fishing";
import type { RodKind, Text } from "./types";

/**
 * Задания. У каждого края свой список, задание видно с его уровня (выше уровня игрока не показываем).
 * Цель задания одна. Прогресс копится от событий (поймал, продал, бросил прикормку, съел...) с того момента,
 * как задание стало видно игроку. Цели «иметь снасть» и «собрать виды» проверяются по текущему состоянию.
 */

/** Системы игры, которых ещё нет: задания на них лежат в данных, но скрыты, пока система не включена */
export type QuestFeature = "buildings" | "crafting" | "orders";
/** Включённые системы. Когда появятся постройки (рестораны, коптильни...), добавить сюда "buildings". */
export const QUEST_FEATURES: ReadonlySet<QuestFeature> = new Set<QuestFeature>(["crafting", "orders"]);

/** Фильтр улова: какая рыба, где, какой редкости и веса, на какую снасть */
export interface CatchFilter {
  fish?: string[];
  loc?: string[];
  region?: string;
  /** Редкость не ниже */
  rarity?: number;
  /** Вес не меньше, кг */
  minKg?: number;
  /** Вид удилища, на которое поймана рыба */
  tackle?: RodKind;
}

export type QuestGoal =
  /** Поймать n рыб под фильтр */
  | ({ kind: "catch"; n: number } & CatchFilter)
  /** Поймать в сумме kg килограммов под фильтр */
  | ({ kind: "weight"; kg: number } & CatchFilter)
  /** Собрать n разных видов (за всё время): в крае, на водоёме или вообще */
  | { kind: "species"; n: number; region?: string; loc?: string }
  /** Порыбачить на водоёме: приехать туда */
  | { kind: "visit"; loc: string }
  /** Иметь снасть или лодку (купленную когда угодно) */
  | { kind: "own"; items: string[] }
  /** Заработать продажей улова, пойманного в крае */
  | { kind: "earn"; coins: number; region?: string }
  /** Бросить прикормку n раз (в крае) */
  | { kind: "chum"; n: number; region?: string }
  /** Съесть или выпить n раз (тонус) */
  | { kind: "eat"; n: number }
  /** Отпустить n рыб */
  | { kind: "release"; n: number }
  /** Поучаствовать в n турнирах */
  | { kind: "tournament"; n: number }
  /** Починить удилище n раз */
  | { kind: "repair"; n: number }
  /** Будущие системы: постройки (рестораны, коптильни...), мастерская, доска заказов */
  | { kind: "build"; n: number; building?: string; feature: "buildings" }
  | { kind: "craft"; n: number; feature: "crafting" }
  | { kind: "butcher"; n: number; feature: "crafting" }
  | { kind: "order"; n: number; feature: "orders" };

export type QuestKind = QuestGoal["kind"];

/** Награда. exclusive: снасть, которую нельзя купить (появятся позже, сейчас в заданиях не используется) */
export interface QuestReward {
  coins: number;
  pearls: number;
  items?: Record<string, number>;
  exclusive?: string;
}

/** Сложность: 1 лёгкое, 2 среднее, 3 сложное, 4 легендарное */
export type QuestTier = 1 | 2 | 3 | 4;

export interface Quest {
  id: string;
  region: string;
  /** С какого уровня видно */
  level: number;
  title: Text;
  goal: QuestGoal;
  reward: QuestReward;
  tier: QuestTier;
  /** Сколько часов игры примерно уйдёт на задание (оценка, по ней считается награда) */
  hours: number;
  /** Куда ведёт кнопка «Перейти»: водоём; без него открывается край */
  loc?: string;
}

/** Событие, которое двигает задания */
export type QuestEvent =
  | { type: "catch"; fishId: string; locationId: string; kg: number; tackle: RodKind }
  | { type: "sell"; coins: number; locationId: string }
  | { type: "visit"; locationId: string }
  | { type: "chum"; locationId: string }
  | { type: "eat" } | { type: "release" } | { type: "tournament" } | { type: "repair" }
  | { type: "build"; building: string } | { type: "craft" } | { type: "butcher" } | { type: "order" };

/** Сколько нужно для выполнения */
export function questTarget(g: QuestGoal): number {
  switch (g.kind) {
    case "weight": return g.kg;
    case "earn": return g.coins;
    case "visit": return 1;
    case "own": return g.items.length;
    default: return g.n;
  }
}

/** Цель копится от событий (иначе считается по состоянию игрока) */
export function isCounterGoal(g: QuestGoal): boolean {
  return g.kind !== "species" && g.kind !== "own";
}

function regionOf(locationId: string): string | undefined {
  return LOCATION_BY_ID[locationId]?.regionId;
}

export function catchMatches(f: CatchFilter, e: { fishId: string; locationId: string; kg: number; tackle?: RodKind }): boolean {
  if (f.fish && !f.fish.includes(e.fishId)) return false;
  if (f.loc && !f.loc.includes(e.locationId)) return false;
  if (f.region && regionOf(e.locationId) !== f.region) return false;
  if (f.rarity && (FISH_BY_ID[e.fishId]?.rarity ?? 0) < f.rarity) return false;
  if (f.minKg && e.kg < f.minKg) return false;
  if (f.tackle && e.tackle !== f.tackle) return false;
  return true;
}

/** На сколько событие продвигает задание (0: не про него) */
export function questIncrement(g: QuestGoal, e: QuestEvent): number {
  switch (g.kind) {
    case "catch": return e.type === "catch" && catchMatches(g, e) ? 1 : 0;
    case "weight": return e.type === "catch" && catchMatches(g, e) ? e.kg : 0;
    case "visit": return e.type === "visit" && e.locationId === g.loc ? 1 : 0;
    case "earn": return e.type === "sell" && (!g.region || regionOf(e.locationId) === g.region) ? e.coins : 0;
    case "chum": return e.type === "chum" && (!g.region || regionOf(e.locationId) === g.region) ? 1 : 0;
    case "build": return e.type === "build" && (!g.building || g.building === e.building) ? 1 : 0;
    case "eat": case "release": case "tournament": case "repair": case "craft": case "butcher": case "order":
      return e.type === g.kind ? 1 : 0;
    default: return 0;
  }
}

/** Что нужно знать об игроке, чтобы посчитать прогресс */
export interface QuestContext {
  /** Накопленное по заданиям-счётчикам */
  counters: Record<string, number>;
  /** Трофеи: какие виды пойманы и где */
  trophies: Record<string, { locations: string[] }>;
  /** Всё, что игрок когда-либо покупал (снасти и лодки) */
  owned: ReadonlySet<string>;
  /** Где игрок сейчас: «порыбачить на водоёме» засчитывается и тому, кто уже там */
  locationId: string;
}

/** Прогресс задания, не больше цели */
export function questProgress(q: Quest, ctx: QuestContext): number {
  const g = q.goal;
  const target = questTarget(g);
  let p: number;
  if (g.kind === "species") {
    p = Object.entries(ctx.trophies).filter(([fishId, tr]) =>
      FISH_BY_ID[fishId] && (g.loc ? tr.locations.includes(g.loc) : !g.region || tr.locations.some((l) => regionOf(l) === g.region))).length;
  } else if (g.kind === "own") {
    p = g.items.filter((id) => ctx.owned.has(id)).length;
  } else if (g.kind === "visit") {
    p = ctx.counters[q.id] || ctx.locationId === g.loc || Object.values(ctx.trophies).some((tr) => tr.locations.includes(g.loc)) ? 1 : 0;
  } else {
    p = ctx.counters[q.id] ?? 0;
  }
  return Math.min(target, p);
}

export function questDone(q: Quest, ctx: QuestContext): boolean {
  return questProgress(q, ctx) >= questTarget(q.goal);
}

export function questFeature(g: QuestGoal): QuestFeature | undefined {
  return "feature" in g ? g.feature : undefined;
}

/** Задание доступно в игре: его система включена */
export function questEnabled(q: Quest): boolean {
  const f = questFeature(q.goal);
  return !f || QUEST_FEATURES.has(f);
}

/** Задание видно игроку этого уровня */
export function questVisible(q: Quest, level: number): boolean {
  return level >= q.level && questEnabled(q);
}

/* ------------------------------------------------------------------ */
/* Оценка трудности и награда                                          */
/* ------------------------------------------------------------------ */

/**
 * Настройки наград. Монеты: доля дохода за те часы, что игрок потратит на задание (сама ловля при этом
 * тоже приносит деньги, так что задание это прибавка, а не замена дохода). Жемчуг только за сложные.
 */
export const QUEST_ECON = {
  /** Живой игрок вытаскивает столько рыб в час (бот около 70, человек медленнее и ошибается) */
  catchesPerHour: 45,
  /**
   * Награда в монетах: доля часового дохода на уровне задания, умноженная на часы в степени coinPower.
   * Часы разных заданий перекрываются (одна рыба двигает сразу несколько заданий), поэтому награда растёт
   * медленнее часов. Бюджет: все задания до уровня дают около десятой части того, что игрок заработал ловлей.
   */
  coinShare: 0.09,
  coinPower: 0.6,
  /** Даже самое короткое задание стоит не меньше стольких часов дохода */
  minHours: 0.15,
  /** Границы сложности в часах: до 0,75 лёгкое, до 3 среднее, до 10 сложное, дальше легендарное */
  tierHours: [0.75, 3, 10] as const,
  /** Жемчуг за сложное и легендарное: база плюс за каждый час, но не больше потолка */
  pearls: { 3: { base: 3, perHour: 0.8 }, 4: { base: 6, perHour: 0.9 } } as Record<number, { base: number; perHour: number }>,
  pearlCap: 60,
  /** Награда считается не больше чем за столько часов: дальше задание просто почётное */
  maxRewardHours: 30
};

/** Во сколько раз дольше ловить рыбу этой редкости: редкую и крупную чаще упускают */
const LAND_FACTOR: Record<number, number> = { 4: 1.5, 5: 2.5 };

/** Доля улова, которая тяжелее kg (вес рыбы распределён как min + span * u^2.4) */
export function shareHeavier(fishId: string, kg: number): number {
  const f = FISH_BY_ID[fishId];
  if (!f) return 0;
  const q = (kg - f.minKg) / (f.maxKg - f.minKg);
  if (q <= 0) return 1;
  if (q >= 1) return 0;
  return 1 - Math.pow(q, 1 / 2.4);
}

/** Средний вес улова этой рыбы, кг */
function meanKg(fishId: string): number {
  const f = FISH_BY_ID[fishId]!;
  return f.minKg + (f.maxKg - f.minKg) / 3.4;
}

/** Снасти, которыми разумно ловить на водоёме */
function kindsFor(locId: string): RodKind[] {
  return LOCATION_BY_ID[locId]!.water === "sea" ? ["sea"] : ["float", "spin"];
}

const chanceCache = new Map<string, Record<string, number>>();
/** Лучший шанс поклёвки каждой рыбы на водоёме: игрок подбирает наживку под цель */
function bestChances(locId: string, level = 0): Record<string, number> {
  const key = `${locId}:${level}`;
  const hit = chanceCache.get(key);
  if (hit) return hit;
  // Снасть по уровню задания: к нему игрок уже может купить то, чего не было на уровне водоёма
  const base = LOCATION_BY_ID[locId]!;
  const loc = { ...base, econLevel: Math.max(base.econLevel, level) };
  const best: Record<string, number> = {};
  for (const kind of kindsFor(locId)) {
    for (const gear of referenceLoadouts(loc, kind)) {
      for (const c of spawnChances(loc, gear)) best[c.fishId] = Math.max(best[c.fishId] ?? 0, c.p);
    }
  }
  chanceCache.set(key, best);
  return best;
}

/** Водоёмы под фильтр */
function locsFor(f: { loc?: string[]; region?: string }): string[] {
  if (f.loc) return f.loc;
  return LOCATIONS.filter((l) => !f.region || l.regionId === f.region).map((l) => l.id);
}

/** Сколько подходящих рыб в час можно поймать на лучшем водоёме под фильтр, и средний вес такой рыбы */
function catchRate(f: CatchFilter, level: number): { perHour: number; kg: number } {
  let top = { perHour: 0, kg: 0 };
  for (const locId of locsFor(f)) {
    const ch = bestChances(locId, level);
    const loc = LOCATION_BY_ID[locId]!;
    if (f.tackle && !kindsFor(locId).includes(f.tackle)) continue;
    // Когда цель «любая рыба», игрок ловит на свою лучшую наживку, а не на каждую рыбу отдельно
    const anyFish = !f.fish && !f.rarity && !f.minKg;
    let p = 0, kg = 0;
    for (const sp of loc.spawns) {
      const fish = FISH_BY_ID[sp.fishId]!;
      if (f.fish && !f.fish.includes(fish.id)) continue;
      if (f.rarity && fish.rarity < f.rarity) continue;
      const total = loc.spawns.reduce((a, s) => a + s.weight, 0);
      const base = anyFish ? sp.weight / total : (ch[fish.id] ?? 0);
      const heavy = f.minKg ? shareHeavier(fish.id, f.minKg) : 1;
      // Крупную редкую рыбу ещё надо вытащить: часть боёв проигрывается
      const land = LAND_FACTOR[fish.rarity] ?? 1;
      p += (base * heavy) / land;
      kg += base * heavy * (f.minKg ? Math.max(f.minKg, meanKg(fish.id)) : meanKg(fish.id));
    }
    // Прицельная ловля одного вида не складывается из шансов на разные наживки: берём их сумму, но не больше 1
    p = Math.min(1, p);
    const perHour = QUEST_ECON.catchesPerHour * p;
    if (perHour > top.perHour) top = { perHour, kg: p > 0 ? kg / p : 0 };
  }
  return top;
}

/** Часы на то, чтобы собрать все указанные виды: ждём самую редкую, остальные попадутся по дороге */
function collectHours(fishIds: string[], locs: string[], level: number): number {
  const times = fishIds.map((fid) => {
    let best = 0;
    for (const l of locs) best = Math.max(best, bestChances(l, level)[fid] ?? 0);
    return best > 0 ? (LAND_FACTOR[FISH_BY_ID[fid]!.rarity] ?? 1) / (QUEST_ECON.catchesPerHour * best) : Infinity;
  }).sort((a, b) => b - a);
  // Самая редкая целиком, вторая наполовину, остальные понемногу: это поиски разных наживок и мест
  return (times[0] ?? 0) + (times[1] ?? 0) * 0.5 + times.slice(2).reduce((a, x) => a + x * 0.15, 0) + fishIds.length * 0.05;
}

/** Все виды под фильтр края или водоёма */
export function speciesPool(g: { region?: string; loc?: string }): string[] {
  const locs = g.loc ? [g.loc] : locsFor({ region: g.region });
  return [...new Set(locs.flatMap((l) => LOCATION_BY_ID[l]!.spawns.map((s) => s.fishId)))];
}

/** Цена в монетах (снасти и лодки), для оценки «купить» и стоимости предметов в награде */
export function itemCoinValue(id: string): number {
  const b = BOAT_BY_ID[id];
  if (b) return b.price;
  const g = GEAR_BY_ID[id];
  if (!g) return 0;
  return g.premium ? 0 : g.price;
}

/** Уровень, на котором игрок примерно выполняет задание (для пересчёта часов в монеты) */
export function questEffortHours(goal: QuestGoal, level: number): number {
  const income = incomePerHour(level) * ECON.fishShare * ECON.humanEfficiency;
  switch (goal.kind) {
    case "catch": { const r = catchRate(goal, level); return r.perHour > 0 ? goal.n / r.perHour : Infinity; }
    case "weight": { const r = catchRate(goal, level); return r.perHour > 0 && r.kg > 0 ? goal.kg / (r.perHour * r.kg) : Infinity; }
    case "species": {
      const pool = speciesPool(goal);
      if (goal.n > pool.length) return Infinity;
      const locs = goal.loc ? [goal.loc] : locsFor({ region: goal.region });
      // Нужно n видов из пула: берём n самых доступных
      const easiest = pool.map((fid) => ({ fid, p: Math.max(...locs.map((l) => bestChances(l, level)[fid] ?? 0)) }))
        .sort((a, b) => b.p - a.p).slice(0, goal.n).map((x) => x.fid);
      return collectHours(easiest, locs, level);
    }
    case "visit": return 0.25;
    // Купить: столько, сколько стоит вещь, но засчитываем лишь малую долю (игрок покупает её и без задания)
    case "own": return Math.max(0.3, (goal.items.reduce((a, id) => a + itemCoinValue(id), 0) / income) * 0.15);
    case "earn": return goal.coins / income;
    case "chum": return goal.n * 0.6;
    case "eat": return goal.n * 0.15;
    case "release": return goal.n / QUEST_ECON.catchesPerHour + 0.2;
    case "tournament": return goal.n * 0.75;
    case "repair": return goal.n * 0.5;
    case "build": return goal.n * 3;
    case "craft": return goal.n * 0.5;
    case "butcher": return goal.n * 0.1;
    case "order": return goal.n * 0.3;
  }
}

export function tierFor(hours: number): QuestTier {
  const [a, b, c] = QUEST_ECON.tierHours;
  return hours < a ? 1 : hours < b ? 2 : hours < c ? 3 : 4;
}

/** Награда по часам работы и уровню: монеты всегда, жемчуг за сложные и легендарные */
export function questRewardFor(hours: number, level: number, tier: QuestTier): QuestReward {
  const h = Math.min(QUEST_ECON.maxRewardHours, Math.max(QUEST_ECON.minHours, hours));
  const coins = roundPrice(incomePerHour(level) * Math.pow(h, QUEST_ECON.coinPower) * QUEST_ECON.coinShare);
  const pr = QUEST_ECON.pearls[tier];
  const pearls = pr ? Math.min(QUEST_ECON.pearlCap, Math.round(pr.base + pr.perHour * h)) : 0;
  return { coins, pearls };
}

/** Описание задания из данных (без награды): её посчитает buildQuest */
export interface QuestDraft {
  id: string;
  region: string;
  level: number;
  title: Text;
  goal: QuestGoal;
  /** Множитель награды для особых заданий (по умолчанию 1) */
  bonus?: number;
  /** Предметы сверх монет: их цена вычитается из монет награды */
  items?: Record<string, number>;
  exclusive?: string;
  loc?: string;
}

/** Куда ведёт кнопка «Перейти»: единственный водоём цели */
function goTarget(g: QuestGoal): string | undefined {
  if ("loc" in g && typeof g.loc === "string") return g.loc;
  if ("loc" in g && Array.isArray(g.loc) && g.loc.length === 1) return g.loc[0];
  return undefined;
}

export function buildQuest(d: QuestDraft): Quest {
  const hours = Math.round(questEffortHours(d.goal, d.level) * 100) / 100;
  const tier = tierFor(hours);
  const base = questRewardFor(hours * (d.bonus ?? 1), d.level, tier);
  const itemsValue = Object.entries(d.items ?? {}).reduce((a, [id, n]) => a + itemCoinValue(id) * n, 0);
  // Поездка на новый водоём окупает хотя бы две путёвки
  const fee = d.goal.kind === "visit" ? (LOCATION_BY_ID[d.goal.loc]?.dailyFee ?? 0) * 2 : 0;
  const reward: QuestReward = {
    coins: Math.max(fee, roundPrice(Math.max(base.coins * 0.3, base.coins - itemsValue))),
    pearls: base.pearls,
    ...(d.items ? { items: d.items } : {}),
    ...(d.exclusive ? { exclusive: d.exclusive } : {})
  };
  const loc = d.loc ?? goTarget(d.goal);
  return { id: d.id, region: d.region, level: d.level, title: d.title, goal: d.goal, reward, tier, hours, ...(loc ? { loc } : {}) };
}

export const REGION_IDS = REGIONS.map((r) => r.id);
