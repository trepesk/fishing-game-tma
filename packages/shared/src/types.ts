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
  /** Расчётный уровень игрока на этой локации: по нему считаются цена улова, опыт и путёвка */
  econLevel: number;
  /** Заповедник: только снасти за монеты */
  reserve: boolean;
  /** Путёвка на день, монеты */
  dailyFee: number;
  /** Платная локация: путёвка на день за жемчуг вместо монет */
  pearlFee?: number;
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
  /** Нужна лодка не ниже этого класса (см. data/boats.ts). Без поля ловят с берега. */
  boat?: number;
  /** Чьи картинки использовать: дальняя точка того же водоёма берёт фон основной локации */
  art?: string;
  /** Вода: пресная или море. В море ловят только морским удилищем, в пресной воде поплавочным и спиннингом. */
  water: Water;
}

export interface Boat {
  id: string;
  name: Text;
  /** Класс лодки: 1 надувная .. 6 экспедиционная яхта. Старший заменяет младшие. */
  cls: number;
  minLevel: number;
  /** Цена в монетах */
  price: number;
  /** Куда пускает, одной строкой */
  note: Text;
  tint: [string, string];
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

/**
 * Вид удилища. Удилища рисуются кодом на одной базе (apps/web/src/rodArt.ts), картинки не нужны:
 * новое удилище это новая строка параметров. Катушки на рисунке нет, она отдельная снасть.
 */
export interface RodLook {
  /** Цвет бланка и рисунок на нём */
  blank: string;
  pattern: "plain" | "bark" | "bamboo" | "carbon" | "spiral";
  /** Рукоять: материал, цвет, длина (1 = обычная), раздельная ли */
  grip: "wood" | "cork" | "eva";
  gripColor: string;
  gripLen: number;
  split?: boolean;
  /** Катушкодержатель: его нет у самых простых удилищ */
  seat: boolean;
  /** Цвет обмоток у колец и цвет металла (кольца, втулки, торец) */
  wraps: string;
  metal: string;
  guides: number;
  /** Толщина: 1 = обычное удилище, 1.3 = мощное */
  thick: number;
  /** Размер колец (1 = обычные): у поплавочных мелкие, у морских крупные */
  guideSize?: number;
  /** Вид колец: обычные или роликовые (морские) */
  guideType?: "ring" | "roller";
  /** Торец рукояти: обычный, шар (упор в живот) или крестовина под морской пояс */
  butt?: "cap" | "ball" | "gimbal";
  /** Длина передней рукояти над катушкодержателем (1 = обычная) */
  foreLen?: number;
  /** Число стыков колен на бланке (телескоп, штекер) */
  joints?: number;
  /** Цвет вершинки, если она окрашена отдельно */
  tip?: string;
}

/** Вид удилища: поплавочное, спиннинг, морское */
export type RodKind = "float" | "spin" | "sea";
export type Water = "fresh" | "sea";

export interface Rod extends GearBase { slot: "rod"; kind: RodKind; maxKg: number; look: RodLook }
/** maxKg: предел катушки. Рыба тяжелее может её сломать, и тем вероятнее, чем больше перегруз. */
export interface Reel extends GearBase { slot: "reel"; reelSpeed: number; drag: number; maxKg: number }
export interface Line extends GearBase { slot: "line"; breakKg: number; visibility: number }
export interface Hook extends GearBase { slot: "hook"; minKg: number; maxKg: number }
export interface Bait extends GearBase {
  slot: "bait";
  /** К какому виду удилища подходит: на поплавок не поставить блесну, на спиннинг червя */
  tackle: RodKind;
  /** Искусственная приманка: не тратится на заброс, теряется только при обрыве лески */
  lure?: boolean;
  /** Множители шанса по видам рыбы. Рыба, которой нет в списке, на эту приманку не клюёт. */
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
