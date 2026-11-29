/**
 * Катушки для демо (/?demo=reels). Пока в игру не встроены: живут здесь, а не в packages/shared.
 * Три вида, как у удилищ: поплавочные, спиннинговые, морские. Цены считает та же формула (priceGear),
 * отдельно для каждого вида: доля заработка с прошлой катушки того же вида.
 * id, уровни и пределы восьми катушек из игры (data/gear.ts) сохранены, остальные новые.
 */
import { AUTO, priceGear, type Reel, type RodKind } from "@bite/shared";
import type { ReelLook, ReelType } from "../reelArt";

/** Роль снасти за жемчуг: буст на ранней и средней стадии или топ своего вида */
export type PearlRole = "boost" | "top";
export interface DemoReel extends Reel { kind: RodKind; look: ReelLook; role?: PearlRole }

const STEEL = "#b9bec6", GOLD = "#d9b25a", GUN = "#5d646e", MONO = "#e6eef2";

const lk = (type: ReelType, body: string, accent: string, metal: string, knob: string, size: number, more: Partial<ReelLook> = {}): ReelLook =>
  ({ type, body, accent, metal, knob, size, line: MONO, ...more });

/**
 * Предел катушки в кг. Опорные точки взяты у катушек, которые уже есть в игре (data/gear.ts),
 * между ними плавно по уровню, у каждого вида своя кривая. Поплавочные слабее: рыба там мельче.
 */
const KG_POINTS: Record<RodKind, [number, number][]> = {
  // пресная вода: рыба мельче, предел растёт медленно
  float: [[1, 4], [4, 10], [12, 25], [50, 45], [100, 60]],
  spin: [[1, 6], [8, 12], [27, 30], [48, 60], [70, 130], [100, 160]],
  // море: опорные точки морских катушек из игры
  sea: [[1, 4], [27, 60], [42, 160], [60, 450], [80, 900], [100, 1500]]
};
const KG_FIXED: Record<string, number> = { reel_simple: 4, reel_spin: 10, reel_otter: 14, reel_rapids: 25, reel_multi: 60, reel_squall: 160, reel_biggame: 450, reel_narwhal: 900 };
function maxKgFor(id: string, kind: RodKind, level: number): number {
  if (KG_FIXED[id] != null) return KG_FIXED[id]!;
  const pts = KG_POINTS[kind];
  let i = 0;
  while (i < pts.length - 2 && level > pts[i + 1]![0]) i++;
  const [l0, k0] = pts[i]!, [l1, k1] = pts[i + 1]!;
  const kg = Math.exp(Math.log(k0) + ((level - l0) / (l1 - l0)) * (Math.log(k1) - Math.log(k0)));
  return kg < 20 ? Math.round(kg) : kg < 100 ? Math.round(kg / 5) * 5 : Math.round(kg / 10) * 10;
}

const r = (id: string, kind: RodKind, ru: string, en: string, minLevel: number, reelSpeed: number, drag: number, look: ReelLook, price = AUTO): DemoReel =>
  ({ id, slot: "reel", kind, name: { ru, en }, price, premium: false, minLevel, reelSpeed, drag, maxKg: maxKgFor(id, kind, minLevel), look });

/** Класс отделки по месту катушки в своём виде: первые простые, последние премиум. Морские начинаются с 1. */
function withTiers(list: DemoReel[], from = 0): DemoReel[] {
  const n = list.length;
  return [...list].sort((a, b) => a.minLevel - b.minLevel).map((g, i) => ({ ...g, look: { tier: Math.min(4, from + Math.floor((i * (5 - from)) / n)), ...g.look } }));
}

