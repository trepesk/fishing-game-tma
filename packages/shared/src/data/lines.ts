import type { Line, LineLook, LineType } from "../types";
import { AUTO, priceGear } from "../economy";

/**
 * Лески подходят на любое удилище. Одна лестница цен на всех: цена растёт с уровнем.
 * Семейства отличаются не только видом: флюорокарбон почти невидим, но слабее шнура того же уровня,
 * шнур прочный, но рыба его замечает чаще. За монеты леска расходник (ECON.spool обрывов в упаковке).
 * Старые id (line_02, line_025, line_braid, line_braid20, line_braid45, line_sea100, line_sea300, line_sea800) сохранены.
 */
function l(
  id: string, ru: string, en: string, minLevel: number, breakKg: number, visibility: number,
  look: LineLook, price: number = AUTO
): Line {
  return { id, slot: "line", name: { ru, en }, price, premium: false, minLevel, tint: [look.line, look.spool], breakKg, visibility, look };
}
const look = (type: LineType, line: string, spool: string, label: string, tier: number, extra: Partial<LineLook> = {}): LineLook =>
  ({ type, line, spool, label, size: 1, tier, ...extra });

const COIN: Line[] = [
  // Монолеска: дешёвый старт и поплавок
  l("line_02", "Леска 0,2 мм", "Line 0.2 mm", 1, 2, 0.5, look("mono", "#dfe9ee", "#9fb3bd", "#e8e2d0", 0), 0),
  l("line_025", "Леска 0,25 мм", "Line 0.25 mm", 3, 4, 0.6, look("mono", "#bfe3c8", "#5d9f74", "#f2efe4", 0)),
  l("line_mono03", "Леска 0,3 мм «Речная»", "“River” Line 0.3 mm", 6, 6, 0.55, look("mono", "#a8d3e6", "#2f6f8f", "#d9eef7", 1)),
  l("line_mono035", "Карповая леска 0,35 мм", "Carp Line 0.35 mm", 11, 10, 0.55, look("mono", "#8a7a52", "#3d4a2a", "#c9b36a", 1, { line2: "#6b5a34" })),
  l("line_mono04", "Фидерная леска 0,4 мм", "Feeder Line 0.4 mm", 16, 14, 0.5, look("mono", "#d14a3a", "#262a31", "#e6e6e6", 2, { line2: "#f2c94c" })),
  l("line_mono05", "Сомовая леска 0,5 мм", "Catfish Line 0.5 mm", 26, 22, 0.5, look("mono", "#6e8a3a", "#1d2b16", "#e0b84a", 2, { line2: "#e0b84a" })),
  l("line_mono_tour", "Турнирная монолеска", "Tournament Mono", 33, 28, 0.4, look("mono", "#c7e8f5", "#1b2a4a", "#e9eef5", 3, { line2: "#4fc3f7" })),

  // Флюорокарбон: почти невидим, для осторожной рыбы
  l("line_fc02", "Флюорокарбон 0,2 мм", "Fluorocarbon 0.2 mm", 9, 5, 0.3, look("fluoro", "#e3f2fb", "#7d8a96", "#cfe6f5", 1, { line2: "#5aa9e6" })),
  l("line_fc03", "Флюорокарбон 0,3 мм", "Fluorocarbon 0.3 mm", 19, 11, 0.25, look("fluoro", "#e8f0ff", "#3b4f7a", "#b9cff5", 2, { line2: "#7aa7ff" })),
  l("line_fc04", "Флюорокарбон 0,4 мм «Призрак»", "“Phantom” Fluoro 0.4 mm", 30, 18, 0.22, look("fluoro", "#f0f7ff", "#5a6b7d", "#e6f0fa", 2, { line2: "#9fd8ff" })),
  l("line_fc_shock", "Флюоро шок-лидер", "Fluoro Shock Leader", 44, 35, 0.2, look("fluoro", "#e9fbff", "#1d3d4f", "#7fd3e6", 3, { line2: "#00bcd4" })),
  l("line_fc_pro", "Флюорокарбон «Хрусталь»", "“Crystal” Fluorocarbon", 60, 60, 0.15, look("fluoro", "#f7fbff", "#2a2f45", "#d9e4ff", 4, { line2: "#8fd3ff" })),

  // Плетёный шнур: прочный, но заметный
  l("line_braid", "Плетёный шнур", "Braided line", 8, 9, 0.75, look("braid", "#e5c84a", "#3a3f47", "#e5c84a", 1, { line2: "#3a3f47" })),
  l("line_braid4", "Шнур 4X", "Braid 4X", 13, 13, 0.72, look("braid", "#7a8a96", "#c0392b", "#f2f2f2", 1, { line2: "#e9eef2" })),
  l("line_braid20", "Шнур 20 кг", "Braid 20 kg", 22, 20, 0.7, look("braid", "#7fd08a", "#1f3d2a", "#cdeccf", 2, { line2: "#2f7d4a" })),
  l("line_braid8", "Шнур 8X «Хамелеон»", "“Chameleon” Braid 8X", 28, 30, 0.6, look("braid", "#5c6b4a", "#2b2b2b", "#a3b56a", 2, { line2: "#8a6a3f" })),
  l("line_braid45", "Шнур 45 кг", "Braid 45 kg", 36, 45, 0.75, look("braid", "#f08a24", "#1d1f24", "#f5b26b", 3, { line2: "#1d1f24" })),
  l("line_braid_pro", "Шнур 12X «Кевлар»", "“Kevlar” Braid 12X", 48, 70, 0.6, look("braid", "#f2d24a", "#14161a", "#ffe27a", 4, { line2: "#e64a19" })),

  // Морские шнуры и тросы
  l("line_sea60", "Морской шнур 60 кг", "Sea Braid 60 kg", 42, 60, 0.72, look("sea", "#e04a4a", "#e9eef2", "#1f5f8f", 2, { line2: "#f2f2f2" })),
  l("line_sea100", "Морской шнур 100 кг", "Sea Braid 100 kg", 52, 100, 0.7, look("sea", "#3aa6d9", "#14507a", "#cbe7f5", 2, { line2: "#f2c94c" })),
  l("line_sea200", "Морской шнур 200 кг «Марлин»", "“Marlin” Sea Braid 200 kg", 62, 200, 0.68, look("sea", "#1fb59a", "#0f2f3f", "#7fe0c8", 3, { line2: "#ff7043" })),
  l("line_sea300", "Морской шнур 300 кг", "Sea Braid 300 kg", 68, 300, 0.7, look("sea", "#e9eef2", "#2c2f36", "#d9b25a", 4, { line2: "#c8322f" })),
  l("line_cable500", "Трос 500 кг", "Cable 500 kg", 76, 500, 0.8, look("cable", "#b8c0c8", "#3a3f47", "#f2c94c", 2, { line2: "#e65100" })),
  l("line_sea800", "Трос «Левиафан» 800 кг", "“Leviathan” Cable 800 kg", 86, 800, 0.75, look("cable", "#a99bd9", "#3b1f6b", "#8a3ff0", 4, { line2: "#8a3ff0" }))
];

/**
 * Жемчужная леска одна: не рвётся (прочность выше любой рыбы, держит только крючок),
 * не расходуется (за жемчуг) и почти невидима. id прежнего «Невидимки», чтобы у владельцев она осталась.
 */
const PEARL: Line[] = [
  {
    id: "line_fluoro", slot: "line", name: { ru: "Паутина", en: "Gossamer" }, price: 2500, premium: true, role: "top", minLevel: 5,
    tint: ["#f4f0ff", "#c9b8ff"], breakKg: 99999, visibility: 0.1,
    look: { type: "fluoro", line: "#f4f0ff", line2: "#7fe3ff", spool: "#2e2250", label: "#e9ddff", size: 1, tier: 4, web: true }
  }
];

export const LINES: Line[] = [...priceGear(COIN), ...PEARL];
