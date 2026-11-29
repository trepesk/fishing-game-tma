import type { Bait, Chum, Gear, Landing, Loadout } from "../types";
import { LOCATIONS } from "./locations";
import { AUTO, priceGear } from "../economy";
import { FISH } from "./fish";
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
  { id: "hook_12", slot: "hook", name: { ru: "Крючок №12 тонкий", en: "Fine Hook #12" }, price: AUTO, premium: false, minLevel: 2, minKg: 0, maxKg: 2.5 },
  { id: "hook_6", slot: "hook", name: { ru: "Крючок №6 красный", en: "Red Hook #6" }, price: AUTO, premium: false, minLevel: 6, minKg: 0.5, maxKg: 8 },
  { id: "hook_carp4", slot: "hook", name: { ru: "Карповый №4", en: "Carp Hook #4" }, price: AUTO, premium: false, minLevel: 11, minKg: 1.2, maxKg: 24 },
  { id: "hook_offset", slot: "hook", name: { ru: "Офсетный 2/0", en: "Offset Hook 2/0" }, price: AUTO, premium: false, minLevel: 14, minKg: 1.5, maxKg: 28 },
  { id: "hook_1_0", slot: "hook", name: { ru: "Крючок №1/0 кованый", en: "Forged Hook #1/0" }, price: AUTO, premium: false, minLevel: 17, minKg: 2, maxKg: 34 },
  { id: "hook_carp_pro", slot: "hook", name: { ru: "Карповый №2 «Про»", en: "Carp Hook #2 Pro" }, price: AUTO, premium: false, minLevel: 19, minKg: 2.5, maxKg: 45 },
  { id: "hook_double", slot: "hook", name: { ru: "Двойник №1", en: "Double Hook #1" }, price: AUTO, premium: false, minLevel: 24, minKg: 3.5, maxKg: 85 },
  { id: "hook_treble", slot: "hook", name: { ru: "Тройник №1/0", en: "Treble #1/0" }, price: AUTO, premium: false, minLevel: 26, minKg: 4, maxKg: 95 },
  { id: "hook_8_0", slot: "hook", name: { ru: "Крючок №8/0", en: "Hook #8/0" }, price: AUTO, premium: false, minLevel: 30, minKg: 5, maxKg: 120 },
  { id: "hook_cat", slot: "hook", name: { ru: "Сомовый №10/0", en: "Catfish Hook #10/0" }, price: AUTO, premium: false, minLevel: 35, minKg: 8, maxKg: 200 },
  { id: "hook_circle", slot: "hook", name: { ru: "Круглый морской 8/0", en: "Circle Hook 8/0" }, price: AUTO, premium: false, minLevel: 40, minKg: 10, maxKg: 300 },
  { id: "hook_circle12", slot: "hook", name: { ru: "Круглый морской 12/0", en: "Circle Hook 12/0" }, price: AUTO, premium: false, minLevel: 46, minKg: 12, maxKg: 500 },
  { id: "hook_biggame", slot: "hook", name: { ru: "Крючок Big Game 20/0", en: "Big Game Hook 20/0" }, price: AUTO, premium: false, minLevel: 80, minKg: 30, maxKg: 2500 },
  { id: "hook_claw", slot: "hook", name: { ru: "Коготь", en: "Claw" }, price: 500, premium: true, role: "boost", minLevel: 8, minKg: 0, maxKg: 60 },
  { id: "hook_harpoon", slot: "hook", name: { ru: "Гарпун", en: "Harpoon" }, price: 3500, premium: true, role: "top", minLevel: 45, minKg: 3, maxKg: 3000 },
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
    attracts: { tuna: 2.2, marlin: 2, swordfish: 1.6, bluefish: 1, yellowfin: 2, albacore: 2, wahoo: 2, bonito: 1.8, mahi: 1.8, barracuda: 1.8, trevally: 1.6, mako: 0.8, blue_shark: 0.8, striped_marlin: 2, sailfish: 2, black_marlin: 1.8, roosterfish: 1.4, tarpon: 1 } },
  // Дополнительные наживки и приманки из каталога
  { id: "bait_dough", slot: "bait", name: { ru: "Тесто с анисом", en: "Anise Dough" }, price: AUTO, premium: false, minLevel: 4, pack: 20, tackle: "float",
    attracts: { crucian: 1.8, bream: 1.5, silverbream: 1.6, roach: 1.2, rudd: 1.2, tench: 1.1, vobla: 1.1 } },
  { id: "bait_pea", slot: "bait", name: { ru: "Горох", en: "Peas" }, price: AUTO, premium: false, minLevel: 7, pack: 20, tackle: "float",
    attracts: { bream: 1.8, ide: 1.7, chub: 1.6, tench: 1.2, nase: 1.2, dace: 1.2 } },
  { id: "bait_crawler", slot: "bait", name: { ru: "Выползок", en: "Nightcrawler" }, price: AUTO, premium: false, minLevel: 10, pack: 10, tackle: "float",
    attracts: { bream: 1.7, burbot: 1.9, eel: 1.8, tench: 1.5, ide: 1.3, sterlet: 1.4, chub: 1.2, lenok: 1.3, char: 1.2 } },
  { id: "bait_boilie", slot: "bait", name: { ru: "Бойлы «Клубника»", en: "Strawberry Boilies" }, price: AUTO, premium: false, minLevel: 14, pack: 10, tackle: "float",
    attracts: { carp: 2.6, wild_carp: 2.6, grass_carp: 2.2, silver_carp: 1.4, tench: 1.2, pacu: 1.4 } },
  { id: "bait_pellet", slot: "bait", name: { ru: "Пеллетс халибут", en: "Halibut Pellets" }, price: AUTO, premium: false, minLevel: 18, pack: 20, tackle: "float",
    attracts: { carp: 2.2, silver_carp: 2, sturgeon: 1.8, sterlet: 1.6, wild_carp: 2, bream: 1.4, rainbow_trout: 1.6, catfish: 1 } },
  { id: "bait_crayfish", slot: "bait", name: { ru: "Раковая шейка", en: "Crayfish Tail" }, price: AUTO, premium: false, minLevel: 24, pack: 10, tackle: "float",
    attracts: { chub: 2.2, burbot: 2, eel: 2, perch: 1.4, zander: 1.2, asp: 1 } },
  { id: "bait_frog", slot: "bait", name: { ru: "Лягушка", en: "Frog" }, price: AUTO, premium: false, minLevel: 28, pack: 10, tackle: "float",
    attracts: { catfish: 2.8, snakehead: 2.8, pike: 2.2, chub: 1.4, taimen: 1.4, arapaima: 1.2, redtail: 1.2 } },
  { id: "lure_micro", slot: "bait", name: { ru: "Микроколебалка", en: "Micro Spoon" }, price: AUTO, premium: false, minLevel: 9, pack: 1, tackle: "spin", lure: true,
    attracts: { trout: 2.2, perch: 1.8, grayling: 1.8, rainbow_trout: 1.8, chub: 1.2, dace: 1.2, minnow: 1 } },
  { id: "lure_vibrotail", slot: "bait", name: { ru: "Виброхвост", en: "Paddle Tail" }, price: AUTO, premium: false, minLevel: 11, pack: 1, tackle: "spin", lure: true,
    attracts: { zander: 1.9, perch: 1.8, pike: 1.5, volga_zander: 1.7, asp: 0.8 } },
  { id: "lure_crank", slot: "bait", name: { ru: "Крэнк", en: "Crankbait" }, price: AUTO, premium: false, minLevel: 16, pack: 1, tackle: "spin", lure: true,
    attracts: { perch: 2, chub: 2, zander: 1.5, ide: 1.4, asp: 1.4, pike: 1 } },
  { id: "lure_softworm", slot: "bait", name: { ru: "Червь на офсете", en: "Texas Worm" }, price: AUTO, premium: false, minLevel: 19, pack: 1, tackle: "spin", lure: true,
    attracts: { perch: 2.1, pike: 1.8, snakehead: 1.6, rotan: 1.4, zander: 1.2 } },
  { id: "lure_spinnerbait", slot: "bait", name: { ru: "Спиннербейт", en: "Spinnerbait" }, price: AUTO, premium: false, minLevel: 20, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.3, perch: 1.9, snakehead: 1.6, asp: 1.2, peacock_bass: 1.4 } },
  { id: "lure_jerk", slot: "bait", name: { ru: "Джеркбейт", en: "Jerkbait" }, price: AUTO, premium: false, minLevel: 25, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.5, zander: 1.8, taimen: 2.1, nelma: 1.6, lake_trout: 1.6, asp: 1.6, crystal_pike: 1.4 } },
  { id: "lure_rattlin", slot: "bait", name: { ru: "Раттлин", en: "Rattlin" }, price: AUTO, premium: false, minLevel: 28, pack: 1, tackle: "spin", lure: true,
    attracts: { zander: 2.5, pike: 1.8, perch: 1.8, volga_zander: 2.2, snowman_perch: 1.6, crystal_pike: 1.6, ice_perch: 1.4 } },
  { id: "lure_frog", slot: "bait", name: { ru: "Лягушка-незацепляйка", en: "Hollow Frog" }, price: AUTO, premium: false, minLevel: 31, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.4, snakehead: 2.8, catfish: 1.2, peacock_bass: 1.6, arowana: 1.4 } },
  { id: "lure_walker", slot: "bait", name: { ru: "Уокер", en: "Walker" }, price: AUTO, premium: false, minLevel: 37, pack: 1, tackle: "spin", lure: true,
    attracts: { asp: 2.6, pike: 2, snakehead: 2.2, chub: 1.8, peacock_bass: 2, arowana: 1.6, golden_dorado: 1.4 } },
  { id: "lure_mouse", slot: "bait", name: { ru: "Мышь", en: "Mouse" }, price: AUTO, premium: false, minLevel: 40, pack: 1, tackle: "spin", lure: true,
    attracts: { taimen: 2.6, lenok: 2.4, pike: 2, catfish: 1.4, blizzard_taimen: 1.6, nelma: 1.4, brown_trout: 1.4 } },
  { id: "lure_firetiger", slot: "bait", name: { ru: "Крэнк «Огненный тигр»", en: "Firetiger Crank" }, price: AUTO, premium: false, minLevel: 44, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.6, zander: 2.4, catfish: 1.8, snakehead: 1.8, spiky_pike: 1.6, crystal_zander: 1.4, payara: 1.4 } },
  { id: "lure_glide", slot: "bait", name: { ru: "Глайдбейт", en: "Glide Bait" }, price: AUTO, premium: false, minLevel: 50, pack: 1, tackle: "spin", lure: true,
    attracts: { pike: 2.8, taimen: 2.6, catfish: 1.6, nelma: 1.8, blizzard_taimen: 1.8, spiky_pike: 1.8, arapaima: 1.4 } },
  { id: "bait_seaworm", slot: "bait", name: { ru: "Морской червь", en: "Ragworm" }, price: AUTO, premium: false, minLevel: 32, pack: 10, tackle: "sea",
    attracts: { flounder: 2.1, goby: 2.2, mullet: 2, gilthead: 1.6, sea_perch: 1.5, turbot: 1.5, bonefish: 1.4, permit: 1.2 } },
  { id: "bait_mussel", slot: "bait", name: { ru: "Мидия", en: "Mussel" }, price: AUTO, premium: false, minLevel: 34, pack: 10, tackle: "sea",
    attracts: { gilthead: 2.3, goby: 1.8, sea_perch: 2, wolffish: 1.6, parrotfish: 1.8, permit: 1.6, flounder: 1.3, cod: 1.1 } },
  { id: "lure_sabiki", slot: "bait", name: { ru: "Самодур", en: "Sabiki Rig" }, price: AUTO, premium: false, minLevel: 33, pack: 1, tackle: "sea", lure: true,
    attracts: { horse_mackerel: 2.4, mackerel: 2.4, garfish: 2, flying_fish: 1.6, pollock: 1.4, bonito: 1 } },
  { id: "lure_seajig", slot: "bait", name: { ru: "Морской виброхвост", en: "Sea Paddle Tail" }, price: AUTO, premium: false, minLevel: 39, pack: 1, tackle: "sea", lure: true,
    attracts: { sea_bass: 2.4, bluefish: 2.2, cod: 1.8, pollock: 1.6, snook: 1.8, grouper: 1.2, barracuda: 1.2 } },
  { id: "lure_squidjig", slot: "bait", name: { ru: "Кальмарница", en: "Squid Jig" }, price: AUTO, premium: false, minLevel: 47, pack: 1, tackle: "sea", lure: true,
    attracts: { bluefish: 2, conger: 1.6, moray: 1.6, grouper: 1.8, red_snapper: 1.8, trevally: 1.6 } },
  { id: "lure_trollminnow", slot: "bait", name: { ru: "Троллинговый воблер", en: "Trolling Minnow" }, price: AUTO, premium: false, minLevel: 66, pack: 1, tackle: "sea", lure: true,
    attracts: { tuna: 2.3, bluefish: 2, grouper: 2, wahoo: 2.2, barracuda: 2.2, mahi: 2, yellowfin: 1.8, trevally: 1.8, bonito: 1.6 } },
  { id: "lure_skirt", slot: "bait", name: { ru: "Тиза «Марлин»", en: "Marlin Skirt Lure" }, price: AUTO, premium: false, minLevel: 75, pack: 1, tackle: "sea", lure: true,
    attracts: { marlin: 2.6, swordfish: 2.4, striped_marlin: 2.4, black_marlin: 2.4, sailfish: 2.2, tuna: 1.6, yellowfin: 1.6, mako: 1.2 } },
  // Дополнительные морские наживки
  { id: "bait_sardine", slot: "bait", name: { ru: "Сардина", en: "Sardine" }, price: AUTO, premium: false, minLevel: 38, pack: 10, tackle: "sea",
    attracts: { sea_bass: 2, bluefish: 2, bonito: 1.8, mackerel: 1.6, garfish: 1.6, pollock: 1.4, cod: 1.2, albacore: 1.2 } },
  { id: "bait_crab", slot: "bait", name: { ru: "Краб", en: "Shore Crab" }, price: AUTO, premium: false, minLevel: 41, pack: 10, tackle: "sea",
    attracts: { gilthead: 2.2, wolffish: 2, sea_bass: 1.6, permit: 2.2, bonefish: 1.6, parrotfish: 1.6, grouper: 1.4, turbot: 1.2 } },
  { id: "bait_anchovy", slot: "bait", name: { ru: "Хамса", en: "Anchovies" }, price: AUTO, premium: false, minLevel: 44, pack: 10, tackle: "sea",
    attracts: { horse_mackerel: 2.2, mackerel: 2, garfish: 2, bonito: 2, bluefish: 1.6, flying_fish: 1.6, albacore: 1.4, snook: 1.4 } },
  { id: "bait_herring", slot: "bait", name: { ru: "Филе сельди", en: "Herring Fillet" }, price: AUTO, premium: false, minLevel: 46, pack: 10, tackle: "sea",
    attracts: { cod: 2.2, pollock: 2, halibut: 1.8, turbot: 1.8, conger: 1.6, flounder: 1.6, sea_perch: 1.6, monkfish: 1.4 } },
  { id: "bait_octopus", slot: "bait", name: { ru: "Осьминожка", en: "Baby Octopus" }, price: AUTO, premium: false, minLevel: 50, pack: 10, tackle: "sea",
    attracts: { grouper: 2.2, moray: 2.2, conger: 2, red_snapper: 1.8, monkfish: 1.8, napoleon: 1.6, halibut: 1.4, trevally: 1.2 } },
  { id: "bait_cuttlefish", slot: "bait", name: { ru: "Каракатица", en: "Cuttlefish" }, price: AUTO, premium: false, minLevel: 56, pack: 10, tackle: "sea",
    attracts: { red_snapper: 2.2, grouper: 2, trevally: 1.8, barracuda: 1.8, opah: 1.8, sunfish: 1.6, blue_shark: 1.4, mahi: 1.4 } },
  { id: "bait_urchin", slot: "bait", name: { ru: "Морской ёж", en: "Sea Urchin" }, price: AUTO, premium: false, minLevel: 60, pack: 10, tackle: "sea",
    attracts: { parrotfish: 2.6, permit: 2.4, napoleon: 2.2, bonefish: 1.8, gilthead: 1.8, wolffish: 1.6 } },
  { id: "bait_flyingfish", slot: "bait", name: { ru: "Летучая рыба", en: "Flying Fish" }, price: AUTO, premium: false, minLevel: 62, pack: 10, tackle: "sea",
    attracts: { mahi: 2.4, sailfish: 2.2, wahoo: 2, yellowfin: 2, striped_marlin: 1.8, marlin: 1.6, barracuda: 1.6, albacore: 1.6 } },
  { id: "bait_lobster", slot: "bait", name: { ru: "Хвост лангуста", en: "Lobster Tail" }, price: AUTO, premium: false, minLevel: 68, pack: 10, tackle: "sea",
    attracts: { napoleon: 2.6, grouper: 2.4, roosterfish: 2, snook: 2, permit: 1.8, tarpon: 1.6, red_snapper: 1.6, opah: 1.4 } },
  { id: "bait_bonito", slot: "bait", name: { ru: "Живой бонито", en: "Live Bonito" }, price: AUTO, premium: false, minLevel: 80, pack: 10, tackle: "sea",
    attracts: { black_marlin: 2.4, marlin: 2.2, swordfish: 2, tuna: 2, mako: 1.8, striped_marlin: 1.8, sailfish: 1.6, tiger_shark: 1.4 } },
  { id: "bait_chum", slot: "bait", name: { ru: "Акулья нарезка", en: "Shark Chunk" }, price: AUTO, premium: false, minLevel: 84, pack: 10, tackle: "sea",
    attracts: { tiger_shark: 2.6, mako: 2.4, hammerhead: 2.4, blue_shark: 2.2, great_white: 1.6, greenland_shark: 1.4, conger: 1.2 } },
  { id: "bait_glowkrill", slot: "bait", name: { ru: "Светящийся криль", en: "Glow Krill" }, price: AUTO, premium: false, minLevel: 96, pack: 10, tackle: "sea",
    attracts: { ghost_fish: 2.4, star_ray: 2.2, ember_fish: 2.2, oarfish: 2, anglerfish: 1.8, abyss_eel: 1.8, bone_tuna: 1.6, lava_grouper: 1.4 } },
  // Дополнительные морские приманки
  { id: "lure_castjig", slot: "bait", name: { ru: "Кастинговый джиг", en: "Casting Jig" }, price: AUTO, premium: false, minLevel: 36, pack: 1, tackle: "sea", lure: true,
    attracts: { horse_mackerel: 2, mackerel: 2.2, garfish: 1.8, bluefish: 1.8, sea_bass: 1.6, bonito: 1.4 } },
  { id: "lure_seaspoon", slot: "bait", name: { ru: "Морская колебалка", en: "Sea Spoon" }, price: AUTO, premium: false, minLevel: 45, pack: 1, tackle: "sea", lure: true,
    attracts: { sea_bass: 2.4, bluefish: 2.2, pollock: 2, cod: 1.6, barracuda: 1.6, snook: 1.6, trevally: 1.4 } },
  { id: "lure_feather", slot: "bait", name: { ru: "Троллинговое перо", en: "Trolling Feather" }, price: AUTO, premium: false, minLevel: 54, pack: 1, tackle: "sea", lure: true,
    attracts: { bonito: 2.6, albacore: 2.4, mackerel: 2, mahi: 2, yellowfin: 1.6, wahoo: 1.4 } },
  { id: "lure_seapopper", slot: "bait", name: { ru: "Морской поппер", en: "Sea Popper" }, price: AUTO, premium: false, minLevel: 64, pack: 1, tackle: "sea", lure: true,
    attracts: { trevally: 2.8, roosterfish: 2.4, barracuda: 2.2, mahi: 2, tarpon: 1.8, yellowfin: 1.8, snook: 1.6 } },
  { id: "lure_stickbait", slot: "bait", name: { ru: "Стикбейт", en: "Stickbait" }, price: AUTO, premium: false, minLevel: 70, pack: 1, tackle: "sea", lure: true,
    attracts: { yellowfin: 2.6, tuna: 2.2, wahoo: 2.2, sailfish: 2, trevally: 2, tarpon: 2, roosterfish: 1.8 } },
  { id: "lure_deepjig", slot: "bait", name: { ru: "Глубинный джиг", en: "Deep Jig" }, price: AUTO, premium: false, minLevel: 88, pack: 1, tackle: "sea", lure: true,
    attracts: { halibut: 2.4, grouper: 2.2, opah: 2.2, anglerfish: 2, abyss_eel: 1.8, lava_grouper: 2, greenland_shark: 1.6, oarfish: 1.6, bone_tuna: 1.4 } }
];

