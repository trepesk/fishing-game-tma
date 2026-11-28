export type Lang = "ru" | "en";
export type Text = Record<Lang, string>;

export type Slot = "rod" | "reel" | "line" | "hook" | "bait";
export const SLOTS: Slot[] = ["rod", "reel", "line", "hook", "bait"];

export interface Fish {
  id: string;
  name: Text;
  /** Типичный диапазон веса, кг */
  minKg: number;
  maxKg: number;
  /** Цена за кг в монетах */
  pricePerKg: number;
  /** Агрессивность в борьбе 0..1 */
  power: number;
  /** Редкость 1 (частая) .. 5 (трофейная) */
  rarity: number;
}

export interface LocationSpawn {
  fishId: string;
  /** Базовый вес шанса */
  weight: number;
}

export interface Location {
  id: string;
  name: Text;
  description: Text;
  minLevel: number;
  /** Заповедник: только снасти за монеты */
  reserve: boolean;
  /** Путёвка на день, монеты */
  dailyFee: number;
  spawns: LocationSpawn[];
  /** Где на фоновой картинке линия горизонта: доля высоты от верха (0..1) */
  bgHorizon?: number;
  /** Какую точку картинки по ширине держать в центре кадра при обрезке (0..1), по умолчанию 0.5 */
  bgFocusX?: number;
  /** Регион на карте мира и место спота на карте региона (доли ширины и высоты, 0..1) */
  regionId: string;
  mapX: number;
  mapY: number;
  /** Дистанция заброса, м */
  castDistance: number;
}

export interface Region {
  id: string;
  name: Text;
}

interface GearBase {
  id: string;
  name: Text;
  /** Цена в монетах (если premium=false) или жемчуге (premium=true) */
  price: number;
  premium: boolean;
  minLevel: number;
  /** Цвета рисунка снасти: основной и акцент. По ним же красится удилище в сцене. */
  tint?: [string, string];
}

export interface Rod extends GearBase { slot: "rod"; maxKg: number }
export interface Reel extends GearBase { slot: "reel"; reelSpeed: number; drag: number }
export interface Line extends GearBase { slot: "line"; breakKg: number; visibility: number }
export interface Hook extends GearBase { slot: "hook"; minKg: number; maxKg: number }
export interface Bait extends GearBase {
  slot: "bait";
  /** Множители шанса по видам рыбы */
  attracts: Record<string, number>;
  /** Сколько штук в пачке */
  pack: number;
}

export type Gear = Rod | Reel | Line | Hook | Bait;

export interface Loadout {
  rod: string;
  reel: string;
  line: string;
  hook: string;
  bait: string;
}
