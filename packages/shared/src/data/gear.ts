import type { Gear, Loadout } from "../types";

export const GEAR: Gear[] = [
  // Удилища
  { id: "rod_hazel", slot: "rod", name: { ru: "Ореховое удилище", en: "Hazel rod" }, price: 0, premium: false, minLevel: 1, tint: ["#8a6a3f", "#c9a36a"], maxKg: 1.5 },
  { id: "rod_glass", slot: "rod", name: { ru: "Стеклопластиковое удилище", en: "Fiberglass rod" }, price: 400, premium: false, minLevel: 3, tint: ["#e8e2c8", "#2f7d5b"], maxKg: 4 },
  { id: "rod_carbon", slot: "rod", name: { ru: "Карбоновое удилище", en: "Carbon rod" }, price: 1800, premium: false, minLevel: 8, tint: ["#2a2f38", "#d23b3b"], maxKg: 9 },
  { id: "rod_heron", slot: "rod", name: { ru: "Удилище «Серая цапля»", en: "Grey Heron rod" }, price: 120, premium: true, minLevel: 5, tint: ["#7f8ea3", "#e9c46a"], maxKg: 14 },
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
