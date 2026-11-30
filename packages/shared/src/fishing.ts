import { FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { breakChance, isBreakable } from "./economy";
import { rng, pickWeighted } from "./rng";
import { vigorEffect } from "./tonus";
import { karmaCapMul, karmaWeightMul } from "./karma";
import { SLOTS, type Bait, type Chum, type Hook, type Landing, type Line, type Loadout, type Water, type Location, type Reel, type Rod, type Slot } from "./types";

/**
 * Подходит ли снасть: приманка должна быть для этого вида удилища, а удилище для этой воды.
 * Морское удилище ловит только в море, поплавочное и спиннинг только в пресной воде.
 */
export type TackleProblem = "bait_mismatch" | "water_mismatch" | "reel_mismatch";
/** Удилище должно подходить к воде, а катушка и наживка к удилищу: морская катушка только на морское и т. д. */
export function tackleProblem(rod: Rod, bait: Bait, loc: Location, reel?: Reel): TackleProblem | null {
  if ((rod.kind === "sea") !== (loc.water === "sea")) return "water_mismatch";
  if (reel && reel.kind !== rod.kind) return "reel_mismatch";
  if (bait.tackle !== rod.kind) return "bait_mismatch";
  return null;
}

export interface ResolvedGear {
  rod: Rod;
  reel: Reel;
  line: Line;
  hook: Hook;
  bait: Bait;
  landing?: Landing;
  chum?: Chum;
}

/**
 * У искусственной приманки свой крючок: отдельный крючок из снаряжения с ней не участвует.
 * Он не ограничивает вес рыбы и не теряется, удержит ли снасть, решают леска, катушка и удилище.
 */
export const LURE_HOOK: Hook = { id: "hook_lure", slot: "hook", name: { ru: "Крючок приманки", en: "Lure hook" }, price: 0, premium: true, minLevel: 1, minKg: 0, maxKg: 1e9 };

/** Слоты, которые участвуют в ловле: с приманкой крючок не нужен */
export function activeSlots(l: Loadout): Slot[] {
  const b = GEAR_BY_ID[l.bait];
  return b?.slot === "bait" && b.lure ? SLOTS.filter((s) => s !== "hook") : [...SLOTS];
}

export function resolveLoadout(l: Loadout): ResolvedGear {
  const get = <T>(id: string, slot: string): T => {
    const g = GEAR_BY_ID[id];
    if (!g || g.slot !== slot) throw new Error(`bad_gear:${slot}`);
    return g as unknown as T;
  };
  return {
    rod: get<Rod>(l.rod, "rod"),
    reel: get<Reel>(l.reel, "reel"),
    line: get<Line>(l.line, "line"),
    hook: GEAR_BY_ID[l.bait]?.slot === "bait" && (GEAR_BY_ID[l.bait] as Bait).lure ? LURE_HOOK : get<Hook>(l.hook, "hook"),
    bait: get<Bait>(l.bait, "bait"),
    landing: l.landing && GEAR_BY_ID[l.landing]?.slot === "landing" ? (GEAR_BY_ID[l.landing] as Landing) : undefined,
    chum: l.chum && GEAR_BY_ID[l.chum]?.slot === "chum" ? (GEAR_BY_ID[l.chum] as Chum) : undefined
  };
}

/** Время на подсечку после поклёвки, мс */
export const HOOK_WINDOW_MS = 1200;
/** Минимальная реакция человека, мс: быстрее считаем ботом/угадыванием */
export const MIN_REACTION_MS = 120;

/** Сколько длится проводка спиннингом от заброса до берега, мс */
export function spinRetrieveMs(loc: Location): number {
  return Math.round(6000 + loc.castDistance * 150);
}

/** Доля пустых проводок у спиннинга: хищник берёт не на каждом забросе */
export const SPIN_EMPTY_CHANCE = 0.35;

/** Сила заброса приманкой: шкала ходит 0→1→0, пока кнопку держат. Полный круг туда и обратно, мс */
export const CAST_POWER = { minM: 20, spinMaxM: 100, seaMaxM: 110, cycleMs: 2400 };

export function castPowerClamp(power: unknown): number {
  const n = typeof power === "number" && Number.isFinite(power) ? power : 1;
  return Math.min(1, Math.max(0, n));
}

/** На сколько метров улетит приманка при этой силе заброса */
export function castMeters(kind: string, power: number): number {
  const max = kind === "sea" ? CAST_POWER.seaMaxM : CAST_POWER.spinMaxM;
  return Math.round(CAST_POWER.minM + (max - CAST_POWER.minM) * castPowerClamp(power));
}

/** Сила по времени удержания кнопки: туда и обратно, по кругу */
export function castPowerAt(heldMs: number): number {
  const half = CAST_POWER.cycleMs / 2;
  const t = Math.max(0, heldMs) % CAST_POWER.cycleMs;
  return t < half ? t / half : 2 - t / half;
}

/** Чем короче заброс, тем меньше воды облавливает приманка и тем чаще проводка пустая */
export function castEmptyChance(power: number): number {
  return SPIN_EMPTY_CHANCE + 0.4 * Math.pow(1 - castPowerClamp(power), 1.5);
}

/**
 * Активная проводка: приманка на спиннинге или морском удилище. Заброс далеко, приманку ведут к берегу,
 * рыба берёт только играющую приманку (скорость в зоне lo..hi) и может клюнуть на любой дистанции.
 */
export function isRetrieve(gear: Pick<ResolvedGear, "rod" | "bait">): boolean {
  return Boolean(gear.bait.lure) && gear.rod.kind !== "float";
}

/** Зона скорости, в которой приманка играет. Блесны прощают, воблеры капризнее, тяжёлые морские медленнее. */
export function retrieveZone(bait: Bait): { lo: number; hi: number } {
  const id = bait.id;
  if (bait.tackle === "sea") return /troll/.test(id) ? { lo: 0.4, hi: 0.72 } : { lo: 0.18, hi: 0.46 };
  if (/wobbler|jerk|crank|popper|minnow/.test(id)) return { lo: 0.36, hi: 0.64 };
  return { lo: 0.28, hi: 0.72 };
}

/** Проводка: разгон и торможение шкалы в секунду, метров в секунду на единицу скорости катушки, предел по времени */
export const RETRIEVE = { accel: 1.4, decel: 1.1, mps: 3, maxMs: 120_000 };

export interface RetrieveParams {
  castM: number;
  reelSpeed: number;
  lo: number;
  hi: number;
  /** Сколько миллисекунд игры приманки нужно до поклёвки; null: поклёвки не будет */
  biteGoodMs: number | null;
}

export interface RetrieveState { t: number; speed: number; dist: number; good: number; done: "bite" | "shore" | "timeout" | null }

/** Пошаговая модель проводки: клиент гоняет её вживую, сервер повторяет по журналу нажатий */
export class Retrieve {
  readonly p: RetrieveParams;
  state: RetrieveState;
  constructor(p: RetrieveParams) { this.p = p; this.state = { t: 0, speed: 0, dist: p.castM, good: 0, done: null }; }
  step(pressed: boolean): RetrieveState {
    const s = this.state;
    if (s.done) return s;
    const dt = TICK_MS / 1000;
    s.speed = Math.min(1, Math.max(0, s.speed + (pressed ? RETRIEVE.accel : -RETRIEVE.decel) * dt));
    s.dist = Math.max(0, s.dist - s.speed * this.p.reelSpeed * RETRIEVE.mps * dt);
    if (s.speed >= this.p.lo && s.speed <= this.p.hi) s.good += TICK_MS;
    s.t += TICK_MS;
    if (this.p.biteGoodMs !== null && s.good >= this.p.biteGoodMs && s.dist > 0) s.done = "bite";
    else if (s.dist <= 0) s.done = "shore";
    else if (s.t >= RETRIEVE.maxMs) s.done = "timeout";
    return s;
  }
}

export function retrieveParams(roll: CastRoll, gear: ResolvedGear): RetrieveParams {
  const z = retrieveZone(gear.bait);
  return { castM: roll.castM ?? 0, reelSpeed: gear.reel.reelSpeed, lo: z.lo, hi: z.hi, biteGoodMs: roll.noBite ? null : roll.biteDelayMs };
}

/** Сервер: прогоняем проводку по журналу нажатий до конца или до момента untilMs */
export function simulateRetrieve(p: RetrieveParams, toggles: number[], untilMs = RETRIEVE.maxMs): RetrieveState {
  const r = new Retrieve(p);
  const cur = { i: 0 };
  while (!r.state.done && r.state.t < untilMs) r.step(pressedAt(toggles, r.state.t, cur));
  return r.state;
}

export interface CastRoll {
  /** Поклёвки не будет: пустая проводка спиннингом или рыба здесь на эту приманку не берёт */
  noBite: boolean;
  fishId: string;
  weightKg: number;
  /** Когда клюнет, а если поклёвки нет, то когда заброс заканчивается впустую.
   *  При проводке приманкой: сколько миллисекунд приманка должна поиграть до поклёвки. */
  biteDelayMs: number;
  /** Проводка приманкой: на сколько метров заброс */
  castM?: number;
  fightSeed: number;
}

/** Обычная и необычная рыба изредка берёт и на нелюбимую наживку: во столько раз реже своей обычной частоты.
 *  Редкая, эпическая и легендарная клюют только на свою наживку. */
export const BYCATCH = 0.06;
/**
 * Потолок шанса по редкости: какую долю поклёвок может занять одна рыба. Индекс = редкость (1..5).
 * Обычную и необычную не ограничиваем. Иначе редкую рыбу на «её» наживку ловили бы каждым забросом.
 */
export const RARITY_CAP = [1, 1, 1, 0.4, 0.2, 0.08];

export interface SpawnChance { fishId: string; p: number }

/** С прикормкой на всю рыбу берёт и та, которой наживка не по вкусу: с таким множителем вместо нуля */
export const CHUM_ANY_BAIT = 0.5;

/** Работает ли прикормка на эту рыбу */
export function chumHits(chum: Chum | undefined, fishId: string): boolean {
  return !!chum && (!chum.targets || chum.targets.includes(fishId));
}

/** Во сколько раз крупнее берёт рыба: старшее из трофейной наживки и прикормки, если та работает на эту рыбу */
export function sizeBoost(gear: ResolvedGear, fishId: string): number {
  return Math.max(gear.bait.trophy ?? 1, chumHits(gear.chum, fishId) ? gear.chum!.trophy : 1);
}

/**
 * Шансы поклёвки каждой рыбы локации на этой снасти. В сумме 1, либо меньше: тогда остаток это пустые забросы
 * (так бывает, когда клюёт только редкая рыба и вся она упёрлась в потолок). Пусто, если клевать некому.
 * Наживка главный рычаг, но не единственный: нелюбимая наживка даёт редкий прилов, а доля редкой,
 * эпической и легендарной рыбы ограничена потолком. Трофейная наживка поднимает потолок.
 */
export function spawnChances(loc: Location, gear: ResolvedGear, luck = 0): SpawnChance[] {
  const chum = gear.chum;
  // Прикормка на всю рыбу собирает к месту всех, даже если наживка никому не по вкусу
  const anyBait = !!chum && !chum.targets;
  // Наживка, которую здесь не ест никто, не ловит ничего: прилов бывает только рядом с настоящей поклёвкой
  if (!anyBait && !loc.spawns.some((s) => (gear.bait.attracts[s.fishId] ?? 0) > 0)) return [];
  const rows = loc.spawns.map((s) => {
    const f = FISH_BY_ID[s.fishId];
    if (!f) return { fishId: s.fishId, w: 0, cap: 1, common: false };
    // Прилов это мелочь: рыба, способная сломать удилище или катушку, на чужую наживку не берёт
    const small = f.rarity <= 2 && f.maxKg <= Math.min(gear.rod.maxKg, gear.reel.maxKg);
    const hit = chumHits(chum, s.fishId);
    // Своя прикормка поднимает частоту: прицельная всей своей рыбе, общая только редкой и выше
    const chumMul = hit && (chum!.targets || f.rarity >= 3) ? chum!.boost : 1;
    const baitMul = (gear.bait.attracts[s.fishId] ?? (anyBait ? CHUM_ANY_BAIT : small ? BYCATCH : 0)) * chumMul;
    // Заметная леска отпугивает осторожную редкую рыбу
    const shy = 1 - gear.line.visibility * 0.12 * (f.rarity - 1);
    // Крючок слишком мал для этой рыбы
    const hookFit = f.minKg > gear.hook.maxKg ? 0.1 : 1;
    // Карма (удача) поднимает частоту редкой рыбы и немного её потолок, но не выше трофейной наживки и прикормки
    const cap = Math.min(1, (RARITY_CAP[Math.min(5, Math.max(1, f.rarity))] ?? 1) * Math.max(gear.bait.trophy ?? 1, hit ? chum!.capMul : 1, karmaCapMul(f.rarity, luck)));
    return { fishId: s.fishId, w: s.weight * baitMul * Math.max(0.2, shy) * hookFit * karmaWeightMul(f.rarity, luck), cap, common: f.rarity <= 2 };
  }).filter((x) => x.w > 0);
  if (!rows.length) return [];
  // Кто выше потолка, получает ровно потолок. Его излишек уходит обычной и необычной рыбе по их весам,
  // а не другим редким: иначе срезанная доля судака доставалась бы осетру. Некому отдать: это пустые забросы.
  const total = rows.reduce((a, x) => a + x.w, 0);
  const raw = rows.map((x) => ({ ...x, p: x.w / total }));
  const excess = raw.reduce((a, x) => a + Math.max(0, x.p - x.cap), 0);
  const fillers = raw.filter((x) => x.common);
  const fillW = fillers.reduce((a, x) => a + x.w, 0);
  return raw.map((x) => ({ fishId: x.fishId, p: Math.min(x.p, x.cap) + (x.common && fillW > 0 ? (excess * x.w) / fillW : 0) }));
}

/**
 * Шанс пустой проводки, когда рыба уже выбрана, с учётом того, что часть забросов и так пустая
 * из-за потолка редкости (сумма шансов < 1). Пустые забросы не складываются: доля поклёвок равна меньшему из «рыбе есть кому клевать» и «проводка не пустая».
 * Иначе там, где водится только редкая рыба (Бездна), приманка ловила бы втрое реже наживки.
 * При сумме шансов 1 это ровно emptyChance, как и раньше.
 */
export function emptyAfterCap(chances: SpawnChance[], emptyChance: number): number {
  const total = chances.reduce((a, c) => a + c.p, 0);
  return total > 0 ? 1 - Math.min(1, (1 - emptyChance) / total) : 1;
}

/** Сервер решает, кто клюнет, какого веса и когда. */
/** luck: удача от кармы 0..1, вне турниров. Сервер хранит её в забросе, чтобы повторять бросок. */
export function rollCast(seed: number, loc: Location, gear: ResolvedGear, power = 1, luck = 0): CastRoll {
  const r = rng(seed);
  const chances = spawnChances(loc, gear, luck);
  // Сумма шансов может быть меньше 1: тогда остаток это заброс без поклёвки
  let pick = r();
  const spawn = chances.find((c) => (pick -= c.p) < 0);
  const spin = gear.rod.kind === "spin";
  const rw = r(), rd = r(), rs = r(), re = r(), rc = r();
  if (isRetrieve(gear)) {
    // Дальность выбирает игрок силой заброса. Поклёвка придёт после стольких мс игры приманки,
    // что рыба может взять сразу или у самого берега. Короткий заброс облавливает меньше воды: пустых больше.
    const pw = castPowerClamp(power);
    const castM = castMeters(gear.rod.kind, pw);
    void rc;
    const z = retrieveZone(gear.bait);
    const goodFull = (castM / (((z.lo + z.hi) / 2) * gear.reel.reelSpeed * RETRIEVE.mps)) * 1000;
    if (!spawn || re < emptyAfterCap(chances, castEmptyChance(pw))) return { noBite: true, fishId: "", weightKg: 0, biteDelayMs: 0, fightSeed: 0, castM };
    const fish = FISH_BY_ID[spawn.fishId]!;
    const w = fish.minKg + (fish.maxKg - fish.minKg) * Math.pow(rw, 2.4 / sizeBoost(gear, fish.id));
    return { noBite: false, fishId: fish.id, weightKg: Math.round(w * 1000) / 1000, biteDelayMs: Math.round(600 + rd * goodFull * 0.85), fightSeed: Math.floor(rs * 2 ** 31), castM };
  }
  // Спиннинг: проводка идёт несколько секунд, рыба берёт где-то на ней. Остальные ждут поклёвку дольше.
  const waitMs = spin ? spinRetrieveMs(loc) : Math.round(14000 * (1 + gear.line.visibility * 0.3));
  if (!spawn || (spin && re < emptyAfterCap(chances, SPIN_EMPTY_CHANCE))) return { noBite: true, fishId: "", weightKg: 0, biteDelayMs: waitMs, fightSeed: 0 };
  const fish = FISH_BY_ID[spawn.fishId]!;
  const w = fish.minKg + (fish.maxKg - fish.minKg) * Math.pow(rw, 2.4 / sizeBoost(gear, fish.id));
  const weightKg = Math.round(w * 1000) / 1000;
  const biteDelayMs = spin ? Math.round(1500 + rd * (waitMs - 2500)) : Math.round((2500 + rd * 9000) * (1 + gear.line.visibility * 0.3));
  const fightSeed = Math.floor(rs * 2 ** 31);
  return { noBite: false, fishId: fish.id, weightKg, biteDelayMs, fightSeed };
}

export interface FightParams {
  seed: number;
  weightKg: number;
  power: number;
  startDistance: number;
  reelSpeed: number;
  drag: number;
  breakKg: number;
  rodMaxKg: number;
  /** Снасть не выдержит: что сломается и на какой миллисекунде боя */
  breakAt?: { what: "reel" | "rod"; ms: number };
  /** С какой дистанции рыбу подхватывает подсак, багор или гарпун. Без подхвата 0: тянуть до берега. */
  landAt?: number;
  /** Тонус рыбака на момент подсечки, 0..1. Без него бой нейтральный (турниры, расчёт баланса). */
  vigor?: number;
}

/** Ближе к берегу бой не начинается: иначе с подхватом рыбу можно было бы забирать почти без вываживания */
export const MIN_FIGHT_M = 15;
/** Больше этого подхват не даёт, какой бы он ни был */
export const LANDING_MAX_M = 10;

/** Подходит ли подхват этой рыбе в этой воде */
export function landingFits(l: Landing, weightKg: number, water: Water): boolean {
  return weightKg >= l.minKg && weightKg <= l.maxKg && (!l.seaOnly || water === "sea");
}

/** С какой дистанции сработает подхват на этой рыбе, м. 0, если подхвата нет или рыба ему не по размеру. */
export function landingReach(l: Landing | undefined, weightKg: number, water: Water): number {
  if (!l || !landingFits(l, weightKg, water)) return 0;
  return Math.round(Math.min(l.reachM, LANDING_MAX_M) * 10) / 10;
}

/**
 * Сломается ли снасть на этой рыбе. Решается по сиду заброса, поэтому одинаково на сервере и клиенте.
 * Первой проверяется вещь с большим перегрузом. Ломается что-то одно.
 */
export function rollBreak(roll: CastRoll, gear: ResolvedGear): FightParams["breakAt"] {
  const r = rng((roll.fightSeed ^ 0x5bd1e995) >>> 0);
  const parts = ([["reel", gear.reel], ["rod", gear.rod]] as const)
    .filter(([, g]) => isBreakable(g))
    .sort((a, b) => roll.weightKg / b[1].maxKg - roll.weightKg / a[1].maxKg);
  for (const [what, g] of parts) {
    if (r() < breakChance(what, roll.weightKg, g.maxKg)) return { what, ms: Math.round((1500 + r() * 4000) / TICK_MS) * TICK_MS };
  }
  return undefined;
}

/** Оценка снасти для локации: доля поклёвок, на которых что-то сломается. 0 = выдержит любую рыбу. */
export function breakRisk(loc: Location, gear: ResolvedGear): number {
  let total = 0, risk = 0;
  for (const s of spawnChances(loc, gear)) {
    const f = FISH_BY_ID[s.fishId];
    const w = s.p;
    if (!f || w <= 0) continue;
    total += w;
    // Вес рыбы распределён как в rollCast: мелкая встречается чаще
    let p = 0;
    const N = 40;
    for (let i = 0; i < N; i++) {
      const kg = f.minKg + (f.maxKg - f.minKg) * Math.pow((i + 0.5) / N, 2.4);
      const reel = isBreakable(gear.reel) ? breakChance("reel", kg, gear.reel.maxKg) : 0;
      const rod = isBreakable(gear.rod) ? breakChance("rod", kg, gear.rod.maxKg) : 0;
      p += 1 - (1 - reel) * (1 - rod);
    }
    risk += w * (p / N);
  }
  return total > 0 ? risk / total : 0;
}

export type GearRisk = "safe" | "trophy" | "danger";
/** Три ступени для игрока: выдержит (поломка реже 1 из 20 000 поклёвок), риск на трофеях (реже 1 из 300), опасно */
export function gearRisk(loc: Location, gear: ResolvedGear): GearRisk {
  const p = breakRisk(loc, gear);
  return p < 1 / 20000 ? "safe" : p < 1 / 300 ? "trophy" : "danger";
}

/** startM: при проводке бой начинается с того расстояния, где клюнуло. Спиннинговая и морская катушки
 *  на вываживании выбирают леску быстрее, иначе рыбу со ста метров не вытащить. */
export function fightParams(roll: CastRoll, loc: Location, gear: ResolvedGear, startM?: number, vigor?: number): FightParams {
  const fish = FISH_BY_ID[roll.fishId]!;
  const retr = isRetrieve(gear);
  const startDistance = Math.max(MIN_FIGHT_M, retr ? Math.round((startM ?? roll.castM ?? loc.castDistance) * 10) / 10 : loc.castDistance);
  return {
    seed: roll.fightSeed,
    weightKg: roll.weightKg,
    power: fish.power,
    startDistance,
    landAt: landingReach(gear.landing, roll.weightKg, loc.water),
    reelSpeed: gear.reel.reelSpeed * (retr ? FIGHT_LURE_REEL : 1),
    drag: gear.reel.drag,
    // Крючок не по размеру разгибается раньше, чем рвётся леска
    breakKg: Math.min(gear.line.breakKg, gear.hook.maxKg * 1.5),
    rodMaxKg: gear.rod.maxKg,
    breakAt: rollBreak(roll, gear),
    ...(vigor === undefined ? {} : { vigor })
  };
}

export const TICK_MS = 50;
/** Скорости шкалы натяжения в секунду: база плюс множитель на силу рыбы на снасти */
export const FIGHT = { riseBase: 0.06, rise: 1.9, fallBase: 0.14, fall: 1.6, surgePull: 2.5 };
export const MAX_FIGHT_MS = 120_000;
/** Во сколько раз быстрее выбирают леску в бою спиннинговая и морская катушки с приманкой */
export const FIGHT_LURE_REEL = 2.6;

/** Бой начинается с середины шкалы, в зелёной зоне */
export const FIGHT_START_TENSION = 0.5;

export type FightOutcome = "landed" | "line_broke" | "escaped" | "timeout" | "reel_broke" | "rod_broke";

export interface FightState {
  t: number;
  tension: number;
  distance: number;
  surging: boolean;
  done: FightOutcome | null;
}

/** Пошаговая модель вываживания. Клиент гоняет её вживую, сервер повторяет по журналу нажатий. */
export class Fight {
  readonly p: FightParams;
  state: FightState;
  private r: () => number;
  private surgeLeft = 0;
  private gapLeft: number;
  private surgeStrength = 0;

  constructor(p: FightParams) {
    this.p = p;
    this.r = rng(p.seed);
    this.gapLeft = 800 + this.r() * 1500;
    this.state = { t: 0, tension: FIGHT_START_TENSION, distance: p.startDistance, surging: false, done: null };
  }

  step(pressed: boolean): FightState {
    const s = this.state;
    if (s.done) return s;
    const dt = TICK_MS / 1000;
    const p = this.p;

    // Рывки рыбы: случайные по сиду, одинаковые на клиенте и сервере
    if (this.surgeLeft > 0) {
      this.surgeLeft -= TICK_MS;
      if (this.surgeLeft <= 0) this.gapLeft = 1000 + this.r() * 2200;
    } else {
      this.gapLeft -= TICK_MS;
      if (this.gapLeft <= 0) {
        this.surgeLeft = 500 + this.r() * 1000;
        this.surgeStrength = p.power * (0.5 + this.r() * 0.5);
      }
    }
    s.surging = this.surgeLeft > 0;
    const surge = s.surging ? this.surgeStrength : 0;

    // Сила рыбы на этой снасти. Главное: вес относительно класса удилища (хорошее удилище гасит рыбу),
    // сила вида и рывки. Фрикцион катушки сглаживает. Леска тоньше веса рыбы добавляет перегруз.
    // Мелочь на сильном удилище: ползунок еле ходит. Рыба у предела снасти: шкала за полсекунды, частое тапание.
    const load = Math.min(1.4, p.weightKg / p.rodMaxKg);
    const over = p.weightKg > p.breakKg ? Math.min(2, p.weightKg / p.breakKg) : 1;
    const f = load * (0.5 + p.power) * over * (1 - 0.35 * p.drag);
    // Тонус: бодрый рыбак подматывает быстрее и легче держит рыбу, уставший медленнее, и рыба давит сильнее
    const vg = vigorEffect(p.vigor);

    if (pressed) {
      s.tension += (FIGHT.riseBase + FIGHT.rise * f * vg.pull * (1 + surge)) * dt;
      s.distance -= p.reelSpeed * vg.reel * dt * (s.surging ? 0.35 : 1) * (1 - 0.2 * Math.min(1, load));
    } else {
      // Отпустил: леска сходит с фрикциона и натяжение падает, но на рывке сильная рыба тянет и так
      s.tension -= (FIGHT.fallBase + FIGHT.fall * f - FIGHT.surgePull * f * surge) * dt;
      s.distance += f * 0.3 * vg.pull * (1 + surge) * dt;
    }
    s.tension = Math.min(1, Math.max(0, s.tension));
    s.t += TICK_MS;

    // Края шкалы без запаса: на максимуме леска рвётся сразу, на минимуме рыба сразу сходит
    if (s.tension >= 1) s.done = "line_broke";
    else if (s.tension <= 0) s.done = "escaped";

    // Снасть не выдержала: решено заранее по сиду, от нажатий не зависит
    if (!s.done && p.breakAt && s.t >= p.breakAt.ms) s.done = p.breakAt.what === "reel" ? "reel_broke" : "rod_broke";

    // Подошла на дальность подхвата: подсак, багор или гарпун забирают рыбу сами
    const landAt = p.landAt ?? 0;
    if (!s.done && s.distance <= landAt) {
      s.distance = Math.max(0, Math.min(s.distance, landAt));
      s.done = "landed";
    }
    if (!s.done && s.distance > Math.max(p.startDistance * 1.8, p.startDistance + 12)) s.done = "escaped";
    if (!s.done && s.t >= MAX_FIGHT_MS) s.done = "timeout";
    return s;
  }
}

/** Нажатия хранятся как отметки переключения (мс от начала боя): нажал, отпустил, нажал... */
export function pressedAt(toggles: number[], t: number, cursor: { i: number }): boolean {
  while (cursor.i < toggles.length && toggles[cursor.i]! <= t) cursor.i++;
  return cursor.i % 2 === 1;
}

export const MAX_TOGGLES = 3000;

export function validToggles(toggles: unknown): toggles is number[] {
  if (!Array.isArray(toggles) || toggles.length > MAX_TOGGLES) return false;
  let prev = -1;
  for (const x of toggles) {
    if (typeof x !== "number" || !Number.isFinite(x) || x < prev || x < 0 || x > MAX_FIGHT_MS) return false;
    prev = x;
  }
  return true;
}

/** Серверная проверка: прогоняем бой по журналу нажатий. */
export function simulateFight(p: FightParams, toggles: number[]): FightState {
  const f = new Fight(p);
  const cur = { i: 0 };
  while (!f.state.done) {
    f.step(pressedAt(toggles, f.state.t, cur));
  }
  return f.state;
}
