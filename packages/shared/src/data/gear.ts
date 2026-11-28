import type { Gear, Loadout } from "../types";

export const GEAR: Gear[] = [
  // Удилища. Вид задаётся полем look, рисунок строит код
  { id: "rod_hazel", slot: "rod", name: { ru: "Ореховое удилище", en: "Hazel rod" }, price: 0, premium: false, minLevel: 1, maxKg: 1.5,
    look: { blank: "#9a6a3c", pattern: "bark", grip: "wood", gripColor: "#c8b08a", gripLen: 0.9, seat: false, wraps: "#6b4a2a", metal: "#8a7a62", guides: 3, thick: 0.92 } },
  { id: "rod_bamboo", slot: "rod", name: { ru: "Бамбуковое удилище", en: "Bamboo rod" }, price: 150, premium: false, minLevel: 2, maxKg: 2.5,
    look: { blank: "#d9b45a", pattern: "bamboo", grip: "cork", gripColor: "#c79a5c", gripLen: 0.9, seat: false, wraps: "#7a2f1d", metal: "#b08d57", guides: 4, thick: 0.95 } },
  { id: "rod_glass", slot: "rod", name: { ru: "Стеклопластиковое удилище", en: "Fiberglass rod" }, price: 400, premium: false, minLevel: 3, maxKg: 4,
    look: { blank: "#ece4c6", pattern: "plain", grip: "cork", gripColor: "#c99a5e", gripLen: 1, seat: true, wraps: "#2f7d5b", metal: "#b9bec6", guides: 4, thick: 1 } },
  { id: "rod_tele", slot: "rod", name: { ru: "Телескоп «Турист»", en: "Tourist telescopic rod" }, price: 800, premium: false, minLevel: 5, maxKg: 5.5,
    look: { blank: "#2f6fb0", pattern: "plain", grip: "eva", gripColor: "#22262d", gripLen: 1, seat: true, wraps: "#f2c230", metal: "#c8ced6", guides: 5, thick: 1 } },
  { id: "rod_heron", slot: "rod", name: { ru: "Удилище «Серая цапля»", en: "Grey Heron rod" }, price: 120, premium: true, minLevel: 5, maxKg: 14,
    look: { blank: "#6f8296", pattern: "plain", grip: "wood", gripColor: "#4a3327", gripLen: 1.15, seat: true, wraps: "#2b3a4a", metal: "#d9b25a", guides: 6, thick: 1.08 } },
  { id: "rod_composite", slot: "rod", name: { ru: "Композит «Плёс»", en: "Reach composite rod" }, price: 1200, premium: false, minLevel: 6, maxKg: 7,
    look: { blank: "#5c6b3a", pattern: "spiral", grip: "cork", gripColor: "#cfa468", gripLen: 1.1, split: true, seat: true, wraps: "#d9772b", metal: "#9aa0a8", guides: 5, thick: 1.02 } },
  { id: "rod_carbon", slot: "rod", name: { ru: "Карбоновое удилище", en: "Carbon rod" }, price: 1800, premium: false, minLevel: 8, maxKg: 9,
    look: { blank: "#24272d", pattern: "carbon", grip: "eva", gripColor: "#1c1f24", gripLen: 1.1, seat: true, wraps: "#c8322f", metal: "#7d848e", guides: 6, thick: 1 } },
  { id: "rod_pike", slot: "rod", name: { ru: "Карбон «Щука»", en: "Pike carbon rod" }, price: 3500, premium: false, minLevel: 12, maxKg: 12,
    look: { blank: "#1f3d33", pattern: "carbon", grip: "cork", gripColor: "#c9a26a", gripLen: 1.15, split: true, seat: true, wraps: "#c9ced6", metal: "#d5dae0", guides: 6, thick: 1.08 } },
  { id: "rod_magnum", slot: "rod", name: { ru: "Карповое «Магнум»", en: "Magnum carp rod" }, price: 7000, premium: false, minLevel: 16, maxKg: 18,
    look: { blank: "#17191d", pattern: "carbon", grip: "eva", gripColor: "#17191d", gripLen: 1.35, seat: true, wraps: "#f08a24", metal: "#3a3f47", guides: 7, thick: 1.25 } },
  { id: "rod_seawolf", slot: "rod", name: { ru: "Удилище «Морской волк»", en: "Sea Wolf rod" }, price: 14000, premium: false, minLevel: 22, maxKg: 26,
    look: { blank: "#f2f4f6", pattern: "spiral", grip: "eva", gripColor: "#14233a", gripLen: 1.3, seat: true, wraps: "#14233a", metal: "#d9b25a", guides: 7, thick: 1.3 } },
  // Катушки
  { id: "reel_simple", slot: "reel", name: { ru: "Простая катушка", en: "Basic reel" }, price: 0, premium: false, minLevel: 1, tint: ["#8c8f94", "#5a3d22"], reelSpeed: 1.1, drag: 0.3 },
  { id: "reel_spin", slot: "reel", name: { ru: "Безынерционная катушка", en: "Spinning reel" }, price: 500, premium: false, minLevel: 4, tint: ["#2d3540", "#c0c6cf"], reelSpeed: 1.5, drag: 0.5 },
  { id: "reel_otter", slot: "reel", name: { ru: "Катушка «Выдра»", en: "Otter reel" }, price: 90, premium: true, minLevel: 5, tint: ["#6b4a2a", "#e9c46a"], reelSpeed: 1.9, drag: 0.7 },
  // Лески
  { id: "line_02", slot: "line", name: { ru: "Леска 0,2 мм", en: "Line 0.2 mm" }, price: 0, premium: false, minLevel: 1, tint: ["#dfe9ee", "#9fb3bd"], breakKg: 2, visibility: 0.5 },
  { id: "line_025", slot: "line", name: { ru: "Леска 0,25 мм", en: "Line 0.25 mm" }, price: 150, premium: false, minLevel: 3, tint: ["#bfe3c8", "#5d9f74"], breakKg: 4, visibility: 0.6 },
  { id: "line_braid", slot: "line", name: { ru: "Плетёный шнур", en: "Braided line" }, price: 900, premium: false, minLevel: 8, tint: ["#e5c84a", "#8f7a1f"], breakKg: 9, visibility: 0.75 },
  { id: "line_fluoro", slot: "line", name: { ru: "Флюорокарбон «Невидимка»", en: "Ghost fluorocarbon" }, price: 60, premium: true, minLevel: 5, tint: ["#d6ecff", "#7fb7ea"], breakKg: 7, visibility: 0.2 },
  // Крючки
  { id: "hook_small", slot: "hook", name: { ru: "Крючок №14", en: "Hook #14" }, price: 0, premium: false, minLevel: 1, minKg: 0, maxKg: 1.5 },
  { id: "hook_mid", slot: "hook", name: { ru: "Крючок №8", en: "Hook #8" }, price: 80, premium: false, minLevel: 3, minKg: 0.2, maxKg: 5 },
  { id: "hook_big", slot: "hook", name: { ru: "Крючок №2", en: "Hook #2" }, price: 250, premium: false, minLevel: 8, minKg: 1, maxKg: 20 },
  // Наживка
  { id: "bait_worm", slot: "bait", name: { ru: "Червь", en: "Worm" }, price: 10, premium: false, minLevel: 1, pack: 20,
    attracts: { crucian: 1.2, perch: 1.5, roach: 1, tench: 1.2, bream: 1, ide: 1, chub: 0.8, eel: 1.5, gudgeon: 1.3 } },
  { id: "bait_bread", slot: "bait", name: { ru: "Хлебный мякиш", en: "Bread" }, price: 8, premium: false, minLevel: 1, pack: 20,
    attracts: { crucian: 1.5, roach: 1.4, rudd: 1.5, silverbream: 1.2, carp: 1, chub: 1.2, dace: 1 } },
  { id: "bait_maggot", slot: "bait", name: { ru: "Опарыш", en: "Maggots" }, price: 15, premium: false, minLevel: 3, pack: 20,
    attracts: { roach: 1.3, dace: 1.5, ide: 1.4, bream: 1.3, silverbream: 1.4, perch: 1, gudgeon: 1.2 } },
  { id: "bait_corn", slot: "bait", name: { ru: "Кукуруза", en: "Sweetcorn" }, price: 20, premium: false, minLevel: 6, pack: 20,
    attracts: { carp: 2, bream: 1.4, tench: 1.5, crucian: 1.2 } },
  { id: "bait_livebait", slot: "bait", name: { ru: "Живец", en: "Live bait" }, price: 40, premium: false, minLevel: 8, pack: 10,
    attracts: { pike: 3, perch: 2, asp: 2.5, eel: 1.5 } }
];

export const GEAR_BY_ID: Record<string, Gear> = Object.fromEntries(GEAR.map((g) => [g.id, g]));

export const STARTER_LOADOUT: Loadout = {
  rod: "rod_hazel",
  reel: "reel_simple",
  line: "line_02",
  hook: "hook_small",
  bait: "bait_worm"
};

/** Стартовый инвентарь: снасти по 1, наживка в штуках */
export const STARTER_INVENTORY: Record<string, number> = {
  rod_hazel: 1,
  reel_simple: 1,
  line_02: 1,
  hook_small: 1,
  bait_worm: 30,
  bait_bread: 20
};
