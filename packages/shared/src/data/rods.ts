import { AUTO, priceGear } from "../economy";
import type { Rod, RodLook } from "../types";

/**
 * Удилища. Три вида: поплавочные (ловля с поплавком), спиннинги (заброс и проводка, поплавка нет),
 * морские (без поплавка, только в море). Вид решает, какую приманку можно поставить и где можно ловить.
 * Рисунок строит код по полю look (apps/web/src/rodArt.ts): новое удилище это новая строка.
 */
type P = RodLook["pattern"];
type G = RodLook["grip"];
const look = (blank: string, pattern: P, grip: G, gripColor: string, wraps: string, metal: string, guides: number, thick: number, more: Partial<RodLook> = {}): RodLook =>
  ({ blank, pattern, grip, gripColor, gripLen: 1, seat: true, wraps, metal, guides, thick, ...more });

const CORK = "#c99a5e", EVA = "#1c1f24", STEEL = "#b9bec6", GOLD = "#d9b25a", GUN = "#5d646e";

// Поплавочные: тонкие и длинные, короткая рукоять, мелкие кольца или вовсе без них (глухая оснастка)
const F = { guideSize: 0.7 };
const FLOAT: Rod[] = [
  { id: "rod_hazel", slot: "rod", kind: "float", name: { ru: "Ореховый прут", en: "Hazel Stick" }, price: 0, premium: false, minLevel: 1, maxKg: 1.5,
    look: look("#9a6a3c", "bark", "wood", "#b08a5c", "#6b4a2a", "#8a7a62", 0, 0.9, { seat: false, gripLen: 0.5 }) },
  { id: "rod_willow", slot: "rod", kind: "float", name: { ru: "Ивовый хлыст", en: "Willow Switch" }, price: AUTO, premium: false, minLevel: 2, maxKg: 2,
    look: look("#7d8a4a", "bark", "wood", "#8f8f58", "#55602f", "#8a7a62", 0, 0.86, { seat: false, gripLen: 0.45, tip: "#b9c27a" }) },
  { id: "rod_bamboo", slot: "rod", kind: "float", name: { ru: "Бамбуковое", en: "Bamboo Pole" }, price: AUTO, premium: false, minLevel: 3, maxKg: 2.5,
    look: look("#d9b45a", "bamboo", "cork", "#c79a5c", "#7a2f1d", "#b08d57", 0, 0.95, { seat: false, gripLen: 0.8 }) },
  { id: "rod_bamboo2", slot: "rod", kind: "float", name: { ru: "Бамбук трёхколенный", en: "Three-Piece Bamboo" }, price: AUTO, premium: false, minLevel: 5, maxKg: 3.2,
    look: look("#c99a44", "bamboo", "cork", "#b98a52", "#2f5d3a", "#c9a45a", 3, 0.98, { ...F, seat: false, gripLen: 0.9, joints: 2 }) },
  { id: "rod_glass", slot: "rod", kind: "float", name: { ru: "Стеклопластик", en: "Fiberglass" }, price: AUTO, premium: false, minLevel: 7, maxKg: 4,
    look: look("#ece4c6", "plain", "cork", CORK, "#2f7d5b", STEEL, 4, 1, { ...F, gripLen: 0.9 }) },
  { id: "rod_tele", slot: "rod", kind: "float", name: { ru: "Телескоп «Странник»", en: "Telescopic “Wanderer”" }, price: AUTO, premium: false, minLevel: 10, maxKg: 5,
    look: look("#2f6fb0", "plain", "eva", "#22262d", "#f2c230", "#c8ced6", 5, 1, { ...F, joints: 3, gripLen: 0.9 }) },
  { id: "rod_tele2", slot: "rod", kind: "float", name: { ru: "Телескоп «Заводь»", en: "Telescopic “Backwater”" }, price: AUTO, premium: false, minLevel: 13, maxKg: 6,
    look: look("#7a2a2a", "plain", "eva", "#22262d", "#e8e2c8", "#9aa0a8", 5, 1, { ...F, joints: 4, gripLen: 0.9, tip: "#f2f4f6" }) },
  { id: "rod_composite", slot: "rod", kind: "float", name: { ru: "Композит «Излучина»", en: "Composite “River Bend”" }, price: AUTO, premium: false, minLevel: 16, maxKg: 7,
    look: look("#5c6b3a", "spiral", "cork", "#cfa468", "#d9772b", "#9aa0a8", 5, 1.02, { ...F, split: true, gripLen: 1.1 }) },
  { id: "rod_swift", slot: "rod", kind: "float", name: { ru: "Маховое «Стриж»", en: "Whip “Swift”" }, price: AUTO, premium: false, minLevel: 20, maxKg: 6,
    look: look("#2a2d33", "carbon", "eva", EVA, "#3aa6d9", GUN, 0, 0.84, { seat: false, gripLen: 0.7, joints: 4, tip: "#ff7a2b" }) },
  { id: "rod_bolo", slot: "rod", kind: "float", name: { ru: "Болонское «Омут»", en: "Bolognese “Whirlpool”" }, price: AUTO, premium: false, minLevel: 24, maxKg: 9,
    look: look("#1f2f4a", "carbon", "cork", CORK, "#c9ced6", "#d5dae0", 7, 0.94, { ...F, joints: 3 }) },
  { id: "rod_match", slot: "rod", kind: "float", name: { ru: "Матчевое «Перекат»", en: "Match “Riffle”" }, price: AUTO, premium: false, minLevel: 28, maxKg: 10,
    look: look("#3a3f47", "carbon", "cork", "#d6ad72", "#c8322f", STEEL, 9, 0.9, { guideSize: 0.6, gripLen: 1.25, split: true, tip: "#f2f4f6" }) },
  { id: "rod_carbon", slot: "rod", kind: "float", name: { ru: "Карбон «Иней»", en: "Carbon “Frost”" }, price: AUTO, premium: false, minLevel: 33, maxKg: 12,
    look: look("#e9eef2", "carbon", "eva", "#2b3a4a", "#3a78c2", "#c8ced6", 7, 0.94, { ...F, gripLen: 1.1 }) },
  { id: "rod_pole", slot: "rod", kind: "float", name: { ru: "Штекер «Штиль»", en: "Pole “Calm”" }, price: AUTO, premium: false, minLevel: 38, maxKg: 11,
    look: look("#1b3b36", "carbon", "eva", "#101418", "#37d6a0", GUN, 0, 0.88, { seat: false, gripLen: 0.6, joints: 6, tip: "#ffd23a" }) },
  { id: "rod_tench", slot: "rod", kind: "float", name: { ru: "Карповое поплавочное «Линь»", en: "Carp Float “Tench”" }, price: AUTO, premium: false, minLevel: 44, maxKg: 16,
    look: look("#3d4a24", "spiral", "cork", "#b98a52", "#d9b25a", GOLD, 6, 1.12, { guideSize: 0.85, gripLen: 1.3, split: true }) },
  { id: "rod_master", slot: "rod", kind: "float", name: { ru: "«Мастер поплавка»", en: "“Float Master”" }, price: AUTO, premium: false, minLevel: 50, maxKg: 20,
    look: look("#3b1f4d", "carbon", "wood", "#4a3327", "#d9b25a", GOLD, 8, 0.96, { ...F, gripLen: 1.15, tip: "#ff4a3a" }) }
];

