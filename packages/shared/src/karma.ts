import type { Fish } from "./types";

/**
 * Карма рыбака. Растёт, когда отпускаешь пойманную рыбу: чем реже и крупнее рыба, тем больше.
 * Высокая карма = удача: редкая, эпическая и легендарная рыба клюёт чаще (необычная немного чаще).
 *
 * Удача тратится, поэтому карму не накопить впрок и не «прокрутить» выпуском мелочи:
 *  - каждый заброс вне турнира сжигает burnPerCast (за час ловли около 100 забросов, то есть около 50 кармы);
 *  - со временем карма сама тает на decayPerHour;
 *  - обычная рыба даёт меньше, чем сжигает один заброс, поэтому мелочью шкалу не удержать.
 * В турнирах карма не действует и не тратится: условия у всех равные.
 */
export const KARMA = {
  max: 100,
  /** Сколько кармы даёт выпуск по редкости (индекс 1..5), для рыбы среднего веса. Самая мелкая ×0,5, самая крупная ×1,5 */
  gain: [0, 0.25, 1.5, 6, 15, 35],
  /** Сжигается каждым забросом, пока карма выше нуля */
  burnPerCast: 0.5,
  /** Тает сама в час */
  decayPerHour: 4,
  /** На полной шкале частота рыбы по редкости (индекс 1..5) умножается на 1 + boost */
  boost: [0, 0, 0.25, 0.8, 1, 1.2],
  /** На полной шкале потолок шанса редкой и выше поднимается до ×(1 + capBoost).
   *  С трофейной наживкой и прикормкой не складывается: берётся старший множитель. */
  capBoost: 0.25
};

export function clampKarma(x: number): number {
  return Math.min(KARMA.max, Math.max(0, x));
}

/** Карма сейчас: сохранённое значение минус таяние с момента сохранения */
export function karmaNow(stored: number, sinceMs: number): number {
  return clampKarma(stored - (KARMA.decayPerHour * Math.max(0, sinceMs)) / 3_600_000);
}

/** Сколько кармы даёт выпуск этой рыбы */
export function karmaForRelease(fish: Fish, weightKg: number): number {
  const span = fish.maxKg - fish.minKg;
  const q = span > 0 ? Math.min(1, Math.max(0, (weightKg - fish.minKg) / span)) : 0.5;
  const base = KARMA.gain[Math.min(5, Math.max(1, fish.rarity))] ?? 0;
  return Math.round(base * (0.5 + q) * 10) / 10;
}

/** Удача 0..1 из кармы. В заброс сохраняется целым процентом, чтобы сервер повторял бросок бит в бит. */
export function luckPct(karma: number): number {
  return Math.round((clampKarma(karma) / KARMA.max) * 100);
}

/** Множитель частоты рыбы этой редкости при такой удаче */
export function karmaWeightMul(rarity: number, luck: number): number {
  return 1 + Math.min(1, Math.max(0, luck)) * (KARMA.boost[Math.min(5, Math.max(1, rarity))] ?? 0);
}

/** Множитель потолка шанса (только редкая и выше) при такой удаче */
export function karmaCapMul(rarity: number, luck: number): number {
  return rarity >= 3 ? 1 + Math.min(1, Math.max(0, luck)) * KARMA.capBoost : 1;
}
