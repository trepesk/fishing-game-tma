import { FISH, FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { LOCATIONS, REGIONS } from "./data/locations";
import { roundPrice, sellPrice } from "./economy";
import { pickWeighted, rng } from "./rng";
import { SNACK_BY_ID } from "./tonus";
import type { Fish, Text } from "./types";

/**
 * Материалы. Падают при ловле (свои в каждом регионе) или получаются разделкой рыбы.
 * Из них крафтятся прикормки и еда. Лежат в рюкзаке вместе со снастями (id начинаются с mat_).
 * Позже ими можно будет торговать между игроками.
 */
export interface Material {
  id: string;
  name: Text;
  /** Откуда берётся: регион находок или разделка рыбы */
  source: { regionId: string } | "fish";
  /** Редкая находка региона: падает в несколько раз реже обычных */
  rare?: boolean;
  /** Цвет значка */
  tint: string;
}

const m = (id: string, ru: string, en: string, regionId: string, tint: string, rare?: boolean): Material =>
  ({ id: `mat_${id}`, name: { ru, en }, source: { regionId }, tint, ...(rare ? { rare } : {}) });

/** Что получается из рыбы при разделке */
const FISH_MATERIALS: Material[] = [
  { id: "mat_scale", name: { ru: "Рыбья чешуя", en: "Fish scales" }, source: "fish", tint: "#b9c7cf" },
  { id: "mat_roe", name: { ru: "Икра", en: "Roe" }, source: "fish", tint: "#e0704a" },
  { id: "mat_fat", name: { ru: "Рыбий жир", en: "Fish oil" }, source: "fish", tint: "#e8c45a" }
];

/** Находки регионов: две обычные и одна редкая */
const REGION_MATERIALS: Material[] = [
  m("bloodworm", "Мотыль", "Bloodworm", "lakeland", "#b8323a"),
  m("reed", "Камыш", "Reed", "lakeland", "#8a9a4a"),
  m("mussel", "Перловица", "River mussel", "lakeland", "#6a7f8c", true),
  m("clay", "Речная глина", "River clay", "bigriver", "#a8754a"),
  m("crayfish", "Рачок", "Crayfish", "bigriver", "#c4553a"),
  m("isinglass", "Рыбий клей", "Isinglass", "bigriver", "#d8cfa8", true),
  m("moss", "Мох", "Moss", "highlands", "#5f8a4a"),
  m("resin", "Смола", "Pine resin", "highlands", "#c98a2a"),
  m("crystal", "Горный хрусталь", "Rock crystal", "highlands", "#bfe3f0", true),
  m("seaweed", "Водоросли", "Seaweed", "seaside", "#3f7a52"),
  m("salt", "Морская соль", "Sea salt", "seaside", "#e6eef2"),
  m("amber", "Янтарь", "Amber", "seaside", "#e09a2a", true),
  m("liana", "Лиана", "Liana", "jungle", "#4f7a2a"),
  m("fruit", "Дикий плод", "Wild fruit", "jungle", "#e05a7a"),
  m("orchid", "Орхидея", "Orchid", "jungle", "#b86ad8", true),
  m("krill", "Криль", "Krill", "deepsea", "#e88a8a"),
  m("ink", "Чернила кальмара", "Squid ink", "deepsea", "#2a2a3a"),
  m("coral", "Коралл", "Coral", "deepsea", "#e8705a", true),
  m("coconut", "Кокос", "Coconut", "tropics", "#8a6a4a"),
  m("shell", "Ракушка", "Seashell", "tropics", "#f0d8c0"),
  m("ambergris", "Амбра", "Ambergris", "tropics", "#c8b88a", true),
  m("lichen", "Ягель", "Reindeer moss", "winter", "#c8d0b8"),
  m("cranberry", "Клюква", "Cranberry", "winter", "#c8283a"),
  m("frost", "Ледяной кристалл", "Frost crystal", "winter", "#a8d8f0", true),
  m("rust", "Ржавчина", "Rust", "zone", "#a0522d"),
  m("glowshroom", "Светящийся гриб", "Glowshroom", "zone", "#9ae05a"),
  m("anomaly", "Аномальный камень", "Anomaly stone", "zone", "#7a5ad8", true),
  m("driftwood", "Плавник", "Driftwood", "worldsend", "#9a8a7a"),
  m("starsand", "Звёздный песок", "Star sand", "worldsend", "#d8c8f0"),
  m("meteorite", "Метеорит", "Meteorite", "worldsend", "#4a4a5a", true)
];

export const MATERIALS: Material[] = [...FISH_MATERIALS, ...REGION_MATERIALS];
export const MATERIAL_BY_ID: Record<string, Material> = Object.fromEntries(MATERIALS.map((x) => [x.id, x]));

export function isMaterial(id: string): boolean {
  return id in MATERIAL_BY_ID;
}

export const CRAFT = {
  /** Шанс находки за пойманную рыбу: базовый и прибавка за каждую ступень редкости рыбы */
  findBase: 0.12,
  findPerRarity: 0.03,
  /** Вес редкой находки против обычной */
  rareWeight: 0.12,
  /** Заказов на доске в день */
  ordersPerDay: 3,
  /** Награда за заказ: во столько раз больше, чем скупщик дал бы за такую же рыбу */
  orderMul: 2.2,
  /** Последний заказ дня: рыба с локаций выше уровня игрока, награда больше */
  stretchLevels: 10,
  stretchMul: 3.5
};

function regionMaterials(regionId: string): Material[] {
  return REGION_MATERIALS.filter((x) => typeof x.source === "object" && x.source.regionId === regionId);
}

/**
 * Находка при поимке рыбы. r1 решает, нашлось ли что-то, r2 что именно. Чистая функция: сервер
 * передаёт случайные числа, тесты свои.
 */
export function rollFind(regionId: string, fish: Fish, r1: number, r2: number): string | null {
  const chance = CRAFT.findBase + CRAFT.findPerRarity * (Math.min(5, Math.max(1, fish.rarity)) - 1);
  if (r1 >= chance) return null;
  const pool = regionMaterials(regionId);
  return pickWeighted(pool, (x) => (x.rare ? CRAFT.rareWeight : 1), r2)?.id ?? null;
}

/**
 * Разделка рыбы вместо продажи: чешуя всегда (больше с крупной), икра у редкой рыбы, жир у крупной.
 */
export function butcherYield(fish: Fish, weightKg: number): Record<string, number> {
  const out: Record<string, number> = { mat_scale: Math.min(6, 1 + Math.floor(Math.log2(1 + Math.max(0, weightKg)))) };
  if (fish.rarity >= 3) out.mat_roe = fish.rarity >= 5 ? 2 : 1;
  if (weightKg >= 5) out.mat_fat = Math.min(4, Math.floor(weightKg / 5));
  return out;
}

/** Рецепт: что нужно и что получается. coins: плата за работу, чтобы крафт не был совсем бесплатным. */
export interface Recipe {
  id: string;
  /** id предмета: прикормка или еда */
  out: string;
  qty: number;
  needs: Record<string, number>;
  coins: number;
  minLevel: number;
}

const regionMinLevel = (regionId: string) => Math.min(...LOCATIONS.filter((l) => l.regionId === regionId).map((l) => l.minLevel));

/** Прикормка региона: из его обычных находок и чешуи, плата за работу четверть магазинной цены */
const CHUM_RECIPES: Recipe[] = REGIONS.flatMap((r) => {
  const chum = GEAR_BY_ID[`chum_${r.id}`];
  const [a, b] = regionMaterials(r.id).filter((x) => !x.rare);
  if (!chum || !a || !b) return [];
  return [{ id: `r_${chum.id}`, out: chum.id, qty: 1, needs: { [a.id]: 3, [b.id]: 2, mat_scale: 2 }, coins: roundPrice(chum.price * 0.25), minLevel: chum.minLevel }];
});

/** Еда из улова: уха и жареная рыба, чай из горного мха, морс из клюквы */
const SNACK_RECIPES: Recipe[] = ([
  { id: "r_snack_soup", out: "snack_soup", qty: 1, needs: { mat_scale: 4, mat_reed: 1 }, coins: 0, minLevel: 3 },
  { id: "r_snack_fried_fish", out: "snack_fried_fish", qty: 1, needs: { mat_scale: 3, mat_fat: 1 }, coins: 0, minLevel: 10 },
  { id: "r_snack_tea", out: "snack_tea", qty: 2, needs: { mat_moss: 2 }, coins: 0, minLevel: regionMinLevel("highlands") },
  { id: "r_snack_mors", out: "snack_mors", qty: 2, needs: { mat_cranberry: 2 }, coins: 0, minLevel: regionMinLevel("winter") }
] as Recipe[]).filter((x) => SNACK_BY_ID[x.out]);

/** Только из мастерской, в магазине нет: икра, жир и редкая находка любого региона */
const MASTER_RECIPES: Recipe[] = [
  { id: "r_chum_master", out: "chum_master", qty: 1, needs: { mat_roe: 2, mat_fat: 2, mat_mussel: 1 }, coins: 0, minLevel: 8 },
  { id: "r_chum_master_amber", out: "chum_master", qty: 2, needs: { mat_roe: 3, mat_fat: 3, mat_amber: 1 }, coins: 0, minLevel: regionMinLevel("seaside") }
];

export const RECIPES: Recipe[] = [...CHUM_RECIPES, ...SNACK_RECIPES, ...MASTER_RECIPES];
export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((x) => [x.id, x]));