// Спиннинги: короче и мощнее, длинная рукоять под две руки, крупные кольца
const S = { guideSize: 1.25 };
const SPIN: Rod[] = [
  { id: "spin_start", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Старт»", en: "Spinning “Starter”" }, price: AUTO, premium: false, minLevel: 8, maxKg: 5,
    look: look("#e6dcb8", "plain", "cork", CORK, "#b03a2e", STEEL, 5, 1.1, { ...S, gripLen: 1.3 }) },
  { id: "spin_perch", slot: "rod", kind: "spin", name: { ru: "Ультралайт «Окунь»", en: "Ultralight “Perch”" }, price: AUTO, premium: false, minLevel: 12, maxKg: 6,
    look: look("#3f8f4a", "plain", "cork", "#d6ad72", "#f2c230", "#c8ced6", 6, 0.95, { guideSize: 1.05, gripLen: 1.1, split: true, tip: "#f2f4f6" }) },
  { id: "spin_jig", slot: "rod", kind: "spin", name: { ru: "Джиговый «Бровка»", en: "Jig “Drop-Off”" }, price: AUTO, premium: false, minLevel: 17, maxKg: 9,
    look: look("#24272d", "carbon", "eva", EVA, "#f08a24", GUN, 6, 1.1, { ...S, gripLen: 1.5, split: true, tip: "#ffd23a" }) },
  { id: "spin_twitch", slot: "rod", kind: "spin", name: { ru: "Твичинговый «Молния»", en: "Twitching “Lightning”" }, price: AUTO, premium: false, minLevel: 22, maxKg: 11,
    look: look("#8a1f2a", "carbon", "cork", CORK, "#17191d", "#d5dae0", 6, 1.12, { ...S, gripLen: 1.25, butt: "ball" }) },
  { id: "spin_pike", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Щука»", en: "Spinning “Pike”" }, price: AUTO, premium: false, minLevel: 27, maxKg: 12,
    look: look("#1f3d33", "carbon", "cork", "#c9a26a", "#c9ced6", "#d5dae0", 6, 1.2, { ...S, gripLen: 1.5, split: true }) },
  { id: "spin_zander", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Судак»", en: "Spinning “Zander”" }, price: AUTO, premium: false, minLevel: 33, maxKg: 14,
    look: look("#2b3a55", "spiral", "eva", "#14181d", "#7fd0ff", STEEL, 7, 1.2, { ...S, gripLen: 1.55, tip: "#f2f4f6" }) },
  { id: "spin_asp", slot: "rod", kind: "spin", name: { ru: "Дальнобойный «Жерех»", en: "Long-Cast “Asp”" }, price: AUTO, premium: false, minLevel: 40, maxKg: 16,
    look: look("#d9dde2", "carbon", "eva", "#2a2e36", "#c8322f", GUN, 8, 1.15, { guideSize: 1.4, gripLen: 1.7, split: true }) },
  { id: "spin_taimen", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Таймень»", en: "Spinning “Taimen”" }, price: AUTO, premium: false, minLevel: 48, maxKg: 30,
    look: look("#5a2f1a", "spiral", "cork", "#b98a52", "#d9b25a", GOLD, 7, 1.32, { ...S, gripLen: 1.7, butt: "ball" }) },
  { id: "spin_catfish", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Сом»", en: "Spinning “Catfish”" }, price: AUTO, premium: false, minLevel: 58, maxKg: 60,
    look: look("#17191d", "carbon", "eva", "#17191d", "#9be22b", "#3a3f47", 7, 1.48, { guideSize: 1.4, gripLen: 1.9, foreLen: 1.6, butt: "ball" }) },
  { id: "spin_trophy", slot: "rod", kind: "spin", name: { ru: "Спиннинг «Трофей»", en: "Spinning “Trophy”" }, price: AUTO, premium: false, minLevel: 70, maxKg: 90,
    look: look("#0f1a2e", "carbon", "wood", "#3a2418", "#d9b25a", GOLD, 8, 1.42, { ...S, gripLen: 1.8, foreLen: 1.4, split: true, tip: "#d9b25a" }) }
];

