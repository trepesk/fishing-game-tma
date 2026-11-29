import { GEAR_BY_ID } from "./data/gear";
import { MATERIAL_BY_ID } from "./crafting";
import { VALUABLE_BY_ID } from "./treasure";
import type { Text } from "./types";

/**
 * Рынок между игроками за монеты или жемчуг: валюту лота выбирает продавец.
 * Продаётся то, что нельзя купить у NPC: материалы, артефакты, пропуска из находок и прикормки,
 * которые делаются только в мастерской. Снасти магазина, купленное за жемчуг и призы не продаются.
 */
export const MARKET = {
  /** Комиссия с продавца: сгорает, выводя монеты из игры */
  fee: 0.05,
  /** Активных лотов на игрока */
  maxLots: 10,
  /** С какого уровня можно продавать (покупать можно всем) */
  minLevel: 10,
  /** Сколько дней лот висит, потом возвращается продавцу */
  lotDays: 3,
  /** Сколько штук в одном лоте */
  maxQty: 999,
  maxPrice: 100_000_000,
  /** Коридор цены вокруг средней цены последних сделок: от low до high раз */
  corridorLow: 0.2,
  corridorHigh: 5,
  /** Средняя считается по стольким последним сделкам, коридор включается от minSales сделок */
  refSales: 20,
  minSales: 5
};

export type MarketCurrency = "coins" | "pearls";
export const MARKET_CURRENCIES: MarketCurrency[] = ["coins", "pearls"];

export type MarketKind = "material" | "valuable" | "craft";

export function marketKind(id: string): MarketKind | null {
  if (MATERIAL_BY_ID[id]) return "material";
  if (VALUABLE_BY_ID[id]) return "valuable";
  const g = GEAR_BY_ID[id];
  if (g?.slot === "chum" && g.craftOnly) return "craft";
  return null;
}

export function isTradeable(id: string): boolean {
  return marketKind(id) !== null;
}

export function marketName(id: string): Text | null {
  return MATERIAL_BY_ID[id]?.name ?? VALUABLE_BY_ID[id]?.name ?? (marketKind(id) === "craft" ? GEAR_BY_ID[id]!.name : null);
}

/**
 * Сколько получит продавец за сделку после комиссии.
 * Жемчуг дорогой и целый: комиссия округляется, поэтому сделки меньше 10 жемчужин проходят без неё.
 */
export function sellerGets(price: number, qty: number, currency: MarketCurrency = "coins"): number {
  const total = price * qty;
  if (currency === "pearls") return total - Math.round(total * MARKET.fee);
  return Math.floor(total * (1 - MARKET.fee));
}

/** Средняя цена последних сделок (медиана, чтобы одна странная сделка её не сдвигала) */
export function refPrice(recent: number[]): number | null {
  if (recent.length < MARKET.minSales) return null;
  const s = [...recent].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Цена вне коридора вокруг средней: защита от перекачки монет между своими аккаунтами */
export function priceAllowed(price: number, ref: number | null): boolean {
  if (!Number.isInteger(price) || price < 1 || price > MARKET.maxPrice) return false;
  if (ref === null) return true;
  return price >= Math.floor(ref * MARKET.corridorLow) && price <= Math.ceil(ref * MARKET.corridorHigh);
}