/** Хватает ли материалов на рецепт */
export function canCraft(r: Recipe, inv: Record<string, number>): boolean {
  return Object.entries(r.needs).every(([id, n]) => (inv[id] ?? 0) >= n);
}

/** Заказ NPC: принести qty рыб вида не легче minKg */
export interface Order {
  idx: number;
  client: "restaurant" | "aquarium" | "scientist";
  fishId: string;
  minKg: number;
  qty: number;
  coins: number;
  /** Материал в награду */
  material: string;
  /** Рыба с локаций выше уровня игрока */
  stretch: boolean;
}

function hash(a: number, b: number): number {
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Доска заказов на день. Одинакова у сервера и клиента: зависит только от игрока, дня и уровня
 * на начало дня (уровень передаётся, чтобы доска не менялась после повышения).
 */
export function ordersFor(playerId: number, day: number, level: number): Order[] {
  const r = rng(hash(playerId, day));
  const open = LOCATIONS.filter((l) => !l.pearlFee && l.minLevel <= level && l.minLevel >= level - 15);
  const near = open.length ? open : LOCATIONS.filter((l) => !l.pearlFee && l.minLevel <= Math.max(1, level));
  const above = LOCATIONS.filter((l) => !l.pearlFee && l.minLevel > level && l.minLevel <= level + CRAFT.stretchLevels);
  const clients: Order["client"][] = ["restaurant", "aquarium", "scientist"];
  const out: Order[] = [];
  const used = new Set<string>();
  for (let idx = 0; idx < CRAFT.ordersPerDay; idx++) {
    const stretch = idx === CRAFT.ordersPerDay - 1 && above.length > 0;
    const pool = stretch ? above : near;
    const loc = pool[Math.floor(r() * pool.length)]!;
    const spawns = loc.spawns.filter((s) => !used.has(s.fishId) && FISH_BY_ID[s.fishId]);
    const spawn = pickWeighted(spawns.length ? spawns : loc.spawns, (s) => s.weight, r()) ?? loc.spawns[0]!;
    const fish = FISH_BY_ID[spawn.fishId] ?? FISH[0]!;
    used.add(fish.id);
    const q = 0.15 + r() * 0.3;
    const minKg = Math.round((fish.minKg + (fish.maxKg - fish.minKg) * q) * 100) / 100;
    const qty = fish.rarity >= 3 ? 1 : 1 + Math.floor(r() * 3);
    const mul = stretch ? CRAFT.stretchMul : CRAFT.orderMul;
    const coins = roundPrice(sellPrice(fish, minKg, loc.id) * qty * mul);
    const mats = regionMaterials(loc.regionId);
    const material = (r() < 0.2 ? mats.find((x) => x.rare) : mats.find((x) => !x.rare)) ?? MATERIALS[0]!;
    out.push({ idx, client: clients[Math.floor(r() * clients.length)]!, fishId: fish.id, minKg, qty, coins, material: material.id, stretch });
  }
  return out;
}