/**
 * Трофейные наживки за жемчуг, по две в каждый раздел. Берут всю рыбу своего раздела до уровня upTo,
 * но редкая клюёт намного охотнее обычной, а вес выходит крупнее (trophy).
 * Наживка продаётся пачкой, приманка одна и не теряется при обрыве.
 */
const RARITY_PULL = [0.3, 0.6, 1.6, 2.4, 3];
const RARITY_OF: Record<string, number> = Object.fromEntries(FISH.map((f) => [f.id, f.rarity]));
function trophyAttracts(tackle: Bait["tackle"], upTo: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of OTHER) {
    if (g.slot !== "bait" || g.tackle !== tackle || g.minLevel > upTo) continue;
    for (const id of Object.keys(g.attracts)) out[id] = RARITY_PULL[(RARITY_OF[id] ?? 1) - 1] ?? 1;
  }
  return out;
}
const pearlBait = (id: string, ru: string, en: string, tackle: Bait["tackle"], lure: boolean, role: "boost" | "top", minLevel: number, price: number, upTo: number): Bait => ({
  id, slot: "bait", name: { ru, en }, price, premium: true, role, minLevel, pack: lure ? 1 : 10, tackle, ...(lure ? { lure: true } : {}),
  trophy: role === "top" ? 2 : 1.5, attracts: trophyAttracts(tackle, upTo)
});
const PEARL_BAITS: Bait[] = [
  pearlBait("bait_goldworm", "Золотой мотыль", "Golden Bloodworm", "float", false, "boost", 4, 15, 45),
  pearlBait("bait_pearlboilie", "Бойл «Жемчужина»", "Pearl Boilie", "float", false, "top", 30, 40, 100),
  pearlBait("lure_pearlspinner", "Перламутровая вертушка", "Mother-of-Pearl Spinner", "spin", true, "boost", 9, 150, 45),
  pearlBait("lure_phoenix", "Воблер «Феникс»", "Phoenix Wobbler", "spin", true, "top", 45, 600, 100),
  pearlBait("bait_pearlshrimp", "Жемчужная креветка", "Pearl Shrimp", "sea", false, "boost", 32, 20, 70),
  pearlBait("bait_goldsquid", "Золотой кальмар", "Golden Squid", "sea", false, "top", 70, 50, 100),
  pearlBait("lure_pearlpilker", "Жемчужный пилькер", "Pearl Pilker", "sea", true, "boost", 34, 200, 70),
  pearlBait("lure_kraken", "Тиза «Кракен»", "Kraken Skirt Lure", "sea", true, "top", 80, 800, 100)
];