// Морские: толстые, длинная рукоять с передним хватом, роликовые кольца, крестовина под пояс
const M = { guideType: "roller" as const, butt: "gimbal" as const };
const SEA: Rod[] = [
  { id: "sea_pier", slot: "rod", kind: "sea", name: { ru: "Пирсовое «Причал»", en: "Pier “Dock”" }, price: AUTO, premium: false, minLevel: 30, maxKg: 20,
    look: look("#e8e2c8", "plain", "eva", "#2b3a4a", "#2f6fb0", STEEL, 5, 1.3, { guideSize: 1.5, gripLen: 1.6, foreLen: 1.4 }) },
  { id: "sea_breeze", slot: "rod", kind: "sea", name: { ru: "Морское «Бриз»", en: "Sea “Breeze”" }, price: AUTO, premium: false, minLevel: 36, maxKg: 30,
    look: look("#3aa6d9", "plain", "eva", "#14233a", "#f2f4f6", "#c8ced6", 5, 1.36, { guideSize: 1.5, gripLen: 1.7, foreLen: 1.5, butt: "ball" }) },
  { id: "sea_surf", slot: "rod", kind: "sea", name: { ru: "Сёрфовое «Прибой»", en: "Surf “Breaker”" }, price: AUTO, premium: false, minLevel: 42, maxKg: 40,
    look: look("#f08a24", "spiral", "eva", "#17191d", "#17191d", GUN, 6, 1.3, { guideSize: 1.7, gripLen: 2.1, foreLen: 1.2, split: true, tip: "#f2f4f6" }) },
  { id: "sea_reef", slot: "rod", kind: "sea", name: { ru: "Лодочное «Риф»", en: "Boat “Reef”" }, price: AUTO, premium: false, minLevel: 48, maxKg: 60,
    look: look("#1b6b63", "carbon", "eva", "#101418", "#ffd23a", STEEL, 5, 1.5, { ...M, guideSize: 1.2, gripLen: 1.7, foreLen: 1.8 }) },
  { id: "sea_storm", slot: "rod", kind: "sea", name: { ru: "Морское «Шторм»", en: "Sea “Storm”" }, price: AUTO, premium: false, minLevel: 55, maxKg: 150,
    look: look("#2b3038", "carbon", "eva", "#17191d", "#c8322f", "#7d848e", 6, 1.58, { ...M, guideSize: 1.25, gripLen: 1.8, foreLen: 2 }) },
  { id: "sea_troll", slot: "rod", kind: "sea", name: { ru: "Троллинговое «Кильватер»", en: "Trolling “Wake”" }, price: AUTO, premium: false, minLevel: 62, maxKg: 450,
    look: look("#f2f4f6", "spiral", "eva", "#14233a", "#14233a", GOLD, 5, 1.64, { ...M, guideSize: 1.3, gripLen: 1.9, foreLen: 2.1 }) },
  { id: "sea_marlin", slot: "rod", kind: "sea", name: { ru: "«Марлин»", en: "“Marlin”" }, price: AUTO, premium: false, minLevel: 70, maxKg: 600,
    look: look("#12356b", "carbon", "wood", "#5a3a22", "#d9b25a", GOLD, 6, 1.7, { ...M, guideSize: 1.3, gripLen: 1.9, foreLen: 2.1 }) },
  { id: "sea_tuna", slot: "rod", kind: "sea", name: { ru: "«Синий тунец»", en: "“Bluefin”" }, price: AUTO, premium: false, minLevel: 78, maxKg: 750,
    look: look("#0f6fa8", "spiral", "eva", "#0d1520", "#e9eef2", "#d5dae0", 6, 1.78, { ...M, guideSize: 1.35, gripLen: 2, foreLen: 2.2 }) },
  { id: "sea_deep", slot: "rod", kind: "sea", name: { ru: "Глубоководное «Бездна»", en: "Deep-Sea “Abyss”" }, price: AUTO, premium: false, minLevel: 88, maxKg: 900,
    look: look("#141418", "carbon", "eva", "#0d0f12", "#8a3ff0", "#3a3f47", 5, 1.88, { ...M, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, tip: "#8a3ff0" }) },
  { id: "sea_wolf", slot: "rod", kind: "sea", name: { ru: "«Морской волк»", en: "“Sea Wolf”" }, price: AUTO, premium: false, minLevel: 100, maxKg: 1200,
    look: look("#f2f4f6", "carbon", "wood", "#2a1a12", "#14233a", GOLD, 6, 1.95, { ...M, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, tip: "#d9b25a" }) }
];

