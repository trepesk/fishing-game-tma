import { ECON, grossBetween, roundPrice } from "../economy";
import type { Boat } from "../types";

/**
 * Лодки. Второй замок на локациях после уровня: без лодки нужного класса туда не попасть.
 * Старший класс заменяет младшие. Лодка не даёт бонусов к ловле и не ломается.
 * Цена: доля заработка с предыдущего класса (ECON.share.boat), считается формулой.
 */
const RAW: Omit<Boat, "price">[] = [
  { id: "boat_inflatable", cls: 1, minLevel: 12, name: { ru: "Надувная лодка «Лягушка»", en: "Inflatable “Frog”" }, tint: ["#e07a3a", "#3b4652"],
    note: { ru: "Дальние точки на прудах и небольших озёрах", en: "Far spots on ponds and small lakes" } },
  { id: "boat_motor", cls: 2, minLevel: 25, name: { ru: "Моторная лодка «Чирок»", en: "Motorboat “Teal”" }, tint: ["#4f7f5a", "#d9d2bd"],
    note: { ru: "Большие озёра, реки и водохранилища", en: "Big lakes, rivers and reservoirs" } },
  { id: "boat_coastal", cls: 3, minLevel: 40, name: { ru: "Прибрежный катер «Баклан»", en: "Coastal Cutter “Cormorant”" }, tint: ["#e9eef2", "#2f6fb0"],
    note: { ru: "Заливы и море у берега", en: "Bays and inshore sea" } },
  { id: "boat_sea", cls: 4, minLevel: 60, name: { ru: "Морской катер «Буревестник»", en: "Sea Cutter “Petrel”" }, tint: ["#f2f4f6", "#14233a"],
    note: { ru: "Открытое море", en: "The open sea" } },
  { id: "boat_yacht", cls: 5, minLevel: 80, name: { ru: "Яхта «Альбатрос»", en: "Yacht “Albatross”" }, tint: ["#f7f3e8", "#d9b25a"],
    note: { ru: "Океан и особые места с гигантами", en: "The ocean and special spots with giants" } },
  { id: "boat_expedition", cls: 6, minLevel: 100, name: { ru: "Экспедиционная яхта «Полярная звезда»", en: "Expedition Yacht “Polaris”" }, tint: ["#1f3d55", "#e9eef2"],
    note: { ru: "Редкие океанские экспедиции", en: "Rare ocean expeditions" } }
];

export const BOATS: Boat[] = RAW.map((b, i) => ({
  ...b,
  price: roundPrice(ECON.share.boat * grossBetween(i === 0 ? 1 : RAW[i - 1]!.minLevel, b.minLevel))
}));

export const BOAT_BY_ID: Record<string, Boat> = Object.fromEntries(BOATS.map((b) => [b.id, b]));

/** Прокат на день: доля цены лодки */
export function rentPrice(b: Boat): number {
  return roundPrice(b.price * ECON.rentShare);
}

/** Класс лучшей лодки среди перечисленных (0 = лодки нет) */
export function boatClass(ids: Iterable<string>): number {
  let cls = 0;
  for (const id of ids) cls = Math.max(cls, BOAT_BY_ID[id]?.cls ?? 0);
  return cls;
}

/** Самая простая лодка, которая пускает на локацию с таким требованием */
export function boatForClass(cls: number): Boat | undefined {
  return BOATS.find((b) => b.cls >= cls);
}
