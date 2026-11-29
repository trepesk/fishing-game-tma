import { incomePerHour, roundPrice } from "./economy";
import { MATERIALS } from "./crafting";
import type { Text } from "./types";

/**
 * Постройки: приносят жемчуг каждый день, в который владелец отработал смену (наловил нужное).
 * Доход платит общий фонд: если в фонде не хватает, все получают одинаковую долю (коэффициент клёва K).
 * Заработанный жемчуг пока тратится только в игре. Подробности: документ «Экономика построек и заработка».
 */

/** Смена на день: что нужно наловить, чтобы постройка принесла доход за этот день */
export type ShiftKind = "casts" | "fish" | "kg" | "sea";

export interface Building {
  id: string;
  name: Text;
  about: Text;
  regionId: string;
  minLevel: number;
  /** За что строится: жемчуг или монеты */
  currency: "pearls" | "coins";
  price: number;
  /** Жемчуга в день на 1 уровне при K = 1 */
  income: number;
  /** Сколько таких можно иметь на аккаунте */
  limit: number;
  shift: { kind: ShiftKind; n: number };
  tint: string;
}

export const BUILD = {
  maxLevel: 5,
  /** Каждый уровень сверх первого: +40% базового дохода */
  levelIncome: 0.4,
  /** Улучшение стоит половину базовой цены плюс материалы края */
  upgradeShare: 0.5,
  /** Уровень игрока для уровня постройки: базовый + 5 за каждое улучшение */
  levelStep: 5,
  /** Окупаемость постройки за жемчуг на пике, дней */
  paybackDays: 60,
  /** Постройки за монеты делят не больше этой доли фонда */
  coinShare: 0.1,
  /** Выпуск: все постройки вместе могут обещать в день не больше стольких дневных поступлений фонда */
  issueMul: 2,
  /** Выпуск закрыт, если в фонде меньше стольких дней выплат */
  reserveDays: 30
};

/** Цена постройки за монеты: столько часов дохода на её уровне */
const coinPrice = (level: number, hours: number) => roundPrice(incomePerHour(level) * hours);

const P = (id: string, ru: string, en: string, aboutRu: string, aboutEn: string, regionId: string, minLevel: number,
  price: number, limit: number, shift: Building["shift"], tint: string): Building =>
  ({ id, name: { ru, en }, about: { ru: aboutRu, en: aboutEn }, regionId, minLevel, currency: "pearls", price,
    income: Math.round((price / BUILD.paybackDays) * 10) / 10, limit, shift, tint });

const C = (id: string, ru: string, en: string, aboutRu: string, aboutEn: string, regionId: string, minLevel: number,
  hours: number, income: number, shift: Building["shift"], tint: string): Building =>
  ({ id, name: { ru, en }, about: { ru: aboutRu, en: aboutEn }, regionId, minLevel, currency: "coins",
    price: coinPrice(minLevel, hours), income, limit: 1, shift, tint });