/**
 * Удилища за жемчуг: по два на вид. Буст доступен рано и держит как монетное на 20–40 уровней старше,
 * топ сильнее лучшего монетного своего вида. Необычная раскраска (paint) ложится на бланк и рукоять.
 * Пары удилище + катушка носят одно имя и одну раскраску. Жемчужные снасти не ломаются.
 * Цены высокие: жемчуг дают только турниры, задания (понемногу) и донат, за него же продаётся часть наживок.
 */
const PREMIUM: Rod[] = [
  { id: "rod_heron", slot: "rod", kind: "float", role: "boost", name: { ru: "Удилище «Серая цапля»", en: "“Grey Heron” Rod" }, price: 400, premium: true, minLevel: 5, maxKg: 14,
    look: look("#6f8296", "plain", "wood", "#4a3327", "#2b3a4a", GOLD, 6, 1.08, { ...F, gripLen: 1.15, paint: "gradient", second: "#c9d6e2" }) },
  { id: "rod_nacre", slot: "rod", kind: "float", role: "top", name: { ru: "Удилище «Перламутр»", en: "“Nacre” Rod" }, price: 2200, premium: true, minLevel: 40, maxKg: 26,
    look: look("#f4f1ec", "plain", "wood", "#3a2418", GOLD, GOLD, 8, 0.98, { guideSize: 0.75, gripLen: 1.2, split: true, tip: "#7fd0ff", paint: "pearl" }) },
  { id: "spin_kingfisher", slot: "rod", kind: "spin", role: "boost", name: { ru: "Спиннинг «Зимородок»", en: "Spinning “Kingfisher”" }, price: 600, premium: true, minLevel: 10, maxKg: 16,
    look: look("#1f8fd0", "plain", "cork", "#d6ad72", "#ff8a2b", "#e9eef2", 6, 1.1, { ...S, gripLen: 1.4, split: true, tip: "#ff8a2b", paint: "gradient", second: "#ff8a2b" }) },
  { id: "spin_bulat", slot: "rod", kind: "spin", role: "top", name: { ru: "Спиннинг «Булат»", en: "Spinning “Bulat”" }, price: 3600, premium: true, minLevel: 58, maxKg: 120,
    look: look("#6d7480", "plain", "wood", "#2a1a12", "#c8322f", GOLD, 8, 1.42, { guideSize: 1.35, gripLen: 1.8, foreLen: 1.4, split: true, butt: "ball", tip: "#c8322f", paint: "damascus" }) },
  { id: "sea_moray", slot: "rod", kind: "sea", role: "boost", name: { ru: "Морское «Мурена»", en: "Sea “Moray”" }, price: 900, premium: true, minLevel: 32, maxKg: 150,
    look: look("#3d6b2a", "plain", "eva", "#1a2a14", "#ffd23a", "#d5dae0", 6, 1.45, { ...M, guideSize: 1.3, gripLen: 1.7, foreLen: 1.6, tip: "#ffd23a", paint: "scales", second: "#1f3315" }) },
  { id: "sea_kraken", slot: "rod", kind: "sea", role: "top", name: { ru: "Морское «Кракен»", en: "Sea “Kraken”" }, price: 5500, premium: true, minLevel: 85, maxKg: 1500,
    look: look("#3b1a6b", "plain", "eva", "#0d0f12", "#37d6a0", GOLD, 6, 1.95, { ...M, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, tip: "#37d6a0", paint: "gradient", second: "#0f8a8a" }) }
];

/** Цены удилищ за монеты считает формула (economy.ts): доля заработка с прошлой ступени того же вида */
export const RODS: Rod[] = priceGear([...FLOAT, ...PREMIUM, ...SPIN, ...SEA]);
