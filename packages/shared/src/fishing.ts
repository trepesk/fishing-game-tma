import { FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { rng, pickWeighted } from "./rng";
import type { Bait, Hook, Line, Loadout, Location, Reel, Rod } from "./types";

export interface ResolvedGear {
  rod: Rod;
  reel: Reel;
  line: Line;
  hook: Hook;
  bait: Bait;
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
    hook: get<Hook>(l.hook, "hook"),
    bait: get<Bait>(l.bait, "bait")
  };
}

/** Время на подсечку после поклёвки, мс */
export const HOOK_WINDOW_MS = 1200;
/** Минимальная реакция человека, мс: быстрее считаем ботом/угадыванием */
export const MIN_REACTION_MS = 120;

export interface CastRoll {
  fishId: string;
  weightKg: number;
  biteDelayMs: number;
  fightSeed: number;
}

/** Сервер решает, кто клюнет, какого веса и когда. */
export function rollCast(seed: number, loc: Location, gear: ResolvedGear): CastRoll {
  const r = rng(seed);
  const spawn = pickWeighted(
    loc.spawns,
    (s) => {
      const f = FISH_BY_ID[s.fishId];
      if (!f) return 0;
      const baitMul = gear.bait.attracts[s.fishId] ?? 0.4;
      // Заметная леска отпугивает осторожную редкую рыбу
      const shy = 1 - gear.line.visibility * 0.12 * (f.rarity - 1);
      // Крючок слишком мал для этой рыбы
      const hookFit = f.minKg > gear.hook.maxKg ? 0.1 : 1;
      return s.weight * baitMul * Math.max(0.2, shy) * hookFit;
    },
    r()
  );
  const fish = FISH_BY_ID[spawn!.fishId]!;
  const w = fish.minKg + (fish.maxKg - fish.minKg) * Math.pow(r(), 2.4);
  const weightKg = Math.round(w * 1000) / 1000;
  const biteDelayMs = Math.round((2500 + r() * 9000) * (1 + gear.line.visibility * 0.3));
  const fightSeed = Math.floor(r() * 2 ** 31);
  return { fishId: fish.id, weightKg, biteDelayMs, fightSeed };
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
}

export function fightParams(roll: CastRoll, loc: Location, gear: ResolvedGear): FightParams {
  const fish = FISH_BY_ID[roll.fishId]!;
  return {
    seed: roll.fightSeed,
    weightKg: roll.weightKg,
    power: fish.power,
    startDistance: loc.castDistance,
    reelSpeed: gear.reel.reelSpeed,
    drag: gear.reel.drag,
    // Крючок не по размеру разгибается раньше, чем рвётся леска
    breakKg: Math.min(gear.line.breakKg, gear.hook.maxKg * 1.5),
    rodMaxKg: gear.rod.maxKg
  };
}

export const TICK_MS = 50;
export const MAX_FIGHT_MS = 90_000;

export type FightOutcome = "landed" | "line_broke" | "escaped" | "timeout";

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
  private breakTimer = 0;
  private slackTimer = 0;

  constructor(p: FightParams) {
    this.p = p;
    this.r = rng(p.seed);
    this.gapLeft = 800 + this.r() * 1500;
    this.state = { t: 0, tension: 0.3, distance: p.startDistance, surging: false, done: null };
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

    let load = Math.min(1.6, Math.max(0.08, p.weightKg / p.breakKg));
    if (p.weightKg > p.rodMaxKg) load *= 1.3;
    const pull = load * (0.25 + surge);

    if (pressed) {
      s.tension += (0.9 * pull + 0.35) * dt;
      s.distance -= p.reelSpeed * dt * (s.surging ? 0.35 : 1);
    } else {
      s.tension -= (0.45 + p.drag * 0.6) * dt - pull * 0.5 * dt;
      s.distance += pull * 1.6 * dt;
    }
    s.tension = Math.min(1.2, Math.max(0, s.tension));
    s.t += TICK_MS;

    if (s.tension >= 1) {
      this.breakTimer += TICK_MS;
      if (this.breakTimer > 250) s.done = "line_broke";
    } else this.breakTimer = 0;

    if (s.tension < 0.08) {
      this.slackTimer += TICK_MS;
      if (this.slackTimer > 2500) s.done = "escaped";
    } else this.slackTimer = 0;

    if (!s.done && s.distance <= 0) {
      s.distance = 0;
      s.done = "landed";
    }
    if (!s.done && s.distance > p.startDistance * 1.8) s.done = "escaped";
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
