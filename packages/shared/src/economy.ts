import { LOCATION_UNITS } from "./data/calibration";
import type { Fish, Gear } from "./types";
import { hotMultiplier } from "./hotfish";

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
  /**
   * Скупщик «насыщается»: первые saturationFree рыб вида за день идут по полной цене, каждая следующая
   * дешевле на saturationStep, но не ниже saturationFloor. Фармить один вид невыгодно, разнообразие и заказы выгодны.
   */
  saturationFree: 20,
  saturationStep: 0.03,
  saturationFloor: 0.4,
  /**
   * Доля заработка между двумя ступенями, которую забирает снасть.
   * Катушка ≈ 1–3 часа игры на своём уровне (60–200 рыб), удилище 2–10 часов.
   */
  share: { rod: 0.39, reel: 0.28, boat: 0.4 },
  /** Нижняя граница цены в часах дохода, чтобы частые ранние ступени не стоили копейки */
  minHours: { rod: 0.44, reel: 0.6 },
  /**
   * Леска и крючки это расходники: при обрыве уходит кусок лески и крючок.
   * Продаются запасом на spool обрывов, один обрыв стоит столько минут дохода.
   */
  spool: 5,
  breakMinutes: { line: 1.2, hook: 0.8 },
  /** Подсак, багор, гарпун: вечная вещь, стоит столько часов дохода на своём уровне */
  landingHours: 0.8,
  /** Прикормка за монеты: час её действия стоит такую долю часового дохода на её уровне */
  chumHours: 0.25,
  /**
   * Поломка катушки и удилища. Перегруз = вес рыбы / предел снасти. До предела не ломается никогда,
   * дальше шанс за одно вываживание = base * перегруз^power, но не больше cap.
   * Катушка: чуть тяжелее предела около 1 из 450, вдвое 1 из 95, в 10 раз 1 из 2.
   */
  breakPower: 2.4,
  breakBase: { reel: 0.002, rod: 0.001 },
  breakCap: { reel: 0.5, rod: 0.25 },
  /** Сломанное удилище не пропадает: чинится за эту долю цены */
  repairShare: 0.5,
  /** Прокат лодки на день: доля её цены */
  rentShare: 0.2,
  /** Первая снасть новой ветки считается так, будто прошлая куплена на столько уровней раньше */
  branchLead: 5,
  /** Наживка: доля от того, что на неё поймаешь; расчётное число забросов в час */
  baitShare: 0.06,
  /** С уровнем наживка забирает больше: к уровню baitShareTopLevel доля дорастает до baitShareTop */
  baitShareTop: 0.25,
  baitShareTopLevel: 100,
  castsPerHour: 100,
  /**
   * Искусственная приманка стоит столько минут дохода. Она не тратится на заброс и теряется только
   * при обрыве, поэтому это скорее снасть, чем расходник: ≈ 15 рыб на своей локации.
   */
  lureMinutes: 15,
  /** Путёвка на день стоит столько минут дохода локации */
  permitMinutes: 3,
  /** Цены, заданные вручную поверх формулы */
  priceOverrides: {
    rod_willow: 170,
    rod_bamboo: 250,
    rod_bamboo2: 340,
    rod_glass: 430,
    rod_tele: 550
  } as Record<string, number>
};

/** В данных снастей: цену посчитает формула */
export const AUTO = -1;

/** Целевой доход в час на уровне */
export function incomePerHour(level: number): number {
  return ECON.baseIncome * Math.pow(2, (level - 1) / ECON.doublingLevels);
}

