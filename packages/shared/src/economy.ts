import type { Fish } from "./types";

export const START_COINS = 300;

/** Цена продажи: падает с каждой проданной за сутки рыбой того же вида (скупщик «насыщается»). */
export function sellPrice(fish: Fish, weightKg: number, soldTodaySameSpecies: number): number {
  const saturation = Math.max(0.3, Math.pow(0.95, soldTodaySameSpecies));
  const rarityBonus = 1 + (fish.rarity - 1) * 0.15;
  return Math.max(1, Math.round(fish.pricePerKg * weightKg * rarityBonus * saturation));
}

export function xpForCatch(fish: Fish, weightKg: number): number {
  // Гиганты не должны давать уровень за одну рыбу: после 10 кг опыт растёт медленнее
  const eff = weightKg <= 10 ? weightKg : 10 + 4 * Math.sqrt(weightKg - 10);
  return Math.round(5 + 12 * eff * fish.rarity);
}

export const MAX_LEVEL = 100;

/**
 * Кривая опыта. Сколько всего опыта нужно для достижения уровня n (уровень 1 = 0).
 * Рассчитана так, чтобы при часе игры в день 15-й уровень занимал около полутора недель,
 * 50-й около двух месяцев, а 100-й около полугода. Меняется двумя числами ниже.
 */
export const XP_BASE = 30;
export const XP_POWER = 2.2;

export function xpForLevel(n: number): number {
  if (n <= 1) return 0;
  return Math.round(XP_BASE * Math.pow(Math.min(n, MAX_LEVEL + 1) - 1, XP_POWER));
}

export function levelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < MAX_LEVEL && xp >= xpForLevel(lvl + 1)) lvl++;
  return lvl;
}