const FLOAT: DemoReel[] = [
  r("reel_simple", "float", "Простая катушка", "Basic Reel", 1, 1.1, 0.3, lk("pin", "#6b6f75", "#8a5a33", "#9aa0a8", "#5a3d22", 0.85, { holes: 6 }), 0),
  r("reel_brook", "float", "Проводочная «Ручей»", "Centrepin “Brook”", 3, 1.15, 0.32, lk("pin", "#9a6a3c", "#d9b25a", "#b08d57", "#3a2616", 0.9, { wood: true, holes: 0 })),
  r("reel_spin", "float", "Безынерционная катушка", "Spinning Reel", 4, 1.5, 0.5, lk("spin", "#2d3540", "#c0c6cf", STEEL, "#22262d", 0.8)),
  r("reel_raft", "float", "Деревянная «Сплав»", "Wooden “Raft”", 7, 1.25, 0.4, lk("pin", "#7a4a26", "#2f5d3a", "#c9a45a", "#e8dcc0", 0.95, { wood: true, holes: 4 })),
  r("reel_roach", "float", "Безынерционная «Плотва»", "Spinning “Roach”", 9, 1.4, 0.42, lk("spin", "#2f6fb0", "#f2c230", "#c8ced6", "#22262d", 0.85)),
  r("reel_rapids", "float", "Катушка «Стремнина»", "“Rapids” Reel", 12, 1.8, 0.6, lk("pin", "#3a3f47", "#3aa6d9", "#c8ced6", "#17191d", 1, { holes: 8, knobShape: "t" })),
  r("reel_bream", "float", "Безынерционная «Лещ»", "Spinning “Bream”", 15, 1.55, 0.5, lk("spin", "#7a2a2a", "#e8e2c8", "#9aa0a8", "#e8e2c8", 0.9, { knobShape: "t" })),
  r("reel_riffle", "float", "Матчевая «Перекат»", "Match “Riffle”", 20, 1.75, 0.52, lk("spin", "#3a3f47", "#c8322f", STEEL, "#c8322f", 0.88, { rearDrag: true, longCast: true })),
  r("reel_whirl", "float", "Болонская «Омут»", "Bolognese “Whirlpool”", 25, 1.85, 0.56, lk("spin", "#1f2f4a", "#c9ced6", "#d5dae0", "#1f2f4a", 0.95, { knobShape: "t" })),
  r("reel_stream", "float", "Проводочная «Стрежень»", "Centrepin “Mainstream”", 30, 1.8, 0.6, lk("pin", "#c8ced6", "#d9772b", "#e9eef2", "#2b3a4a", 1.05, { holes: 10, knobShape: "t" })),
  r("reel_tench", "float", "Безынерционная «Линь»", "Spinning “Tench”", 40, 2.0, 0.66, lk("spin", "#3d4a24", GOLD, GOLD, "#b98a52", 1.05, { knobShape: "t" })),
  r("reel_fmaster", "float", "«Мастер поплавка»", "“Float Master”", 50, 2.2, 0.7, lk("spin", "#3b1f4d", GOLD, GOLD, "#4a3327", 1, { knobShape: "t", rearDrag: true }))
];

