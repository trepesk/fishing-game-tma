import type { RodLook, Text } from "@bite/shared";

/**
 * Черновик линейки из 35 удилищ за монеты для демо (/?demo=rods). В игру пока не подключён:
 * когда линейка утверждена, строки переносятся в packages/shared/src/data/gear.ts.
 * Три вида: поплавочные (ловля с поплавком), спиннинги (заброс и проводка, поплавка нет), морские (без поплавка, на гигантов).
 */
export type RodKind = "float" | "spin" | "sea";
export interface DraftRod { id: string; kind: RodKind; name: Text; level: number; maxKg: number; price: number; look: RodLook }

type P = RodLook["pattern"];
type G = RodLook["grip"];
const look = (blank: string, pattern: P, grip: G, gripColor: string, wraps: string, metal: string, guides: number, thick: number, more: Partial<RodLook> = {}): RodLook =>
  ({ blank, pattern, grip, gripColor, gripLen: 1, seat: true, wraps, metal, guides, thick, ...more });

const CORK = "#c99a5e", EVA = "#1c1f24", STEEL = "#b9bec6", GOLD = "#d9b25a", GUN = "#5d646e";

// Поплавочные: тонкие и длинные, короткая рукоять, мелкие кольца или вовсе без них (глухая оснастка)
const F = { guideSize: 0.7 };
const FLOAT: DraftRod[] = [
  { id: "rod_hazel", kind: "float", name: { ru: "Ореховый прут", en: "Hazel Stick" }, level: 1, maxKg: 1.5, price: 0,
    look: look("#9a6a3c", "bark", "wood", "#b08a5c", "#6b4a2a", "#8a7a62", 0, 0.9, { seat: false, gripLen: 0.5 }) },
  { id: "rod_willow", kind: "float", name: { ru: "Ивовый хлыст", en: "Willow Switch" }, level: 2, maxKg: 2, price: 80,
    look: look("#7d8a4a", "bark", "wood", "#8f8f58", "#55602f", "#8a7a62", 0, 0.86, { seat: false, gripLen: 0.45, tip: "#b9c27a" }) },
  { id: "rod_bamboo", kind: "float", name: { ru: "Бамбуковое", en: "Bamboo Pole" }, level: 3, maxKg: 2.5, price: 150,
    look: look("#d9b45a", "bamboo", "cork", "#c79a5c", "#7a2f1d", "#b08d57", 0, 0.95, { seat: false, gripLen: 0.8 }) },
  { id: "rod_bamboo2", kind: "float", name: { ru: "Бамбук трёхколенный", en: "Three-Piece Bamboo" }, level: 5, maxKg: 3.2, price: 320,
    look: look("#c99a44", "bamboo", "cork", "#b98a52", "#2f5d3a", "#c9a45a", 3, 0.98, { ...F, seat: false, gripLen: 0.9, joints: 2 }) },
  { id: "rod_glass", kind: "float", name: { ru: "Стеклопластик", en: "Fiberglass" }, level: 7, maxKg: 4, price: 600,
    look: look("#ece4c6", "plain", "cork", CORK, "#2f7d5b", STEEL, 4, 1, { ...F, gripLen: 0.9 }) },
  { id: "rod_tele", kind: "float", name: { ru: "Телескоп «Странник»", en: "Telescopic “Wanderer”" }, level: 10, maxKg: 5, price: 1000,
    look: look("#2f6fb0", "plain", "eva", "#22262d", "#f2c230", "#c8ced6", 5, 1, { ...F, joints: 3, gripLen: 0.9 }) },
  { id: "rod_tele2", kind: "float", name: { ru: "Телескоп «Заводь»", en: "Telescopic “Backwater”" }, level: 13, maxKg: 6, price: 1600,
    look: look("#7a2a2a", "plain", "eva", "#22262d", "#e8e2c8", "#9aa0a8", 5, 1, { ...F, joints: 4, gripLen: 0.9, tip: "#f2f4f6" }) },
  { id: "rod_composite", kind: "float", name: { ru: "Композит «Излучина»", en: "Composite “River Bend”" }, level: 16, maxKg: 7, price: 2400,
    look: look("#5c6b3a", "spiral", "cork", "#cfa468", "#d9772b", "#9aa0a8", 5, 1.02, { ...F, split: true, gripLen: 1.1 }) },
  { id: "rod_swift", kind: "float", name: { ru: "Маховое «Стриж»", en: "Whip “Swift”" }, level: 20, maxKg: 6, price: 3400,
    look: look("#2a2d33", "carbon", "eva", EVA, "#3aa6d9", GUN, 0, 0.84, { seat: false, gripLen: 0.7, joints: 4, tip: "#ff7a2b" }) },
  { id: "rod_bolo", kind: "float", name: { ru: "Болонское «Омут»", en: "Bolognese “Whirlpool”" }, level: 24, maxKg: 9, price: 4800,
    look: look("#1f2f4a", "carbon", "cork", CORK, "#c9ced6", "#d5dae0", 7, 0.94, { ...F, joints: 3 }) },
  { id: "rod_match", kind: "float", name: { ru: "Матчевое «Перекат»", en: "Match “Riffle”" }, level: 28, maxKg: 10, price: 6500,
    look: look("#3a3f47", "carbon", "cork", "#d6ad72", "#c8322f", STEEL, 9, 0.9, { guideSize: 0.6, gripLen: 1.25, split: true, tip: "#f2f4f6" }) },
  { id: "rod_frost", kind: "float", name: { ru: "Карбон «Иней»", en: "Carbon “Frost”" }, level: 33, maxKg: 12, price: 9000,
    look: look("#e9eef2", "carbon", "eva", "#2b3a4a", "#3a78c2", "#c8ced6", 7, 0.94, { ...F, gripLen: 1.1 }) },
  { id: "rod_pole", kind: "float", name: { ru: "Штекер «Штиль»", en: "Pole “Calm”" }, level: 38, maxKg: 11, price: 12500,
    look: look("#1b3b36", "carbon", "eva", "#101418", "#37d6a0", GUN, 0, 0.88, { seat: false, gripLen: 0.6, joints: 6, tip: "#ffd23a" }) },
  { id: "rod_tench", kind: "float", name: { ru: "Карповое поплавочное «Линь»", en: "Carp Float “Tench”" }, level: 44, maxKg: 16, price: 17000,
    look: look("#3d4a24", "spiral", "cork", "#b98a52", "#d9b25a", GOLD, 6, 1.12, { guideSize: 0.85, gripLen: 1.3, split: true }) },
  { id: "rod_master", kind: "float", name: { ru: "«Мастер поплавка»", en: "“Float Master”" }, level: 50, maxKg: 20, price: 24000,
    look: look("#3b1f4d", "carbon", "wood", "#4a3327", "#d9b25a", GOLD, 8, 0.96, { ...F, gripLen: 1.15, tip: "#ff4a3a" }) }
];