/**
 * Подхват: рыба считается пойманной за reachM метров до берега, если подходит по весу.
 * Подсаки берут мелкую и среднюю рыбу, багры только крупную, гарпуны работают только в море.
 */
const land = (id: string, ru: string, en: string, kind: Landing["kind"], minLevel: number, reachM: number, minKg: number, maxKg: number, pearls?: [number, "boost" | "top"]): Landing => ({
  id, slot: "landing", kind, name: { ru, en }, minLevel, reachM, minKg, maxKg, seaOnly: kind === "harpoon" || undefined,
  price: pearls ? pearls[0] : AUTO, premium: !!pearls, role: pearls?.[1]
});
const LANDING: Landing[] = [
  land("net_basic", "Подсачек", "Hand Net", "net", 3, 1, 0, 3),
  land("net_fold", "Складной подсак", "Folding Net", "net", 9, 1.5, 0, 8),
  land("net_carp", "Карповый подсак", "Carp Net", "net", 16, 2, 0, 25),
  land("net_giant", "Подсак «Великан»", "Giant Net", "net", 28, 2.5, 0, 45),
  land("gaff_short", "Багорик", "Short Gaff", "gaff", 20, 2.5, 8, 80),
  land("gaff_long", "Багор", "Long Gaff", "gaff", 36, 3.5, 15, 220),
  land("gaff_hook", "Абордажный крюк", "Boarding Hook", "gaff", 55, 4.5, 30, 600),
  land("harp_hand", "Ручной гарпун", "Hand Harpoon", "harpoon", 45, 5, 20, 400),
  land("harp_heavy", "Тяжёлый гарпун", "Heavy Harpoon", "harpoon", 70, 7, 50, 3000),
  land("net_pearl", "Перламутровый подсак", "Mother-of-Pearl Net", "net", 6, 3, 0, 60, [300, "boost"]),
  land("harp_trident", "Трезубец", "Trident", "harpoon", 50, 8, 10, 5000, [2500, "top"])
];

