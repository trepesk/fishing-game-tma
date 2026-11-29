import { incomePerHour, roundPrice } from "./economy";
import type { Text } from "./types";

/**
 * Тонус: силы рыбака, 0..100. Тратится на вываживание: чем дольше тянешь и чем тяжелее рыба, тем быстрее.
 * Высокий тонус: рыба идёт легче и быстрее. Низкий: тяжелее и медленнее, но ловить можно всегда.
 * Восстанавливается едой из магазина и понемногу сам, пока игрок отдыхает.
 */
export const TONUS = {
  max: 100,
  /** Сам восстанавливается на столько единиц в час */
  regenPerHour: 10,
  /** Расход в секунду боя: drainBase * (1 + log2(1 + вес в кг)). 0,4 кг ≈ 0,05/с, 5 кг ≈ 0,13/с, 100 кг ≈ 0,27/с */
  drainBase: 0.035,
  /** На этом тонусе бой как без тонуса (калибровка баланса считана без него) */
  neutral: 0.75,
  /** Пороги для подсказок игроку: ниже low «устал», ниже tired «выдохся» */
  low: 40,
  tired: 15
};

export function clampTonus(x: number): number {
  return Math.min(TONUS.max, Math.max(0, x));
}

/** Тонус сейчас: сохранённое значение плюс отдых с момента сохранения */
export function tonusNow(stored: number, sinceMs: number): number {
  return clampTonus(stored + (TONUS.regenPerHour * Math.max(0, sinceMs)) / 3_600_000);
}

/** Сколько тонуса уходит за бой такой длины с рыбой такого веса */
export function tonusDrain(weightKg: number, fightMs: number): number {
  const perSec = TONUS.drainBase * (1 + Math.log2(1 + Math.max(0, weightKg)));
  return (perSec * Math.max(0, fightMs)) / 1000;
}

/**
 * Как тонус меняет бой. vigor = тонус / 100.
 * reel: скорость, с которой подматываешь рыбу. pull: насколько сильнее рыба давит на шкалу, когда тянешь,
 * и как быстро забирает леску, когда отпускаешь.
 * 100: reel ×1,10, pull ×0,92. 75: как без тонуса. 40: reel ×0,86, pull ×1,11. 0: reel ×0,70, pull ×1,25.
 */
export function vigorEffect(vigor: number | undefined): { reel: number; pull: number } {
  if (vigor === undefined) return { reel: 1, pull: 1 };
  const v = Math.min(1, Math.max(0, vigor));
  return { reel: 1 + 0.4 * (v - TONUS.neutral), pull: 1 - (0.25 / TONUS.neutral) * (v - TONUS.neutral) };
}

/** Еда и напитки из магазина. Цена в минутах дохода на уровне игрока, поэтому на любом уровне ощущается одинаково. */
export interface Snack {
  id: string;
  name: Text;
  note: Text;
  /** Сколько тонуса возвращает */
  restore: number;
  /** Цена в минутах дохода на уровне игрока */
  minutes: number;
  /** Напиток: «Выпить» вместо «Съесть» */
  drink?: boolean;
}

export const SNACKS: Snack[] = [
  { id: "snack_sandwich", name: { ru: "Бутерброд", en: "Sandwich" }, note: { ru: "Перекусить на берегу", en: "A quick bite on the shore" }, restore: 25, minutes: 1.2 },
  { id: "snack_coffee", name: { ru: "Кофе", en: "Coffee" }, note: { ru: "Взбодриться перед новой рыбой", en: "Perk up for the next fish" }, restore: 45, minutes: 2, drink: true },
  { id: "snack_energy", name: { ru: "Энергетик", en: "Energy drink" }, note: { ru: "Тонус до максимума", en: "Tonus back to full" }, restore: 100, minutes: 4, drink: true }
];

export const SNACK_BY_ID: Record<string, Snack> = Object.fromEntries(SNACKS.map((s) => [s.id, s]));

export function snackPrice(s: Snack, level: number): number {
  return roundPrice((incomePerHour(level) * s.minutes) / 60);
}