// Спиннинги: короче и мощнее, длинная рукоять под две руки, крупные кольца
const S = { guideSize: 1.25 };
const SPIN: DraftRod[] = [
  { id: "spin_start", kind: "spin", name: { ru: "Спиннинг «Старт»", en: "Spinning “Starter”" }, level: 8, maxKg: 4, price: 900,
    look: look("#e6dcb8", "plain", "cork", CORK, "#b03a2e", STEEL, 5, 1.1, { ...S, gripLen: 1.3 }) },
  { id: "spin_perch", kind: "spin", name: { ru: "Ультралайт «Окунь»", en: "Ultralight “Perch”" }, level: 12, maxKg: 3, price: 1500,
    look: look("#3f8f4a", "plain", "cork", "#d6ad72", "#f2c230", "#c8ced6", 6, 0.95, { guideSize: 1.05, gripLen: 1.1, split: true, tip: "#f2f4f6" }) },
  { id: "spin_jig", kind: "spin", name: { ru: "Джиговый «Бровка»", en: "Jig “Drop-Off”" }, level: 17, maxKg: 7, price: 2800,
    look: look("#24272d", "carbon", "eva", EVA, "#f08a24", GUN, 6, 1.1, { ...S, gripLen: 1.5, split: true, tip: "#ffd23a" }) },
  { id: "spin_twitch", kind: "spin", name: { ru: "Твичинговый «Молния»", en: "Twitching “Lightning”" }, level: 22, maxKg: 8, price: 4200,
    look: look("#8a1f2a", "carbon", "cork", CORK, "#17191d", "#d5dae0", 6, 1.12, { ...S, gripLen: 1.25, butt: "ball" }) },
  { id: "spin_pike", kind: "spin", name: { ru: "Спиннинг «Щука»", en: "Spinning “Pike”" }, level: 27, maxKg: 12, price: 6000,
    look: look("#1f3d33", "carbon", "cork", "#c9a26a", "#c9ced6", "#d5dae0", 6, 1.2, { ...S, gripLen: 1.5, split: true }) },
  { id: "spin_zander", kind: "spin", name: { ru: "Спиннинг «Судак»", en: "Spinning “Zander”" }, level: 33, maxKg: 14, price: 8500,
    look: look("#2b3a55", "spiral", "eva", "#14181d", "#7fd0ff", STEEL, 7, 1.2, { ...S, gripLen: 1.55, tip: "#f2f4f6" }) },
  { id: "spin_asp", kind: "spin", name: { ru: "Дальнобойный «Жерех»", en: "Long-Cast “Asp”" }, level: 40, maxKg: 16, price: 12000,
    look: look("#d9dde2", "carbon", "eva", "#2a2e36", "#c8322f", GUN, 8, 1.15, { guideSize: 1.4, gripLen: 1.7, split: true }) },
  { id: "spin_taimen", kind: "spin", name: { ru: "Спиннинг «Таймень»", en: "Spinning “Taimen”" }, level: 48, maxKg: 30, price: 18000,
    look: look("#5a2f1a", "spiral", "cork", "#b98a52", "#d9b25a", GOLD, 7, 1.32, { ...S, gripLen: 1.7, butt: "ball" }) },
  { id: "spin_catfish", kind: "spin", name: { ru: "Спиннинг «Сом»", en: "Spinning “Catfish”" }, level: 58, maxKg: 60, price: 28000,
    look: look("#17191d", "carbon", "eva", "#17191d", "#9be22b", "#3a3f47", 7, 1.48, { guideSize: 1.4, gripLen: 1.9, foreLen: 1.6, butt: "ball" }) },
  { id: "spin_trophy", kind: "spin", name: { ru: "Спиннинг «Трофей»", en: "Spinning “Trophy”" }, level: 70, maxKg: 90, price: 45000,
    look: look("#0f1a2e", "carbon", "wood", "#3a2418", "#d9b25a", GOLD, 8, 1.42, { ...S, gripLen: 1.8, foreLen: 1.4, split: true, tip: "#d9b25a" }) }
];

