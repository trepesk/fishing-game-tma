import { LOCATION_UNITS } from "./data/calibration";
import type { Fish, Gear } from "./types";

/** Стартовый капитал: около 10 минут дохода первого уровня */
export const START_COINS = 100;

/**
 * Настройки экономики. Всё в игре считается от одного числа: сколько монет игрок
 * зарабатывает за час на своём уровне. Цена рыбы, снастей, наживки и путёвок выводится отсюда.
 * После правки чисел или состава рыбы на локациях нужно пересчитать калибровку: pnpm calibrate.
 */
export const ECON = {
  /** Доход в час на 1 уровне и через сколько уровней он удваивается */
  baseIncome: 600,
  doublingLevels: 12,
  /** Сколько часов занимает уровень: hoursBase + hoursPerLevel * уровень */
  hoursBase: 0.25,
  hoursPerLevel: 0.031,
  /** Доля дохода, которую даёт улов. Остальное придёт от находок и турниров. */
  fishShare: 0.8,
  /** Живой игрок ловит хуже расчётного бота: во столько раз */
  humanEfficiency: 0.85,
  /** Множитель ценности рыбы по редкости 1..5 */
  rarityMul: [1, 1.3, 1.8, 2.6, 4],
  /** Множитель за размер: от sizeMin у самой мелкой до sizeMin + sizeSpan у рекордной для вида */
  sizeMin: 0.6,
  sizeSpan: 1.6,
  /** Скупщик «насыщается»: каждая проданная за день рыба вида дешевле на эту долю. 0 = выключено. */
  saturationStep: 0,
  saturationFloor: 0.3,
  /** Доля заработка между двумя ступенями, которую забирает снасть */
  share: { rod: 0.3, reel: 0.07, line: 0.05, hook: 0.03, boat: 0.4 },
  /** Нижняя граница цены в часах дохода, чтобы частые ранние ступени не стоили копейки */
  minHours: { rod: 0.34, reel: 0.15, line: 0.06, hook: 0.04 },
  /** Первая снасть новой ветки считается так, будто прошлая куплена на столько уровней раньше */
  branchLead: 5,
  /** Наживка: доля от того, что на неё поймаешь; расчётное число забросов в час */
  baitShare: 0.06,
  castsPerHour: 100,
  /** Искусственная приманка стоит столько минут дохода */
  lureMinutes: 2,
  /** Путёвка на день стоит столько минут дохода локации */
  permitMinutes: 3,
  /** Цены, заданные вручную поверх формулы */
  priceOverrides: {
    rod_willow: 130,
    rod_bamboo: 190,
    rod_bamboo2: 260,
    rod_glass: 330,
    rod_tele: 420
  } as Record<string, number>
};

/** В данных снастей: цену посчитает формула */
export const AUTO = -1;

/** Целевой доход в час на уровне */
export function incomePerHour(level: number): number {
  return ECON.baseIncome * Math.pow(2, (level - 1) / ECON.doublingLevels);
}

/** Сколько часов игры занимает уровень */
export function hoursForLevel(level: number): number {
  return ECON.hoursBase + ECON.hoursPerLevel * level;
}

/** Сколько монет игрок зарабатывает, пока идёт от уровня from до уровня to */
export function grossBetween(from: number, to: number): number {
  let s = 0;
  for (let l = Math.max(1, from); l < to; l++) s += incomePerHour(l) * hoursForLevel(l);
  return s;
}

/** Целевой опыт в час на уровне: столько, чтобы уровень занял hoursForLevel часов */
export function xpPerHourTarget(level: number): number {
  const l = Math.min(level, MAX_LEVEL - 1);
  return (xpForLevel(l + 1) - xpForLevel(l)) / hoursForLevel(l);
}

/** Две значащие цифры: 5 743 -> 5 700 */
export function roundPrice(x: number): number {
  if (x < 10) return Math.max(1, Math.round(x));
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

/**
 * Проставляет цены снастям за монеты. Ветка: удилища одного вида, либо весь слот.
 * Цена = доля заработка с прошлой ступени ветки. Бесплатное (0), жемчужное и заданное вручную не трогаем.
 */
export function priceGear<T extends Gear>(items: T[]): T[] {
  const branchOf = (g: Gear) => (g.slot === "rod" ? `rod:${g.kind}` : g.slot === "bait" ? `bait:${g.tackle}` : g.slot);
  const prevLevel = new Map<string, number>();
  const sorted = [...items].filter((g) => !g.premium).sort((a, b) => a.minLevel - b.minLevel);
  const price = new Map<string, number>();
  for (const g of sorted) {
    const br = branchOf(g);
    const prev = prevLevel.get(br);
    prevLevel.set(br, g.minLevel);
    if (g.price !== AUTO) continue;
    const fixed = ECON.priceOverrides[g.id];
    if (fixed != null) { price.set(g.id, fixed); continue; }
    const income = incomePerHour(g.minLevel);
    if (g.slot === "bait") {
      price.set(g.id, roundPrice(g.lure ? (income / 60) * ECON.lureMinutes : (ECON.baitShare * income * g.pack) / ECON.castsPerHour));
      continue;
    }
    const from = prev ?? Math.max(1, g.minLevel - ECON.branchLead);
    const byShare = ECON.share[g.slot] * grossBetween(from, g.minLevel);
    price.set(g.id, roundPrice(Math.max(byShare, ECON.minHours[g.slot] * income)));
  }
  return items.map((g) => (price.has(g.id) ? { ...g, price: price.get(g.id)! } : g));
}

/** Путёвка на день: несколько минут дохода локации */
export function permitPrice(econLevel: number): number {
  return roundPrice((incomePerHour(econLevel) / 60) * ECON.permitMinutes);
}

/**
 * Ценность улова без привязки к локации: редкость вида и то, насколько экземпляр крупный для своего вида.
 * Килограммы сами по себе ничего не значат: трофейный карась и трофейный марлин дают сравнимый множитель.
 */
export function catchValue(fish: Fish, weightKg: number): number {
  const span = fish.maxKg - fish.minKg;
  const q = span > 0 ? Math.min(1, Math.max(0, (weightKg - fish.minKg) / span)) : 0;
  const rarity = ECON.rarityMul[Math.min(ECON.rarityMul.length, Math.max(1, fish.rarity)) - 1]!;
  return rarity * (ECON.sizeMin + ECON.sizeSpan * q);
}

function unitsOf(locationId: string) {
  return LOCATION_UNITS[locationId] ?? { coin: 1, xp: 1 };
}

/** Цена продажи. Зависит от локации, где рыба поймана: чем выше уровень локации, тем дороже улов. */
export function sellPrice(fish: Fish, weightKg: number, locationId: string, soldTodaySameSpecies = 0): number {
  const saturation = Math.max(ECON.saturationFloor, Math.pow(1 - ECON.saturationStep, soldTodaySameSpecies));
  return Math.max(1, Math.round(unitsOf(locationId).coin * catchValue(fish, weightKg) * saturation));
}

export function xpForCatch(fish: Fish, weightKg: number, locationId: string): number {
  return Math.max(1, Math.round(unitsOf(locationId).xp * catchValue(fish, weightKg)));
}

export const MAX_LEVEL = 100;

/**
 * Кривая опыта. Сколько всего опыта нужно для достижения уровня n (уровень 1 = 0).
 * Сколько часов занимает уровень, задаёт ECON (hoursBase, hoursPerLevel): опыт за рыбу подгоняется под них.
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
