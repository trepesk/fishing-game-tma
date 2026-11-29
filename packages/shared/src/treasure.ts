import { FISH_BY_ID } from "./data/fish";
import { LOCATIONS, REGIONS } from "./data/locations";
import { pearlPassPrice, roundPrice, sellPrice } from "./economy";
import { passGroup } from "./passes";
import type { Fish, Location, Text } from "./types";

/**
 * Редкие находки при поимке рыбы, сверх материалов: мешочек монет, мешочек жемчуга,
 * артефакт региона (дорого продаётся скупщику, позже товар для рынка) и пропуск в закрытое место края.
 * Мешочки открываются сразу, артефакты и пропуски ложатся в рюкзак.
 */
export const TREASURE = {
  /** Шансы за пойманную рыбу у самой обычной рыбы. Редкая рыба поднимает их, см. rarityMul. */
  coinBag: 0.012,
  artifact: 0.003,
  ticket: 0.0005,
  pearlBag: 0.0005,
  /** +20% к шансам за каждую ступень редкости рыбы сверх первой */
  perRarity: 0.2,
  /** Мешочек монет: от min до max цен этой рыбы у скупщика */
  coinBagMin: 5,
  coinBagMax: 12,
  /** Мешочек жемчуга: столько жемчужин */
  pearlBagMin: 1,
  pearlBagMax: 3,
  /** Артефакт стоит у скупщика столько типичных рыб своего края */
  artifactFish: 60,
  /** Пропуск из находки действует столько часов */
  ticketHours: 4
};

export interface Valuable {
  id: string;
  kind: "artifact" | "ticket";
  regionId: string;
  name: Text;
  tint: string;
}

const ART: Record<string, [string, string, string]> = {
  lakeland: ["Старинный поплавок", "Antique float", "#c9a86a"],
  bigriver: ["Купеческая печать", "Merchant's seal", "#b08a3a"],
  highlands: ["Монастырский колокольчик", "Abbey bell", "#c8b070"],
  seaside: ["Жемчужная раковина", "Pearl conch", "#f0dcd0"],
  jungle: ["Нефритовый идол", "Jade idol", "#4fa87a"],
  deepsea: ["Корабельный компас", "Ship's compass", "#c8a050"],
  tropics: ["Пиратский дублон", "Pirate doubloon", "#e8c040"],
  winter: ["Ледяная корона", "Ice crown", "#bfe6f8"],
  zone: ["Странный прибор", "Strange device", "#9ad85a"],
  worldsend: ["Осколок звезды", "Star shard", "#d8c8ff"]
};

/** Пропуск ведёт в самое доступное закрытое место края (с общим пропуском открывает их все) */
export function ticketTarget(regionId: string): Location | undefined {
  return LOCATIONS.filter((l) => l.pearlFee && l.regionId === regionId).sort((a, b) => a.minLevel - b.minLevel)[0];
}

export const VALUABLES: Valuable[] = REGIONS.flatMap((r) => {
  const out: Valuable[] = [];
  const a = ART[r.id];
  if (a) out.push({ id: `art_${r.id}`, kind: "artifact", regionId: r.id, name: { ru: a[0], en: a[1] }, tint: a[2] });
  if (ticketTarget(r.id)) {
    out.push({
      id: `ticket_${r.id}`, kind: "ticket", regionId: r.id,
      name: { ru: `Пропуск: ${r.name.ru}`, en: `Pass: ${r.name.en}` }, tint: r.tint ?? "#7a9cc8"
    });
  }
  return out;
});
export const VALUABLE_BY_ID: Record<string, Valuable> = Object.fromEntries(VALUABLES.map((v) => [v.id, v]));

/** Типичная цена рыбы в крае: медиана по всем местам, рыба весом в четверть диапазона */
function typicalFishPrice(regionId: string): number {
  const prices = LOCATIONS.filter((l) => l.regionId === regionId).flatMap((l) =>
    l.spawns.map((s) => {
      const f = FISH_BY_ID[s.fishId];
      return f ? sellPrice(f, (f.minKg + f.maxKg) / 4, l.id, 0) : 0;
    })
  ).filter((x) => x > 0).sort((a, b) => a - b);
  return prices[Math.floor(prices.length / 2)] ?? 10;
}

const ART_PRICE: Record<string, number> = Object.fromEntries(
  REGIONS.map((r) => [r.id, roundPrice(typicalFishPrice(r.id) * TREASURE.artifactFish)])
);

/** Сколько скупщик даёт за артефакт */
export function artifactPrice(id: string): number {
  const v = VALUABLE_BY_ID[id];
  return v?.kind === "artifact" ? ART_PRICE[v.regionId] ?? 0 : 0;
}

/** Цена пропуска из находки, если бы его покупали за жемчуг (для подсказки на экране) */
export function ticketWorth(id: string, level: number): number {
  const v = VALUABLE_BY_ID[id];
  const loc = v?.kind === "ticket" ? ticketTarget(v.regionId) : undefined;
  if (!loc) return 0;
  const open = passGroup(loc).filter((l) => level >= l.minLevel);
  const fee = open.length ? Math.max(...open.map((l) => l.pearlFee!)) : loc.pearlFee!;
  return pearlPassPrice(fee, "h4");
}

export type Treasure =
  | { kind: "coins"; n: number }
  | { kind: "pearls"; n: number }
  | { kind: "item"; id: string };

/**
 * Редкая находка при поимке. r1 решает, что выпало (или ничего), r2 размер мешочка.
 * fishPrice: цена этой рыбы у скупщика без насыщения.
 */
export function rollTreasure(regionId: string, fish: Fish, fishPrice: number, r1: number, r2: number): Treasure | null {
  const mul = 1 + TREASURE.perRarity * (Math.min(5, Math.max(1, fish.rarity)) - 1);
  let edge = 0;
  if (r1 < (edge += TREASURE.pearlBag * mul)) {
    return { kind: "pearls", n: TREASURE.pearlBagMin + Math.floor(r2 * (TREASURE.pearlBagMax - TREASURE.pearlBagMin + 1)) };
  }
  if (r1 < (edge += TREASURE.ticket * mul)) {
    return VALUABLE_BY_ID[`ticket_${regionId}`] ? { kind: "item", id: `ticket_${regionId}` } : null;
  }
  if (r1 < (edge += TREASURE.artifact * mul)) {
    return VALUABLE_BY_ID[`art_${regionId}`] ? { kind: "item", id: `art_${regionId}` } : null;
  }
  if (r1 < (edge += TREASURE.coinBag * mul)) {
    const k = TREASURE.coinBagMin + r2 * (TREASURE.coinBagMax - TREASURE.coinBagMin);
    return { kind: "coins", n: Math.max(10, roundPrice(fishPrice * k)) };
  }
  return null;
}
