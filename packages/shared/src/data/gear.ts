import type { Gear, Loadout } from "../types";
import { AUTO, priceGear } from "../economy";
import { RODS } from "./rods";

/** price: AUTO значит, что цену считает формула (economy.ts). Число задаёт цену вручную, 0 это бесплатная стартовая снасть. */
const OTHER: Gear[] = [
  // Катушки
  { id: "reel_simple", slot: "reel", name: { ru: "Простая катушка", en: "Basic reel" }, price: 0, premium: false, minLevel: 1, tint: ["#8c8f94", "#5a3d22"], reelSpeed: 1.1, drag: 0.3, maxKg: 4 },
  { id: "reel_spin", slot: "reel", name: { ru: "Безынерционная катушка", en: "Spinning reel" }, price: AUTO, premium: false, minLevel: 4, tint: ["#2d3540", "#c0c6cf"], reelSpeed: 1.5, drag: 0.5, maxKg: 10 },
  { id: "reel_otter", slot: "reel", name: { ru: "Катушка «Выдра»", en: "Otter reel" }, price: 90, premium: true, minLevel: 5, tint: ["#6b4a2a", "#e9c46a"], reelSpeed: 1.9, drag: 0.7, maxKg: 14 },
  { id: "reel_rapids", slot: "reel", name: { ru: "Катушка «Стремнина»", en: "“Rapids” Reel" }, price: AUTO, premium: false, minLevel: 12, tint: ["#2f6fb0", "#e9eef2"], reelSpeed: 1.8, drag: 0.6, maxKg: 25 },
  { id: "reel_multi", slot: "reel", name: { ru: "Мультипликатор «Баркас»", en: "Multiplier “Longboat”" }, price: AUTO, premium: false, minLevel: 27, tint: ["#1f3d55", "#d9b25a"], reelSpeed: 2.3, drag: 0.8, maxKg: 60 },
  { id: "reel_squall", slot: "reel", name: { ru: "Морская катушка «Шквал»", en: "“Squall” Sea Reel" }, price: AUTO, premium: false, minLevel: 42, tint: ["#3aa6d9", "#e9eef2"], reelSpeed: 2.7, drag: 0.85, maxKg: 160 },
  { id: "reel_biggame", slot: "reel", name: { ru: "Морская катушка «Кашалот»", en: "Big-Game Reel “Sperm Whale”" }, price: AUTO, premium: false, minLevel: 60, tint: ["#d9b25a", "#14233a"], reelSpeed: 3.2, drag: 0.9, maxKg: 450 },
  { id: "reel_narwhal", slot: "reel", name: { ru: "Морская катушка «Нарвал»", en: "“Narwhal” Sea Reel" }, price: AUTO, premium: false, minLevel: 80, tint: ["#e9eef2", "#8a3ff0"], reelSpeed: 3.6, drag: 0.92, maxKg: 900 },
  // Лески. За монеты это расходник: покупается запасом на несколько обрывов (ECON.spool)
  { id: "line_02", slot: "line", name: { ru: "Леска 0,2 мм", en: "Line 0.2 mm" }, price: 0, premium: false, minLevel: 1, tint: ["#dfe9ee", "#9fb3bd"], breakKg: 2, visibility: 0.5 },
  { id: "line_025", slot: "line", name: { ru: "Леска 0,25 мм", en: "Line 0.25 mm" }, price: AUTO, premium: false, minLevel: 3, tint: ["#bfe3c8", "#5d9f74"], breakKg: 4, visibility: 0.6 },
  { id: "line_braid", slot: "line", name: { ru: "Плетёный шнур", en: "Braided line" }, price: AUTO, premium: false, minLevel: 8, tint: ["#e5c84a", "#8f7a1f"], breakKg: 9, visibility: 0.75 },
  { id: "line_fluoro", slot: "line", name: { ru: "Флюорокарбон «Невидимка»", en: "Ghost fluorocarbon" }, price: 60, premium: true, minLevel: 5, tint: ["#d6ecff", "#7fb7ea"], breakKg: 7, visibility: 0.2 },
  { id: "line_braid20", slot: "line", name: { ru: "Шнур 20 кг", en: "Braid 20 kg" }, price: AUTO, premium: false, minLevel: 22, tint: ["#7fd08a", "#2f7d4a"], breakKg: 20, visibility: 0.7 },
  { id: "line_braid45", slot: "line", name: { ru: "Шнур 45 кг", en: "Braid 45 kg" }, price: AUTO, premium: false, minLevel: 36, tint: ["#f08a24", "#8f4a10"], breakKg: 45, visibility: 0.75 },
  { id: "line_sea100", slot: "line", name: { ru: "Морской шнур 100 кг", en: "Sea Braid 100 kg" }, price: AUTO, premium: false, minLevel: 52, tint: ["#3aa6d9", "#14507a"], breakKg: 100, visibility: 0.7 },
  { id: "line_sea300", slot: "line", name: { ru: "Морской шнур 300 кг", en: "Sea Braid 300 kg" }, price: AUTO, premium: false, minLevel: 68, tint: ["#e9eef2", "#7d848e"], breakKg: 300, visibility: 0.7 },
  { id: "line_sea800", slot: "line", name: { ru: "Трос «Левиафан» 800 кг", en: "“Leviathan” Cable 800 kg" }, price: AUTO, premium: false, minLevel: 86, tint: ["#8a3ff0", "#3b1f6b"], breakKg: 800, visibility: 0.75 },
  // Крючки. За монеты тоже расходник: пачка, один уходит с рыбой при обрыве
  { id: "hook_small", slot: "hook", name: { ru: "Крючок №14", en: "Hook #14" }, price: 0, premium: false, minLevel: 1, minKg: 0, maxKg: 1.5 },
  { id: "hook_mid", slot: "hook", name: { ru: "Крючок №8", en: "Hook #8" }, price: AUTO, premium: false, minLevel: 3, minKg: 0.2, maxKg: 5 },
  { id: "hook_big", slot: "hook", name: { ru: "Крючок №2", en: "Hook #2" }, price: AUTO, premium: false, minLevel: 8, minKg: 1, maxKg: 20 },
  { id: "hook_xl", slot: "hook", name: { ru: "Крючок №6/0", en: "Hook #6/0" }, price: AUTO, premium: false, minLevel: 22, minKg: 3, maxKg: 80 },
  { id: "hook_sea", slot: "hook", name: { ru: "Морской крючок №12/0", en: "Sea Hook #12/0" }, price: AUTO, premium: false, minLevel: 52, minKg: 15, maxKg: 1000 },
  // Наживка и приманки. tackle: к какому удилищу подходит; lure: искусственная, не тратится на заброс
  { id: "bait_worm", slot: "bait", name: { ru: "Червь", en: "Worm" }, price: AUTO, premium: false, minLevel: 1, pack: 20, tackle: "float",
    attracts: { crucian: 1.2, perch: 1.5, roach: 1, tench: 1.2, bream: 1, ide: 1, chub: 0.8, eel: 1.5, gudgeon: 1.3 } },
  { id: "bait_bread", slot: "bait", name: { ru: "Хлебный мякиш", en: "Bread" }, price: AUTO, premium: false, minLevel: 1, pack: 20, tackle: "float",
    attracts: { crucian: 1.5, roach: 1.4, rudd: 1.5, silverbream: 1.2, carp: 1, chub: 1.2, dace: 1 } },
  { id: "bait_maggot", slot: "bait", name: { ru: "Опарыш", en: "Maggots" }, price: AUTO, premium: false, minLevel: 3, pack: 20, tackle: "float",
    attracts: { roach: 1.3, dace: 1.5, ide: 1.4, bream: 1.3, silverbream: 1.4, perch: 1, gudgeon: 1.2 } },
  { id: "bait_corn", slot: "bait", name: { ru: "Кукуруза", en: "Sweetcorn" }, price: AUTO, premium: false, minLevel: 6, pack: 20, tackle: "float",
    attracts: { carp: 2, bream: 1.4, tench: 1.5, crucian: 1.2 } },
  { id: "bait_livebait", slot: "bait", name: { ru: "Живец", en: "Live bait" }, price: AUTO, premium: false, minLevel: 8, pack: 10, tackle: "float",
    attracts: { pike: 3, perch: 2, asp: 2.5, eel: 1.5 } },
  // Спиннинговые приманки
  { id: "lure_spinner", slot: "bait", name: { ru: "Вращающаяся блесна", en: "Spinner" }, price: AUTO, premium: false, minLevel: 8, pack: 1, tackle: "spin", lure: true,
    attracts: { perch: 2, chub: 1.5, ide: 1.3, asp: 1, pike: 0.8 } },
  { id: "lure_spoon", slot: "bait", name: { ru: "Колеблющаяся блесна", en: "Spoon" }, price: AUTO, premium: false, minLevel: 12, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.2, asp: 1.5, perch: 1, zander: 1, catfish: 0.4 } },
  { id: "lure_twister", slot: "bait", name: { ru: "Силиконовый твистер", en: "Soft Twister" }, price: AUTO, premium: false, minLevel: 17, pack: 1, tackle: "spin", lure: true,
    attracts: { zander: 2.2, perch: 1.6, pike: 1.2, catfish: 0.6 } },
  { id: "lure_wobbler", slot: "bait", name: { ru: "Воблер", en: "Wobbler" }, price: AUTO, premium: false, minLevel: 22, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2, asp: 2.2, chub: 1.6, zander: 1.2, catfish: 1 } },
  // Морские наживки и приманки
  { id: "bait_shrimp", slot: "bait", name: { ru: "Креветка", en: "Shrimp" }, price: AUTO, premium: false, minLevel: 30, pack: 10, tackle: "sea",
    attracts: { horse_mackerel: 1.6, mullet: 1.4, flounder: 1.5, garfish: 1.2, sea_bass: 1 } },
  { id: "bait_squid", slot: "bait", name: { ru: "Кальмар", en: "Squid" }, price: AUTO, premium: false, minLevel: 36, pack: 10, tackle: "sea",
    attracts: { cod: 1.8, sea_bass: 1.5, flounder: 1.2, bluefish: 1.3, tuna: 0.8, swordfish: 1 } },
  { id: "lure_pilker", slot: "bait", name: { ru: "Пилькер", en: "Pilker Jig" }, price: AUTO, premium: false, minLevel: 42, pack: 1, tackle: "sea", lure: true,
    attracts: { cod: 2.2, mackerel: 2, horse_mackerel: 1.5, bluefish: 1.6, garfish: 1 } },
  { id: "lure_troll", slot: "bait", name: { ru: "Троллинговый «Октопус»", en: "Trolling “Octopus”" }, price: AUTO, premium: false, minLevel: 60, pack: 1, tackle: "sea", lure: true,
    attracts: { tuna: 2.2, marlin: 2, swordfish: 1.6, bluefish: 1 } }
];

export const GEAR: Gear[] = [...RODS, ...priceGear(OTHER)];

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
