export type Lang = "ru" | "en";
export type Text = Record<Lang, string>;

export type Slot = "rod" | "reel" | "line" | "hook" | "bait";
export const SLOTS: Slot[] = ["rod", "reel", "line", "hook", "bait"];
/** Все полки снаряжения: к обязательным слотам добавляется необязательный подхват (подсак, багор, гарпун) */
export type GearSlot = Slot | "landing";
export const GEAR_SLOTS: GearSlot[] = [...SLOTS, "landing"];
/** Все полки магазина и рюкзака: снаряжение плюс прикормка, которую не надевают, а бросают */
export type ItemSlot = GearSlot | "chum";
export const ITEM_SLOTS: ItemSlot[] = [...GEAR_SLOTS, "chum"];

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
  /** Эталонная снасть для расчёта экономики. По умолчанию поплавок в пресной воде; спиннинг ставим там, где основная рыба хищная и крупная */
  refKind?: "float" | "spin";
  /** Заповедник: только снасти за монеты */
  reserve: boolean;
  /** Путёвка на день, монеты */
  dailyFee: number;
  /** Платная локация: цена пропуска на сутки за жемчуг вместо монет. Другие сроки считает pearlPassPrice */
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
  /** Место региона на общей карте мира, доли ширины и высоты */
  worldX: number;
  worldY: number;
  /** Регион ещё не открыт: локаций нет, на карте мира стоит метка «Скоро» с уровнями */
  soon?: [number, number];
  /** Цвет метки региона без картинки */
  tint?: string;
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
  /** Снасти за жемчуг: буст на ранней и средней стадии или топ своего вида */
  role?: PearlRole;
}

export type PearlRole = "boost" | "top";

/**
 * Вид удилища. Удилища рисуются кодом на одной базе (apps/web/src/rodArt.ts), картинки не нужны:
 * новое удилище это новая строка параметров. Катушки на рисунке нет, она отдельная снасть.
 */
/** Необычные раскраски снастей за жемчуг (рисует apps/web/src/paintArt.ts) */
export type Paint =
  /** Перламутр: переливы розового, голубого и сиреневого, как у раковины */
  | "pearl"
  /** Анодированный градиент из основного цвета во второй */
  | "gradient"
  /** Чешуя, как у рыбы */
  | "scales"
  /** Дамасская сталь: текучие светлые и тёмные волны */
  | "damascus";

export interface PaintSpec { paint?: Paint; /** второй цвет для градиента и чешуи */ second?: string }

/** Вид катушки: рисует apps/web/src/reelArt.ts */
export type ReelType =
  /** Проводочная (инерционная): круглый барабан, ось поперёк удилища, видна щека с ручками */
  | "pin"
  /** Безынерционная: корпус, ротор с дужкой лесоукладывателя, шпуля вдоль удилища */
  | "spin"
  /** Кастинговый мультипликатор: низкий профиль, звезда фрикциона, двойная ручка */
  | "bait"
  /** Морской мультипликатор: круглые щёки, звезда фрикциона, одна большая ручка */
  | "multi"
  /** Троллинговая катушка с рычажным фрикционом */
  | "lever";

export interface ReelLook extends PaintSpec {
  type: ReelType;
  body: string;
  accent: string;
  metal: string;
  /** Цвет лески на шпуле */
  line: string;
  /** Цвет ручки (кноба) */
  knob: string;
  /** Размер, 1 = обычный */
  size: number;
  /** Деревянная щека (для проводочных) */
  wood?: boolean;
  /** Отверстия в щеке или шпуле, штук */
  holes?: number;
  /** Ручка: шар, Т-образная, плоская лопасть */
  knobShape?: "ball" | "t" | "paddle";
  /** Круглый корпус вместо низкого профиля (для bait) */
  round?: boolean;
  /** Длинная конусная шпуля дальнего заброса */
  longCast?: boolean;
  /** Задний фрикцион (для spin) */
  rearDrag?: boolean;
  /**
   * Класс отделки 0..4: чем дороже катушка, тем больше деталей. 0 штампованная и простая,
   * 2 точёная (отверстия, винты, фрезерованная рукоятка), 4 премиум (карбон, гравировка, золото, камень).
   */
  tier?: number;
}

