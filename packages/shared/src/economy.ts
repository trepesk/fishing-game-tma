import type { Fish } from "./types";

export const START_COINS = 300;

/** Цена продажи: падает с каждой проданной за сутки рыбой того же вида (скупщик «насыщается»). */
export function sellPrice(fish: Fish, weightKg: number, soldTodaySameSpecies: number): number {
  const saturation = Math.max(0.3, Math.pow(0.95, soldTodaySameSpecies));
  const rarityBonus = 1 + (fish.rarity - 1) * 0.15;
  return Math.max(1, Math.round(fish.pricePerKg * weightKg * rarityBonus * saturation));
}

export function xpForCatch(fish: Fish, weightKg: number): number {
  return Math.round(5 + 12 * weightKg * fish.rarity);
}

/** Сколько всего опыта нужно для достижения уровня n (уровень 1 = 0). */
export function xpForLevel(n: number): number {
  if (n <= 1) return 0;
  return Math.round(100 * Math.pow(n - 1, 1.6));
}

export const MAX_LEVEL = 50;

export function levelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < MAX_LEVEL && xp >= xpForLevel(lvl + 1)) lvl++;
  return lvl;
}