const SPIN: DemoReel[] = [
  r("reel_start", "spin", "Спиннинговая «Старт»", "Spinning “Starter”", 8, 1.5, 0.42, lk("spin", "#e6dcb8", "#b03a2e", STEEL, "#b03a2e", 0.95)),
  r("reel_perch", "spin", "Ультралайт «Окунь»", "Ultralight “Perch”", 12, 1.65, 0.45, lk("spin", "#3f8f4a", "#f2c230", "#c8ced6", "#f2c230", 0.75, { line: "#f2e66a" })),
  r("reel_dropoff", "spin", "Джиговая «Бровка»", "Jig “Drop-Off”", 17, 1.8, 0.55, lk("spin", "#24272d", "#f08a24", GUN, "#f08a24", 1, { line: "#f0b45a", knobShape: "t" })),
  r("reel_chub", "spin", "Кастинговая «Голавль»", "Baitcaster “Chub”", 20, 1.9, 0.58, lk("bait", "#2f6f5b", "#e8e2c8", STEEL, "#e8e2c8", 0.9, { holes: 4 })),
  r("reel_bolt", "spin", "Кастинговая «Молния»", "Baitcaster “Lightning”", 22, 2.0, 0.6, lk("bait", "#8a1f2a", "#17191d", "#d5dae0", "#17191d", 0.95, { holes: 6, line: "#ff6a3a" })),
  r("reel_pike", "spin", "Спиннинговая «Щука»", "Spinning “Pike”", 27, 2.1, 0.65, lk("spin", "#1f3d33", "#c9ced6", "#d5dae0", "#c9a26a", 1.05, { line: "#7fbf6a", knobShape: "t" })),
  r("reel_zander", "spin", "Спиннинговая «Судак»", "Spinning “Zander”", 33, 2.2, 0.68, lk("spin", "#2b3a55", "#7fd0ff", STEEL, "#14181d", 1.05, { line: "#7fd0ff", knobShape: "t" })),
  r("reel_asp", "spin", "Дальнобойная «Жерех»", "Long-Cast “Asp”", 40, 2.4, 0.7, lk("spin", "#d9dde2", "#c8322f", GUN, "#2a2e36", 1.1, { longCast: true, knobShape: "t" })),
  r("reel_flint", "spin", "Кастинговая «Кремень»", "Baitcaster “Flint”", 45, 2.4, 0.74, lk("bait", "#3a3f47", "#ffd23a", "#c8ced6", "#ffd23a", 1, { holes: 6, line: "#ffd23a" })),
  r("reel_taimen", "spin", "Спиннинговая «Таймень»", "Spinning “Taimen”", 48, 2.6, 0.78, lk("spin", "#5a2f1a", GOLD, GOLD, "#b98a52", 1.15, { knobShape: "t" })),
  r("reel_catfish", "spin", "Кастинговая «Сом»", "Baitcaster “Catfish”", 58, 2.7, 0.84, lk("bait", "#17191d", "#9be22b", "#3a3f47", "#17191d", 1.15, { round: true, line: "#9be22b", knobShape: "ball" })),
  r("reel_trophy", "spin", "Спиннинговая «Трофей»", "Spinning “Trophy”", 70, 3.0, 0.88, lk("spin", "#0f1a2e", GOLD, GOLD, "#3a2418", 1.15, { knobShape: "t", line: "#d9b25a" }))
];

const SEA: DemoReel[] = [
  r("reel_dock", "sea", "Пирсовая «Причал»", "Pier “Dock”", 30, 2.0, 0.72, lk("spin", "#e8e2c8", "#2f6fb0", STEEL, "#2b3a4a", 1.25, { knobShape: "t" })),
  r("reel_multi", "sea", "Мультипликатор «Баркас»", "Multiplier “Longboat”", 27, 2.3, 0.8, lk("multi", "#1f3d55", GOLD, STEEL, "#14233a", 1)),
  r("reel_squall", "sea", "Морская катушка «Шквал»", "“Squall” Sea Reel", 42, 2.7, 0.85, lk("spin", "#3aa6d9", "#e9eef2", GUN, "#14233a", 1.35, { longCast: true, knobShape: "t" })),
  r("reel_reef", "sea", "Мультипликатор «Риф»", "Multiplier “Reef”", 48, 2.5, 0.84, lk("multi", "#1b6b63", "#ffd23a", STEEL, "#101418", 1.05, { line: "#ffd23a" })),
  r("reel_storm", "sea", "Мультипликатор «Шторм»", "Multiplier “Storm”", 55, 2.7, 0.87, lk("multi", "#2b3038", "#c8322f", "#7d848e", "#c8322f", 1.1)),
  r("reel_biggame", "sea", "Морская катушка «Кашалот»", "Big-Game Reel “Sperm Whale”", 60, 3.2, 0.9, lk("lever", GOLD, "#14233a", "#e9d9a8", "#14233a", 1.1, { line: "#3aa6d9" })),
  r("reel_wake", "sea", "Троллинговая «Кильватер»", "Trolling “Wake”", 62, 3.0, 0.9, lk("lever", "#f2f4f6", "#14233a", GOLD, "#14233a", 1.15, { line: "#f2c230" })),
  r("reel_marlin", "sea", "«Марлин»", "“Marlin”", 70, 3.2, 0.92, lk("lever", "#12356b", GOLD, GOLD, "#5a3a22", 1.2)),
  r("reel_narwhal", "sea", "Морская катушка «Нарвал»", "“Narwhal” Sea Reel", 80, 3.6, 0.92, lk("lever", "#e9eef2", "#8a3ff0", "#d5dae0", "#8a3ff0", 1.25, { line: "#8a3ff0" })),
  r("reel_abyss", "sea", "Глубоководная «Бездна»", "Deep-Sea “Abyss”", 88, 3.6, 0.96, lk("lever", "#141418", "#37d6a0", "#3a3f47", "#37d6a0", 1.3, { line: "#37d6a0" })),
  r("reel_wolf", "sea", "«Морской волк»", "“Sea Wolf”", 100, 3.8, 0.98, lk("lever", "#f2f4f6", GOLD, GOLD, "#2a1a12", 1.35))
];

