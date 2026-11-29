import type { Gear, Loadout } from "../types";
import { AUTO, priceGear } from "../economy";
import { LINES } from "./lines";
import { REELS } from "./reels";
import { RODS } from "./rods";

/** price: AUTO значит, что цену считает формула (economy.ts). Число задаёт цену вручную, 0 это бесплатная стартовая снасть. */
const OTHER: Gear[] = [
  // Крючки. За монеты тоже расходник: пачка, один уходит с рыбой при обрыве
  { id: "hook_small", slot: "hook", name: { ru: "Крючок №14", en: "Hook #14" }, price: 0, premium: false, minLevel: 1, minKg: 0, maxKg: 1.5 },
  { id: "hook_mid", slot: "hook", name: { ru: "Крючок №8", en: "Hook #8" }, price: AUTO, premium: false, minLevel: 3, minKg: 0.2, maxKg: 5 },
  { id: "hook_big", slot: "hook", name: { ru: "Крючок №2", en: "Hook #2" }, price: AUTO, premium: false, minLevel: 8, minKg: 1, maxKg: 20 },
  { id: "hook_xl", slot: "hook", name: { ru: "Крючок №6/0", en: "Hook #6/0" }, price: AUTO, premium: false, minLevel: 22, minKg: 3, maxKg: 80 },
  { id: "hook_sea", slot: "hook", name: { ru: "Морской крючок №12/0", en: "Sea Hook #12/0" }, price: AUTO, premium: false, minLevel: 52, minKg: 15, maxKg: 1000 },
  // Наживка и приманки. tackle: к какому удилищу подходит; lure: искусственная, не тратится на заброс
  { id: "bait_worm", slot: "bait", name: { ru: "Червь", en: "Worm" }, price: AUTO, premium: false, minLevel: 1, pack: 20, tackle: "float",
    attracts: { crucian: 1.2, perch: 1.5, roach: 1, tench: 1.2, bream: 1, ide: 1, chub: 0.8, eel: 1.5, gudgeon: 1.3, rotan: 1.6, burbot: 1.2, vobla: 1.3, sabrefish: 1, nase: 1.2, volga_zander: 0.8, wild_carp: 1, sterlet: 1.6, sturgeon: 0.6, minnow: 1.5, trout: 1.3, grayling: 1.4, whitefish: 1.2, char: 1, lenok: 1, piranha: 1.2, pacu: 0.8, rust_roach: 1.4, two_head_ruffe: 1.5, three_eyed_perch: 1.4, toothy_crucian: 1.2 } },
  { id: "bait_bread", slot: "bait", name: { ru: "Хлебный мякиш", en: "Bread" }, price: AUTO, premium: false, minLevel: 1, pack: 20, tackle: "float",
    attracts: { crucian: 1.5, roach: 1.4, rudd: 1.5, silverbream: 1.2, carp: 1, chub: 1.2, dace: 1, vobla: 1.2, nase: 1, grass_carp: 1.3, silver_carp: 1.4, minnow: 1 } },
  { id: "bait_maggot", slot: "bait", name: { ru: "Опарыш", en: "Maggots" }, price: AUTO, premium: false, minLevel: 3, pack: 20, tackle: "float",
    attracts: { roach: 1.3, dace: 1.5, ide: 1.4, bream: 1.3, silverbream: 1.4, perch: 1, gudgeon: 1.2, rotan: 1.2, vobla: 1.4, sabrefish: 1.5, nase: 1.3, minnow: 1.3, grayling: 1.5, whitefish: 1.4, trout: 1 } },
  { id: "bait_corn", slot: "bait", name: { ru: "Кукуруза", en: "Sweetcorn" }, price: AUTO, premium: false, minLevel: 6, pack: 20, tackle: "float",
    attracts: { carp: 2, bream: 1.4, tench: 1.5, crucian: 1.2, wild_carp: 2, grass_carp: 1.8, silver_carp: 1.2, rainbow_trout: 1.4, pacu: 1.6 } },
  { id: "bait_livebait", slot: "bait", name: { ru: "Живец", en: "Live bait" }, price: AUTO, premium: false, minLevel: 8, pack: 10, tackle: "float",
    attracts: { pike: 3, perch: 2, asp: 2.5, eel: 1.5, burbot: 2.2, rotan: 1, zander: 2, volga_zander: 2.2, snakehead: 2.5, sturgeon: 0.8, lake_trout: 2, brown_trout: 1.8, nelma: 1.8, char: 1.5, lenok: 1.4, rainbow_trout: 1.2, taimen: 1.2, peacock_bass: 1.6, payara: 1.6, arowana: 1.2, black_piranha: 1.4, snowman_perch: 1.6, glow_char: 1.6, crystal_pike: 2, glass_burbot: 1.8, blizzard_nelma: 1.6, blizzard_taimen: 1.4, ice_dragon: 1.4 } },
  // Спиннинговые приманки
  { id: "lure_spinner", slot: "bait", name: { ru: "Вращающаяся блесна", en: "Spinner" }, price: AUTO, premium: false, minLevel: 8, pack: 1, tackle: "spin", lure: true,
    attracts: { perch: 2, chub: 1.5, ide: 1.3, asp: 1, pike: 0.8, sabrefish: 1.2, trout: 2, rainbow_trout: 1.8, lenok: 1.6, grayling: 1.4 } },
  { id: "lure_spoon", slot: "bait", name: { ru: "Колеблющаяся блесна", en: "Spoon" }, price: AUTO, premium: false, minLevel: 12, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.2, asp: 1.5, perch: 1, zander: 1, catfish: 0.4, char: 1.8, brown_trout: 1.6, lake_trout: 1.6, taimen: 1.2 } },
  { id: "lure_twister", slot: "bait", name: { ru: "Силиконовый твистер", en: "Soft Twister" }, price: AUTO, premium: false, minLevel: 17, pack: 1, tackle: "spin", lure: true,
    attracts: { zander: 2.2, perch: 1.6, pike: 1.2, catfish: 0.6, volga_zander: 2 } },
  { id: "lure_wobbler", slot: "bait", name: { ru: "Воблер", en: "Wobbler" }, price: AUTO, premium: false, minLevel: 22, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2, asp: 2.2, chub: 1.6, zander: 1.2, catfish: 1, snakehead: 1.8, taimen: 2, nelma: 1.6, brown_trout: 1.5, peacock_bass: 1.6, golden_dorado: 1.4, payara: 1.2 } },
  // Морские наживки и приманки
  { id: "bait_fruit", slot: "bait", name: { ru: "Плоды и орехи", en: "Fruit and Nuts" }, price: AUTO, premium: false, minLevel: 48, pack: 20, tackle: "float",
    attracts: { pacu: 2.4, arowana: 1.4, piranha: 0.6 } },
  { id: "bait_meat", slot: "bait", name: { ru: "Кусочки мяса", en: "Meat Chunks" }, price: AUTO, premium: false, minLevel: 50, pack: 10, tackle: "float",
    attracts: { piranha: 2.2, black_piranha: 2, electric_eel: 1.6, motoro: 1.4, tiger_catfish: 1, redtail: 0.5, catfish: 0.8 } },
  { id: "lure_popper", slot: "bait", name: { ru: "Поппер", en: "Popper" }, price: AUTO, premium: false, minLevel: 52, pack: 1, tackle: "spin", lure: true,
    attracts: { peacock_bass: 2.4, arowana: 2, golden_dorado: 1.8, payara: 1.6, black_piranha: 1, asp: 1.6 } },
  { id: "lure_swimbait", slot: "bait", name: { ru: "Большой свимбейт", en: "Big Swimbait" }, price: AUTO, premium: false, minLevel: 58, pack: 1, tackle: "spin", lure: true,
    attracts: { arapaima: 2, piraiba: 1.6, redtail: 2, tiger_catfish: 1.8, payara: 2, golden_dorado: 1.6, catfish: 1.6, taimen: 1.6 } },
  { id: "bait_bloodworm", slot: "bait", name: { ru: "Мотыль", en: "Bloodworm" }, price: AUTO, premium: false, minLevel: 22, pack: 20, tackle: "float",
    attracts: { frost_ruffe: 1.8, snow_roach: 1.6, ice_perch: 1.6, moon_smelt: 1.6, icicle_fish: 1.4, rime_fish: 1.4, polar_whitefish: 1.2, snowman_perch: 0.8, roach: 1.4, perch: 1.2, rust_roach: 1.8, two_head_ruffe: 1.6, three_eyed_perch: 1.6, toothy_crucian: 1.6, glow_bream: 1.4 } },
  { id: "lure_icespoon", slot: "bait", name: { ru: "Зимняя блесна", en: "Ice Spoon" }, price: AUTO, premium: false, minLevel: 30, pack: 1, tackle: "spin", lure: true,
    attracts: { snowman_perch: 2, crystal_pike: 2, blizzard_nelma: 1.8, glow_char: 1.6, ice_perch: 1.4, aurora_fish: 1.4 } },
  { id: "bait_glowgrub", slot: "bait", name: { ru: "Светящийся мормыш", en: "Glow Grub" }, price: AUTO, premium: false, minLevel: 35, pack: 20, tackle: "float",
    attracts: { glow_char: 2, rime_fish: 1.8, aurora_fish: 1.6, polar_whitefish: 1.6, moon_smelt: 1.4, glass_burbot: 1.2, blizzard_nelma: 1 } },
  { id: "lure_balancer", slot: "bait", name: { ru: "Балансир «Полярный»", en: "Balance Jig “Polar”" }, price: AUTO, premium: false, minLevel: 60, pack: 1, tackle: "spin", lure: true,
    attracts: { blizzard_taimen: 2, ice_dragon: 2, star_sturgeon: 1.8, crystal_pike: 1.6, snow_whale: 1.6, ice_lord: 1.4 } },
  { id: "bait_glowworm", slot: "bait", name: { ru: "Светящийся червь", en: "Glow Worm" }, price: AUTO, premium: false, minLevel: 45, pack: 20, tackle: "float",
    attracts: { rust_roach: 1.8, two_head_ruffe: 1.6, three_eyed_perch: 1.6, toothy_crucian: 1.6, glow_bream: 1.8, shell_carp: 1.2 } },
  { id: "lure_rustspoon", slot: "bait", name: { ru: "Ржавая блесна", en: "Rusty Spoon" }, price: AUTO, premium: false, minLevel: 50, pack: 1, tackle: "spin", lure: true,
    attracts: { three_eyed_perch: 1.8, spiky_pike: 2, crystal_zander: 1.8, hydra_eel: 1.4, tentacle_catfish: 1.2 } },
  { id: "bait_mutantgrub", slot: "bait", name: { ru: "Личинка-мутант", en: "Mutant Grub" }, price: AUTO, premium: false, minLevel: 58, pack: 20, tackle: "float",
    attracts: { shell_carp: 2, glow_bream: 1.6, hydra_eel: 1.8, tentacle_catfish: 1.6, toothy_crucian: 1.4, neon_sturgeon: 1.2 } },
  { id: "lure_isotope", slot: "bait", name: { ru: "Блесна «Осколок»", en: "Lure “Shard”" }, price: AUTO, premium: false, minLevel: 72, pack: 1, tackle: "spin", lure: true,
    attracts: { meteor_fish: 2, neon_sturgeon: 1.8, anomaly_fish: 1.8, crystal_zander: 1.6, tentacle_catfish: 1.6, zone_leviathan: 1.4 } },
  { id: "bait_shrimp", slot: "bait", name: { ru: "Креветка", en: "Shrimp" }, price: AUTO, premium: false, minLevel: 30, pack: 10, tackle: "sea",
    attracts: { horse_mackerel: 1.6, mullet: 1.4, flounder: 1.5, garfish: 1.2, sea_bass: 1, goby: 1.8, gilthead: 1.6, sea_perch: 1.3, turbot: 1.2, pollock: 1, flying_fish: 1.8, red_snapper: 1.3, bonito: 0.8, bonefish: 1.8, snook: 1.6, permit: 1.5, parrotfish: 1.4 } },
  { id: "bait_squid", slot: "bait", name: { ru: "Кальмар", en: "Squid" }, price: AUTO, premium: false, minLevel: 36, pack: 10, tackle: "sea",
    attracts: { cod: 1.8, sea_bass: 1.5, flounder: 1.2, bluefish: 1.3, tuna: 0.8, swordfish: 1, conger: 1.8, moray: 1.8, wolffish: 1.6, monkfish: 1.6, grouper: 1.5, halibut: 1.4, turbot: 1.3, sea_perch: 1, red_snapper: 1.6, blue_shark: 1.4, hammerhead: 1.4, mako: 1.2, tiger_shark: 1.2, sunfish: 1, trevally: 1.2, barracuda: 1, mahi: 1, yellowfin: 0.8, napoleon: 1.5, opah: 1.6, tarpon: 1.2, roosterfish: 1.2, permit: 1 } },
  { id: "lure_pilker", slot: "bait", name: { ru: "Пилькер", en: "Pilker Jig" }, price: AUTO, premium: false, minLevel: 42, pack: 1, tackle: "sea", lure: true,
    attracts: { cod: 2.2, mackerel: 2, horse_mackerel: 1.5, bluefish: 1.6, garfish: 1, pollock: 2, sea_perch: 1.4, halibut: 1.2, wolffish: 1, grouper: 1, bonito: 1.6, red_snapper: 1.4, albacore: 1, barracuda: 1, snook: 1.4, parrotfish: 1, roosterfish: 1 } },
  { id: "bait_mackerel", slot: "bait", name: { ru: "Живая макрель", en: "Live Mackerel" }, price: AUTO, premium: false, minLevel: 72, pack: 10, tackle: "sea",
    attracts: { tarpon: 2.2, sailfish: 1.8, roosterfish: 1.8, striped_marlin: 1.6, black_marlin: 1.6, napoleon: 1.2, tiger_shark: 1.4, mako: 1.4, marlin: 1.4, wahoo: 1.4, barracuda: 1.4 } },
  { id: "bait_deepsquid", slot: "bait", name: { ru: "Глубоководный кальмар", en: "Deep-sea Squid" }, price: AUTO, premium: false, minLevel: 90, pack: 10, tackle: "sea",
    attracts: { cod: 1.6, wolffish: 1.8, halibut: 1.8, anglerfish: 2, abyss_eel: 2, ember_fish: 1.8, lava_grouper: 2, ghost_fish: 1.6, oarfish: 1.6, star_ray: 1.8, greenland_shark: 1.6, giant_squid: 1.2 } },
  { id: "lure_legend", slot: "bait", name: { ru: "Приманка «Легенда»", en: "Lure “Legend”" }, price: AUTO, premium: false, minLevel: 94, pack: 1, tackle: "sea", lure: true,
    attracts: { bone_tuna: 2.2, tuna: 2, swordfish: 2, mako: 1.8, tiger_shark: 1.8, great_white: 2, giant_squid: 1.8, kraken: 1.6, lighthouse_keeper: 1.8, oarfish: 1.4, ghost_fish: 1.4, star_ray: 1.4, greenland_shark: 1.4 } },
  { id: "lure_troll", slot: "bait", name: { ru: "Троллинговый «Октопус»", en: "Trolling “Octopus”" }, price: AUTO, premium: false, minLevel: 60, pack: 1, tackle: "sea", lure: true,
    attracts: { tuna: 2.2, marlin: 2, swordfish: 1.6, bluefish: 1, yellowfin: 2, albacore: 2, wahoo: 2, bonito: 1.8, mahi: 1.8, barracuda: 1.8, trevally: 1.6, mako: 0.8, blue_shark: 0.8, striped_marlin: 2, sailfish: 2, black_marlin: 1.8, roosterfish: 1.4, tarpon: 1 } }
];

export const GEAR: Gear[] = [...RODS, ...REELS, ...LINES, ...priceGear(OTHER)];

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