/**
 * Прикормки за монеты: по одной на регион, работают час на редкую, эпическую и легендарную рыбу этого региона.
 * Список рыбы собирается из локаций региона, поэтому новая рыба попадает в прикормку сама.
 */
const REGION_CHUMS: [string, string, string][] = [
  ["lakeland", "Прикормка «Озёрная»", "Lake Groundbait"],
  ["bigriver", "Прикормка «Речная»", "River Groundbait"],
  ["highlands", "Прикормка «Горная»", "Highland Groundbait"],
  ["seaside", "Прикормка «Прибрежная»", "Coastal Chum"],
  ["jungle", "Прикормка «Джунгли»", "Jungle Groundbait"],
  ["deepsea", "Прикормка «Океанская»", "Ocean Chum"],
  ["tropics", "Прикормка «Тропическая»", "Tropical Chum"],
  ["winter", "Прикормка «Зимняя»", "Winter Groundbait"],
  ["zone", "Прикормка «Аномальная»", "Anomaly Groundbait"],
  ["worldsend", "Прикормка «Край света»", "World's End Chum"]
];
const CHUMS: Chum[] = REGION_CHUMS.map(([regionId, ru, en]) => {
  const locs = LOCATIONS.filter((l) => l.regionId === regionId);
  const targets = [...new Set(locs.flatMap((l) => l.spawns.map((s) => s.fishId)))].filter((id) => (FISH.find((f) => f.id === id)?.rarity ?? 0) >= 3);
  return {
    id: `chum_${regionId}`, slot: "chum" as const, name: { ru, en }, price: AUTO, premium: false,
    minLevel: Math.min(...locs.map((l) => l.minLevel)), hours: 1, regionId, targets, boost: 2.5, capMul: 1.5, trophy: 1.25
  };
}).filter((c) => c.targets!.length > 0);
/** Прикормки за жемчуг: 4 часа, клюёт вся рыба локации, редкая чаще, вся крупнее */
const PEARL_CHUMS: Chum[] = [
  { id: "chum_pearl", slot: "chum", name: { ru: "Жемчужная прикормка", en: "Pearl Groundbait" }, price: 60, premium: true, role: "boost", minLevel: 5, hours: 4, boost: 2, capMul: 1.5, trophy: 1.5 },
  { id: "chum_royal", slot: "chum", name: { ru: "Королевская прикормка", en: "Royal Groundbait" }, price: 150, premium: true, role: "top", minLevel: 30, hours: 4, boost: 3, capMul: 2, trophy: 2 }
];
/** Прикормка мастера: только из мастерской (packages/shared/src/crafting.ts). 2 часа, вся рыба локации, крупнее обычного */
const CRAFT_CHUMS: Chum[] = [
  { id: "chum_master", slot: "chum", name: { ru: "Прикормка мастера", en: "Master Groundbait" }, price: 0, premium: false, craftOnly: true, minLevel: 8, hours: 2, boost: 1.8, capMul: 1.4, trophy: 1.6 }
];

export const GEAR: Gear[] = [...RODS, ...REELS, ...LINES, ...priceGear(OTHER), ...PEARL_BAITS, ...priceGear(LANDING), ...priceGear(CHUMS), ...PEARL_CHUMS, ...CRAFT_CHUMS];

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