/** Доля часового дохода, которая уходит на наживку, на уровне наживки */
export function baitShareAt(level: number): number {
  const t = Math.min(1, Math.max(0, (level - 1) / (ECON.baitShareTopLevel - 1)));
  return ECON.baitShare + (ECON.baitShareTop - ECON.baitShare) * t;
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
  const branchOf = (g: Gear) => (g.slot === "rod" || g.slot === "reel" ? `${g.slot}:${g.kind}` : g.slot === "bait" ? `bait:${g.tackle}` : g.slot);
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
      price.set(g.id, roundPrice(g.lure ? (income / 60) * ECON.lureMinutes : (baitShareAt(g.minLevel) * income * g.pack) / ECON.castsPerHour));
      continue;
    }
    if (g.slot === "line" || g.slot === "hook") {
      price.set(g.id, roundPrice((income / 60) * ECON.breakMinutes[g.slot] * ECON.spool));
      continue;
    }
    if (g.slot === "chum") {
      price.set(g.id, roundPrice(ECON.chumHours * g.hours * income));
      continue;
    }
    if (g.slot === "landing") {
      price.set(g.id, roundPrice(ECON.landingHours * income));
      continue;
    }
    const from = prev ?? Math.max(1, g.minLevel - ECON.branchLead);
    const byShare = ECON.share[g.slot] * grossBetween(from, g.minLevel);
    price.set(g.id, roundPrice(Math.max(byShare, ECON.minHours[g.slot] * income)));
  }
  return items.map((g) => (price.has(g.id) ? { ...g, price: price.get(g.id)! } : g));
}

/** Бесплатная стартовая снасть: бесконечная и не ломается, чтобы игрок без монет не застрял */
export function isStarter(g: Gear): boolean {
  return !g.premium && g.price === 0;
}

/** Расходуется при обрыве: леска и крючки за монеты. Стартовые и жемчужные не тратятся. */
export function isConsumable(g: Gear): boolean {
  return (g.slot === "line" || g.slot === "hook") && !g.premium && !isStarter(g);
}

/** Может сломаться насовсем: катушки и удилища за монеты. Стартовые и жемчужные не ломаются. */
export function isBreakable(g: Gear): boolean {
  return (g.slot === "reel" || g.slot === "rod") && !g.premium && !isStarter(g);
}

/** Сломанное удилище за монеты чинится, а не пропадает. Катушка ломается насовсем. */
export function isRepairable(g: Gear): boolean {
  return g.slot === "rod" && isBreakable(g);
}

export function repairPrice(g: Gear): number {
  return roundPrice(g.price * ECON.repairShare);
}

/** Сколько штук даёт одна покупка */
export function packSize(g: Gear): number {
  return g.slot === "bait" ? g.pack : isConsumable(g) ? ECON.spool : 1;
}

/** Докупается сколько угодно: наживка, прикормка, леска и крючки за монеты */
export function isStackable(g: Gear): boolean {
  return g.slot === "bait" || g.slot === "chum" || isConsumable(g);
}

/** Шанс поломки за одно вываживание */
export function breakChance(what: "reel" | "rod", weightKg: number, maxKg: number): number {
  const over = weightKg / maxKg;
  if (!(over > 1)) return 0;
  return Math.min(ECON.breakCap[what], ECON.breakBase[what] * Math.pow(over, ECON.breakPower));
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
/**
 * Цена у скупщика. now задают только при настоящей продаже (сервер и садок на клиенте):
 * тогда действует надбавка «рыбы дня». Расчёты экономики, заказы и клады зовут без now и надбавку не видят.
 */
export function sellPrice(fish: Fish, weightKg: number, locationId: string, soldTodaySameSpecies = 0, now?: number): number {
  const saturation = Math.max(ECON.saturationFloor, Math.pow(1 - ECON.saturationStep, Math.max(0, soldTodaySameSpecies - ECON.saturationFree)));
  const hot = now === undefined ? 1 : hotMultiplier(fish.id, now);
  return Math.max(1, Math.round(unitsOf(locationId).coin * catchValue(fish, weightKg) * saturation * hot));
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

/** Пропуски на платные локации: срок в часах и цена как доля от суточной */
export const PEARL_PASSES = [
  { id: "h4", hours: 4, mult: 0.4 },
  { id: "day", hours: 24, mult: 1 },
  { id: "week", hours: 168, mult: 5 }
] as const;
export type PearlPassId = (typeof PEARL_PASSES)[number]["id"];

/** Цена пропуска на платную локацию в жемчужинах; dayFee — цена на сутки (pearlFee локации) */
export function pearlPassPrice(dayFee: number, passId: PearlPassId): number {
  const pass = PEARL_PASSES.find((x) => x.id === passId)!;
  return Math.max(1, Math.round(dayFee * pass.mult));
}
