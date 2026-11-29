import { incomePerHour, roundPrice } from "./economy";
import type { Text } from "./types";

/**
 * Тонус: силы рыбака. Тратится на вываживание: чем дольше тянешь и чем тяжелее рыба, тем быстрее.
 * Высокий тонус: рыба идёт легче и быстрее. Низкий: тяжелее и медленнее. На нуле забросить нельзя.
 * Ёмкость шкалы растёт с уровнем. Сам восстанавливается на долю шкалы в час, быстрее едой из магазина.
 */
export const TONUS = {
  /** Ёмкость на 1 уровне и прибавка за каждый следующий уровень: 100 на 1-м, 298 на 100-м */
  baseMax: 100,
  maxPerLevel: 2,
  /** Сам восстанавливается на эту долю шкалы в час: на 1 уровне 10 в час, с уровнем быстрее */
  regenShare: 0.1,
  /** Расход в секунду боя: drainBase * (1 + log2(1 + вес в кг)). 0,4 кг ≈ 0,05/с, 5 кг ≈ 0,13/с, 100 кг ≈ 0,27/с */
  drainBase: 0.035,
  /** На этой доле шкалы бой как без тонуса (калибровка баланса считана без него) */
  neutral: 0.75,
  /** Ниже этой доли шкалы в бою подсказка «мало сил» */
  lowHint: 0.2,
  /** Меньше этого забросить нельзя: нет сил */
  minToCast: 1,
  /** Множитель к ценам еды: при 2,5 еда на час непрерывной ловли стоит около 15–20% дохода */
  priceMul: 2.5
};

/** Ёмкость шкалы на уровне */
export function tonusMax(level: number): number {
  return TONUS.baseMax + TONUS.maxPerLevel * Math.max(0, level - 1);
}

export function clampTonus(x: number, level: number): number {
  return Math.min(tonusMax(level), Math.max(0, x));
}

/** Тонус сейчас: сохранённое значение плюс отдых с момента сохранения */
export function tonusNow(stored: number, sinceMs: number, level: number): number {
  const cap = tonusMax(level);
  return clampTonus(stored + (cap * TONUS.regenShare * Math.max(0, sinceMs)) / 3_600_000, level);
}

/** Сколько тонуса уходит за бой такой длины с рыбой такого веса */
export function tonusDrain(weightKg: number, fightMs: number): number {
  const perSec = TONUS.drainBase * (1 + Math.log2(1 + Math.max(0, weightKg)));
  return (perSec * Math.max(0, fightMs)) / 1000;
}

/**
 * Как тонус меняет бой. vigor = тонус / ёмкость шкалы.
 * reel: скорость, с которой подматываешь рыбу. pull: насколько сильнее рыба давит на шкалу, когда тянешь,
 * и как быстро забирает леску, когда отпускаешь.
 * 100%: reel ×1,10, pull ×0,92. 75%: как без тонуса. 40%: reel ×0,86, pull ×1,11. 0: reel ×0,70, pull ×1,25.
 */
export function vigorEffect(vigor: number | undefined): { reel: number; pull: number } {
  if (vigor === undefined) return { reel: 1, pull: 1 };
  const v = Math.min(1, Math.max(0, vigor));
  return { reel: 1 + 0.4 * (v - TONUS.neutral), pull: 1 - (0.25 / TONUS.neutral) * (v - TONUS.neutral) };
}

/**
 * Еда и напитки из магазина. Восстанавливают долю шкалы, цена в минутах дохода на уровне игрока,
 * поэтому на любом уровне ощущаются одинаково. Чем больше возвращают, тем выгоднее за единицу.
 */
export interface Snack {
  id: string;
  kind: "dish" | "drink";
  name: Text;
  /** Доля шкалы, которую возвращает */
  share: number;
  /** Цена в минутах дохода на уровне игрока */
  minutes: number;
}

const dish = (id: string, ru: string, en: string, share: number, minutes: number): Snack => ({ id, kind: "dish", name: { ru, en }, share, minutes });
const drink = (id: string, ru: string, en: string, share: number, minutes: number): Snack => ({ id, kind: "drink", name: { ru, en }, share, minutes });

export const SNACKS: Snack[] = [
  dish("snack_sandwich", "Бутерброд", "Sandwich", 0.15, 0.8),
  dish("snack_pie", "Пирожок", "Pie", 0.2, 1.05),
  dish("snack_eggs", "Варёные яйца", "Boiled eggs", 0.25, 1.3),
  dish("snack_sausages", "Сосиски", "Sausages", 0.3, 1.5),
  dish("snack_kebab", "Шашлык", "Shashlik", 0.45, 2.1),
  dish("snack_soup", "Уха", "Fish soup", 0.6, 2.7),
  dish("snack_fried_fish", "Жареная рыба", "Fried fish", 0.85, 3.6),
  drink("snack_water", "Вода", "Water", 0.1, 0.5),
  drink("snack_tea", "Чай", "Tea", 0.2, 1),
  drink("snack_mors", "Морс", "Berry drink", 0.25, 1.25),
  drink("snack_cocoa", "Какао", "Cocoa", 0.3, 1.45),
  drink("snack_coffee", "Кофе", "Coffee", 0.4, 1.85),
  drink("snack_energy", "Энергетик", "Energy drink", 0.7, 3),
  drink("snack_energy_xl", "Энергетик XL", "Energy drink XL", 1, 4)
];

export const SNACK_BY_ID: Record<string, Snack> = Object.fromEntries(SNACKS.map((s) => [s.id, s]));

/** Сколько тонуса вернёт на этом уровне */
export function snackRestore(s: Snack, level: number): number {
  return Math.round(s.share * tonusMax(level));
}

export function snackPrice(s: Snack, level: number): number {
  return roundPrice((incomePerHour(level) * s.minutes * TONUS.priceMul) / 60);
}
