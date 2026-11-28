import type { Location, Region } from "../types";

export const LOCATIONS: Location[] = [
  {
    id: "reed_pond",
    name: { ru: "Камышовый пруд", en: "Reed Pond" },
    description: {
      ru: "Тихий деревенский пруд. Здесь все начинают.",
      en: "A quiet village pond where everyone starts out."
    },
    minLevel: 1,
    reserve: false,
    dailyFee: 0,
    castDistance: 14,
    bgHorizon: 0.48,
    regionId: "lakeland", mapX: 0.6, mapY: 0.74,
    spawns: [
      { fishId: "crucian", weight: 40 },
      { fishId: "roach", weight: 30 },
      { fishId: "perch", weight: 20 },
      { fishId: "rudd", weight: 12 },
      { fishId: "tench", weight: 5 }
    ]
  },
  {
    id: "alder_creek",
    name: { ru: "Ольховая протока", en: "Alder Creek" },
    description: {
      ru: "Заповедник с течением. Только снасти за монеты, здесь проходят бесплатные турниры.",
      en: "A protected stream with current. Coin gear only; free tournaments are held here."
    },
    minLevel: 3,
    reserve: true,
    dailyFee: 20,
    castDistance: 18,
    bgHorizon: 0.57,
    regionId: "lakeland", mapX: 0.3, mapY: 0.5,
    spawns: [
      { fishId: "dace", weight: 30 },
      { fishId: "gudgeon", weight: 25 },
      { fishId: "chub", weight: 20 },
      { fishId: "ide", weight: 15 },
      { fishId: "perch", weight: 15 },
      { fishId: "asp", weight: 3 }
    ]
  },
  {
    id: "mill_pool",
    name: { ru: "Мельничный омут", en: "Mill Pool" },
    description: {
      ru: "Глубокий омут у старой мельницы. Лещ, карп и щука.",
      en: "A deep pool by the old mill. Bream, carp and pike."
    },
    minLevel: 8,
    reserve: false,
    dailyFee: 60,
    castDistance: 24,
    bgHorizon: 0.62,
    regionId: "lakeland", mapX: 0.66, mapY: 0.24,
    bgFocusX: 0.42,
    spawns: [
      { fishId: "bream", weight: 30 },
      { fishId: "silverbream", weight: 25 },
      { fishId: "carp", weight: 14 },
      { fishId: "tench", weight: 12 },
      { fishId: "pike", weight: 6 },
      { fishId: "eel", weight: 2 }
    ]
  }
];

export const LOCATION_BY_ID: Record<string, Location> = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

/** Регионы карты мира. Новый регион: добавить сюда и указать его regionId у локаций. Картинка карты: apps/web/public/maps/<id>.jpg */
export const REGIONS: Region[] = [
  { id: "lakeland", name: { ru: "Озёрный край", en: "Lake Country" } }
];