export const BUILDINGS: Building[] = [
  P("b_bait_stall", "Прилавок с наживкой", "Bait stall", "Червь, мотыль и опарыш для соседей по берегу.", "Worms, bloodworm and maggots for the folks on the shore.",
    "lakeland", 1, 200, 2, { kind: "casts", n: 20 }, "#a8754a"),
  C("b_rowboats", "Прокат лодок", "Rowboat rental", "Пара вёсельных лодок у мостков. Строится за монеты.", "A couple of rowboats by the jetty. Built with coins.",
    "lakeland", 5, 25, 1, { kind: "casts", n: 25 }, "#6a8a5a"),
  P("b_smokehouse", "Коптильня", "Smokehouse", "Копчёная рыба расходится по всей округе.", "Smoked fish sells all around the area.",
    "lakeland", 8, 600, 2, { kind: "kg", n: 5 }, "#8a5a3a"),
  C("b_boat_station", "Лодочная станция", "Boat station", "Стоянка и ремонт лодок на реке. Строится за монеты.", "Mooring and boat repair on the river. Built with coins.",
    "bigriver", 15, 25, 2, { kind: "casts", n: 30 }, "#4f7a9a"),
  P("b_tackle_shop", "Магазин снастей", "Tackle shop", "Свой магазин: удочки, лески и крючки.", "Your own shop: rods, lines and hooks.",
    "bigriver", 20, 2000, 1, { kind: "fish", n: 15 }, "#c98a2a"),
  P("b_warehouse", "Купеческий склад", "Merchant warehouse", "Скупает улов оптом и везёт баржами по реке.", "Buys catch wholesale and ships it by barge.",
    "bigriver", 25, 3000, 1, { kind: "kg", n: 15 }, "#9a7a4a"),
  C("b_inn", "Горный приют", "Mountain lodge", "Ночлег для рыбаков у горных озёр. Строится за монеты.", "Lodging for anglers by the mountain lakes. Built with coins.",
    "highlands", 30, 25, 4, { kind: "fish", n: 25 }, "#8d8f86"),
  P("b_lighthouse", "Маяк", "Lighthouse", "Ведёт рыбацкие лодки домой, берёт плату за стоянку.", "Guides fishing boats home and charges for mooring.",
    "seaside", 32, 4000, 1, { kind: "sea", n: 8 }, "#e0e6ea"),
  P("b_trawler", "Рыболовное судно", "Fishing boat", "Своё судно: выходит в море за косяками.", "Your own boat that goes out for schools of fish.",
    "seaside", 35, 6000, 1, { kind: "sea", n: 10 }, "#4f97b6"),
  P("b_restaurant", "Рыбный ресторан", "Seafood restaurant", "Готовит из свежего улова, гости едут издалека.", "Cooks from fresh catch; guests come from afar.",
    "winter", 40, 8000, 1, { kind: "fish", n: 25 }, "#bfe0f2"),
  P("b_plantation", "Плантация у реки", "Riverside plantation", "Фрукты и пряности для коптилен и кухонь.", "Fruit and spices for smokehouses and kitchens.",
    "jungle", 48, 10000, 1, { kind: "kg", n: 30 }, "#3f8a4e"),
  P("b_cannery", "Рыбзавод", "Fish cannery", "Консервы на весь край. Нужен большой улов.", "Canned fish for the whole region. Needs a big catch.",
    "deepsea", 50, 15000, 1, { kind: "kg", n: 40 }, "#2a5f8a"),
  P("b_lab", "Научная станция", "Research station", "Учёные платят за наблюдения за рыбой Зоны.", "Scientists pay for observations of the Zone's fish.",
    "zone", 60, 20000, 1, { kind: "fish", n: 30 }, "#7a8a52"),
  P("b_resort", "Тропический курорт", "Tropical resort", "Отель с рыбалкой для богатых туристов.", "A fishing hotel for wealthy tourists.",
    "tropics", 70, 30000, 1, { kind: "sea", n: 20 }, "#e0b45a"),
  P("b_observatory", "Обсерватория", "Observatory", "На краю света, где ловят звёздных рыб.", "At the world's end, where star fish are caught.",
    "worldsend", 90, 45000, 1, { kind: "fish", n: 40 }, "#5a4a6a")
];
export const BUILDING_BY_ID: Record<string, Building> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

/** Доход в день на уровне при K = 1 */
export function buildingIncome(b: Building, level: number): number {
  return b.income * (1 + BUILD.levelIncome * (Math.min(BUILD.maxLevel, Math.max(1, level)) - 1));
}

/** Уровень игрока, нужный для уровня постройки */
export function buildingLevelReq(b: Building, level: number): number {
  return b.minLevel + BUILD.levelStep * (level - 1);
}

/** Улучшение до уровня next: цена в валюте постройки и материалы края */
export function upgradeCost(b: Building, next: number): { price: number; needs: Record<string, number> } {
  const mats = MATERIALS.filter((m) => typeof m.source === "object" && m.source.regionId === b.regionId);
  const common = mats.filter((m) => !m.rare), rare = mats.find((m) => m.rare);
  const needs: Record<string, number> = {};
  for (const m of common) needs[m.id] = 3 * (next - 1);
  if (rare && next >= 4) needs[rare.id] = next - 3;
  return { price: Math.round(b.price * BUILD.upgradeShare), needs };
}

/** Активность игрока за день: из неё считается, отработана ли смена */
export interface DayActivity { casts: number; fish: number; kg: number; sea: number }

export function shiftDone(b: Building, a: DayActivity): boolean {
  return a[b.shift.kind] >= b.shift.n;
}

/**
 * Коэффициент клёва за день: какую долю обещанного фонд может заплатить.
 * fund: что лежит в фонде (с резервом), owed: сколько обещано постройкам, отработавшим смену.
 */
export function biteRate(fund: number, owed: number): number {
  if (owed <= 0) return 1;
  return Math.max(0, Math.min(1, fund / owed));
}

/**
 * Можно ли выпустить ещё одну постройку с таким дневным доходом.
 * capacity: сумма доходов всех построек этого вида валюты; inflow: поступление в фонд в день.
 */
export function canIssue(o: { currency: Building["currency"]; income: number; capacity: number; inflow: number; fund: number; lastK: number }): boolean {
  const share = o.currency === "coins" ? BUILD.coinShare : 1 - BUILD.coinShare;
  if (o.lastK < 1) return false;
  if (o.fund < o.inflow * BUILD.reserveDays) return false;
  return o.capacity + o.income <= o.inflow * BUILD.issueMul * share;
}