export interface RodLook extends PaintSpec {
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
/** Катушки делятся по видам удилищ, как и удилища */
export interface Reel extends GearBase { slot: "reel"; kind: RodKind; reelSpeed: number; drag: number; maxKg: number; look: ReelLook }
/** Семейство лески: рисует apps/web/src/lineArt.ts, по нему же вкладки в магазине */
export type LineType =
  /** Монолеска: прозрачная или цветная, дешёвая, средняя заметность */
  | "mono"
  /** Флюорокарбон: почти невидим в воде, но слабее шнура того же уровня */
  | "fluoro"
  /** Плетёный шнур: прочный, но заметный */
  | "braid"
  /** Толстый морской шнур */
  | "sea"
  /** Стальной трос для самых крупных морских рыб */
  | "cable";

export interface LineLook extends PaintSpec {
  type: LineType;
  /** Цвет лески */
  line: string;
  /** Метровые метки на шнуре, камень у премиум, хомуты у троса */
  line2?: string;
  /** Цвет щёчек шпули */
  spool: string;
  /** Цвет этикетки */
  label: string;
  /** Размер, 1 = обычный */
  size: number;
  /** Класс отделки 0..4, как у катушек */
  tier?: number;
  /** Паутина на щёчке и перламутровый отлив лески (жемчужная «Паутина») */
  web?: boolean;
}

/** Вид крючка: рисует apps/web/src/tackleArt.ts */
export type HookType =
  /** Обычный одинарный с колечком */
  | "single"
  /** Карповый: загнутое внутрь цевьё, широкий изгиб */
  | "carp"
  /** Офсетный: излом цевья под силиконовую приманку */
  | "offset"
  /** Тройник */
  | "treble"
  /** Круглый морской: жало загнуто к цевью, рыба сама засекается в угол рта */
  | "circle"
  /** Двойник */
  | "double";

export interface HookLook extends PaintSpec {
  type: HookType;
  /** Цвет покрытия: бронза, никель, чёрный, золото, красный */
  metal: string;
  /** Размер на картинке, 1 = средний */
  size: number;
  /** Ушко: колечко или лопатка */
  eye?: "ring" | "spade";
  /** Класс отделки 0..4 */
  tier?: number;
  /** Камень у ушка (жемчужные) */
  gem?: string;
}

/** Вид наживки или приманки: рисует apps/web/src/tackleArt.ts */
export type BaitType =
  // натуральные
  | "worm" | "crawler" | "maggot" | "bloodworm" | "bread" | "dough" | "corn" | "pea" | "boilie" | "pellet"
  | "crayfish" | "frog" | "livefish" | "shrimp" | "squid" | "seaworm" | "mussel"
  // металл
  | "spinner" | "spoon" | "pilker" | "spinnerbait"
  // силикон
  | "twister" | "vibrotail" | "softworm" | "softfrog" | "swimbait"
  // жёсткие
  | "minnow" | "crank" | "popper" | "walker" | "rattlin" | "glide" | "mouse"
  // морские
  | "sabiki" | "squidjig" | "octopus" | "skirt";

export interface BaitLook extends PaintSpec {
  type: BaitType;
  /** Основной цвет (спина у воблера, лепесток у блесны, тело у силикона) */
  body: string;
  /** Брюхо или второй цвет */
  belly?: string;
  /** Акцент: глаз, полосы, бусины, юбка */
  accent?: string;
  /** Металл фурнитуры: крючки, кольца, лепесток */
  metal?: string;
  /** Рисунок на теле */
  pattern?: "plain" | "stripes" | "dots" | "holo" | "firetiger" | "scales" | "glitter";
  /** Размер, 1 = обычный */
  size: number;
  /** Класс отделки 0..4 */
  tier?: number;
  /** Камень или свечение (жемчужные) */
  gem?: string;
  /** Светится в темноте */
  glow?: boolean;
}

export interface Line extends GearBase { slot: "line"; breakKg: number; visibility: number; look: LineLook }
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
  /** Трофейная наживка за жемчуг: рыба берёт крупнее. 1 обычная, 2 заметно крупнее. */
  trophy?: number;
}

/** Чем подхватывают рыбу у берега: подсак для мелкой, багор для крупной, гарпун для морских гигантов */
export type LandingKind = "net" | "gaff" | "harpoon";
/**
 * Подхват. Рыба считается пойманной, когда подошла на reachM метров, если её вес от minKg до maxKg.
 * Необязательный слот: не ломается, не расходуется, нажимать ничего не нужно.
 */
export interface Landing extends GearBase { slot: "landing"; kind: LandingKind; reachM: number; minKg: number; maxKg: number; seaOnly?: boolean }

/**
 * Прикормка: расходник, бросают в локации, действует hours часов только на ней.
 * targets: рыба, на которую она работает; без списка работает на всю рыбу локации (прикормка за жемчуг).
 * Своей рыбе поднимает частоту (boost) и потолок шанса (capMul), и рыба берёт крупнее (trophy, как у наживки).
 * С прикормкой на всю рыбу клюёт и та, которой наживка не по вкусу.
 */
export interface Chum extends GearBase {
  slot: "chum"; hours: number; targets?: string[]; regionId?: string; boost: number; capMul: number; trophy: number;
  /** Делается только в мастерской из материалов, в магазине не продаётся */
  craftOnly?: boolean;
}

export type Gear = Rod | Reel | Line | Hook | Bait | Landing | Chum;

export interface Loadout {
  rod: string;
  reel: string;
  line: string;
  hook: string;
  bait: string;
  /** Подхват: подсак, багор или гарпун. Может не быть. */
  landing?: string;
  /** Прикормка, которая действовала в момент заброса. Ставит только сервер, в снаряжении игрока её нет. */
  chum?: string;
}