// Морские: толстые, длинная рукоять с передним хватом, роликовые кольца, крестовина под пояс
const M = { guideType: "roller" as const, butt: "gimbal" as const };
const SEA: DraftRod[] = [
  { id: "sea_pier", kind: "sea", name: { ru: "Пирсовое «Причал»", en: "Pier “Dock”" }, level: 30, maxKg: 20, price: 7000,
    look: look("#e8e2c8", "plain", "eva", "#2b3a4a", "#2f6fb0", STEEL, 5, 1.3, { guideSize: 1.5, gripLen: 1.6, foreLen: 1.4 }) },
  { id: "sea_breeze", kind: "sea", name: { ru: "Морское «Бриз»", en: "Sea “Breeze”" }, level: 36, maxKg: 30, price: 10500,
    look: look("#3aa6d9", "plain", "eva", "#14233a", "#f2f4f6", "#c8ced6", 5, 1.36, { guideSize: 1.5, gripLen: 1.7, foreLen: 1.5, butt: "ball" }) },
  { id: "sea_surf", kind: "sea", name: { ru: "Сёрфовое «Прибой»", en: "Surf “Breaker”" }, level: 42, maxKg: 40, price: 15000,
    look: look("#f08a24", "spiral", "eva", "#17191d", "#17191d", GUN, 6, 1.3, { guideSize: 1.7, gripLen: 2.1, foreLen: 1.2, split: true, tip: "#f2f4f6" }) },
  { id: "sea_reef", kind: "sea", name: { ru: "Лодочное «Риф»", en: "Boat “Reef”" }, level: 48, maxKg: 60, price: 21000,
    look: look("#1b6b63", "carbon", "eva", "#101418", "#ffd23a", STEEL, 5, 1.5, { ...M, guideSize: 1.2, gripLen: 1.7, foreLen: 1.8 }) },
  { id: "sea_storm", kind: "sea", name: { ru: "Морское «Шторм»", en: "Sea “Storm”" }, level: 55, maxKg: 90, price: 30000,
    look: look("#2b3038", "carbon", "eva", "#17191d", "#c8322f", "#7d848e", 6, 1.58, { ...M, guideSize: 1.25, gripLen: 1.8, foreLen: 2 }) },
  { id: "sea_troll", kind: "sea", name: { ru: "Троллинговое «Кильватер»", en: "Trolling “Wake”" }, level: 62, maxKg: 130, price: 42000,
    look: look("#f2f4f6", "spiral", "eva", "#14233a", "#14233a", GOLD, 5, 1.64, { ...M, guideSize: 1.3, gripLen: 1.9, foreLen: 2.1 }) },
  { id: "sea_marlin", kind: "sea", name: { ru: "«Марлин»", en: "“Marlin”" }, level: 70, maxKg: 200, price: 60000,
    look: look("#12356b", "carbon", "wood", "#5a3a22", "#d9b25a", GOLD, 6, 1.7, { ...M, guideSize: 1.3, gripLen: 1.9, foreLen: 2.1 }) },
  { id: "sea_tuna", kind: "sea", name: { ru: "«Синий тунец»", en: "“Bluefin”" }, level: 78, maxKg: 320, price: 85000,
    look: look("#0f6fa8", "spiral", "eva", "#0d1520", "#e9eef2", "#d5dae0", 6, 1.78, { ...M, guideSize: 1.35, gripLen: 2, foreLen: 2.2 }) },
  { id: "sea_deep", kind: "sea", name: { ru: "Глубоководное «Бездна»", en: "Deep-Sea “Abyss”" }, level: 88, maxKg: 500, price: 120000,
    look: look("#141418", "carbon", "eva", "#0d0f12", "#8a3ff0", "#3a3f47", 5, 1.88, { ...M, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, tip: "#8a3ff0" }) },
  { id: "sea_wolf", kind: "sea", name: { ru: "«Морской волк»", en: "“Sea Wolf”" }, level: 100, maxKg: 800, price: 180000,
    look: look("#f2f4f6", "carbon", "wood", "#2a1a12", "#14233a", GOLD, 6, 1.95, { ...M, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, tip: "#d9b25a" }) }
];

export const DRAFT_RODS: DraftRod[] = [...FLOAT, ...SPIN, ...SEA];
/**
 * Правила совместимости (план для игры): вид удилища решает, какую приманку можно поставить и где можно ловить.
 * Какая рыба клюёт, решает приманка: у каждой свой список рыб.
 */
export const KIND_TITLE: Record<RodKind, { title: string; note: string; baits: string; waters: string }> = {
  float: { title: "Поплавочные", note: "Ловля с поплавком: ждём поклёвку и подсекаем.", baits: "червь, мякиш, опарыш, кукуруза, живец. Блесну поставить нельзя", waters: "пруды, озёра, реки. В море не закинуть" },
  spin: { title: "Спиннинги", note: "Поплавка нет: заброс и проводка, рыба может и не взять.", baits: "блёсны, воблеры, силикон. Червя и мякиш поставить нельзя", waters: "пруды, озёра, реки" },
  sea: { title: "Морские", note: "Без поплавка, на крупную и гигантскую рыбу.", baits: "пилькеры, троллинговые приманки, кальмар, сельдь", waters: "только моря, океаны, проливы" }
};