/**
 * Катушки за жемчуг: по две на вид. Буст доступен рано и тянет как монетная на 15–25 уровней старше.
 * Топ лучше самой сильной монетной своего вида. Рисунок необычный: перламутр, градиент, чешуя, дамаск.
 * Жемчужные снасти не ломаются (этап 2 экономики).
 */
const pearl = (id: string, kind: RodKind, role: PearlRole, ru: string, en: string, minLevel: number, price: number,
  reelSpeed: number, drag: number, maxKg: number, look: ReelLook): DemoReel =>
  ({ id, slot: "reel", kind, role, name: { ru, en }, price, premium: true, minLevel, reelSpeed, drag, maxKg, look });

const PEARL: DemoReel[] = [
  pearl("reel_otter", "float", "boost", "Катушка «Выдра»", "Otter Reel", 5, 300, 1.9, 0.7, 14,
    lk("spin", "#6b4a2a", "#e9c46a", GOLD, "#e9c46a", 0.95, { knobShape: "t", tier: 3, paint: "gradient", second: "#d9a05a" })),
  pearl("reel_nacre", "float", "top", "Проводочная «Перламутр»", "Centrepin “Nacre”", 40, 1800, 2.5, 0.8, Math.round(maxKgFor("", "float", 50) * 1.3 / 5) * 5,
    lk("pin", "#f4f1ec", "#7fd0ff", GOLD, "#f4f1ec", 1.1, { tier: 4, paint: "pearl", knobShape: "t" })),
  pearl("reel_kingfisher", "spin", "boost", "Катушка «Зимородок»", "“Kingfisher” Reel", 10, 450, 2.1, 0.66, maxKgFor("", "spin", 27),
    lk("spin", "#1f8fd0", "#ff8a2b", "#e9eef2", "#ff8a2b", 1, { tier: 3, paint: "gradient", second: "#ff8a2b", knobShape: "t", line: "#ffb36a" })),
  pearl("reel_bulat", "spin", "top", "Катушка «Булат»", "“Bulat” Reel", 58, 3000, 3.3, 0.93, Math.round(maxKgFor("", "spin", 70) * 1.3 / 10) * 10,
    lk("spin", "#6d7480", "#c8322f", GOLD, "#1a1d22", 1.15, { tier: 4, paint: "damascus", knobShape: "t", line: "#c8322f" })),
  pearl("reel_moray", "sea", "boost", "Мультипликатор «Мурена»", "Multiplier “Moray”", 32, 700, 2.7, 0.87, maxKgFor("", "sea", 55),
    lk("multi", "#3d6b2a", "#ffd23a", "#d5dae0", "#1a2a14", 1.05, { tier: 3, paint: "scales", second: "#1f3315", line: "#ffd23a" })),
  pearl("reel_kraken", "sea", "top", "Морская катушка «Кракен»", "“Kraken” Sea Reel", 85, 4500, 4.1, 0.99, 1950,
    lk("lever", "#3b1a6b", "#37d6a0", GOLD, "#37d6a0", 1.35, { tier: 4, paint: "gradient", second: "#0f8a8a", line: "#37d6a0" }))
];

/** Каждый вид считается своей веткой цен */
export const DEMO_REELS: DemoReel[] = [...priceGear(withTiers(FLOAT)), ...priceGear(withTiers(SPIN)), ...priceGear(withTiers(SEA, 1)), ...PEARL];
