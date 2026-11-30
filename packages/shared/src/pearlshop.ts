import type { Text } from "./types";

/**
 * Покупка жемчуга за Telegram Stars. Курс 1 жемчужина = 1 Star, крупные наборы дают бонус.
 * Часть купленного идёт в фонд выплат построек: так фонд пополняется настоящими платежами.
 */
export const PEARL_SHOP = {
  /** Доля купленного жемчуга, которая добавляется в фонд выплат */
  fundShare: 0.25,
  /** Валюта Telegram Stars в Bot API */
  currency: "XTR",
  /** Своя сумма пополнения: границы в Stars. Курс 1 к 1, без бонуса */
  customMin: 1,
  customMax: 10000
} as const;

export interface PearlPack {
  id: string;
  /** Цена в Stars */
  stars: number;
  /** Бонусные жемчужины сверх курса 1 к 1 */
  bonus: number;
  name: Text;
}

export const PEARL_PACKS: PearlPack[] = [
  { id: "pp_50", stars: 50, bonus: 0, name: { ru: "Горсть жемчуга", en: "Handful of pearls" } },
  { id: "pp_250", stars: 250, bonus: 15, name: { ru: "Мешочек жемчуга", en: "Pouch of pearls" } },
  { id: "pp_1000", stars: 1000, bonus: 100, name: { ru: "Шкатулка жемчуга", en: "Casket of pearls" } },
  { id: "pp_5000", stars: 5000, bonus: 750, name: { ru: "Сундук жемчуга", en: "Chest of pearls" } }
];

export const PEARL_PACK_BY_ID: Record<string, PearlPack> = Object.fromEntries(PEARL_PACKS.map((p) => [p.id, p]));

/** Сколько жемчужин получает игрок за набор */
export function packPearls(p: PearlPack): number {
  return p.stars + p.bonus;
}

/** Что покупает игрок: набор или своя сумма */
export interface PearlPurchase {
  /** Код покупки: id набора или "c<сумма>" для своей суммы */
  id: string;
  stars: number;
  pearls: number;
  /** Набор, если покупка по набору */
  pack?: PearlPack;
}

/** Код покупки на свою сумму */
export function customId(stars: number): string {
  return `c${stars}`;
}

/** Своя сумма допустима: целое число Stars в границах */
export function customOk(stars: unknown): stars is number {
  return typeof stars === "number" && Number.isInteger(stars) && stars >= PEARL_SHOP.customMin && stars <= PEARL_SHOP.customMax;
}

/** Разбирает код покупки. Неизвестный набор или сумма вне границ дают null */
export function purchaseById(id: unknown): PearlPurchase | null {
  if (typeof id !== "string") return null;
  const pack = PEARL_PACK_BY_ID[id];
  if (pack) return { id, stars: pack.stars, pearls: packPearls(pack), pack };
  const m = /^c([1-9]\d{0,5})$/.exec(id);
  const stars = m ? Number(m[1]) : NaN;
  return customOk(stars) ? { id, stars, pearls: stars } : null;
}

/** Данные счёта: кому и какая покупка. Telegram возвращает их при оплате. */
export function invoicePayload(purchaseId: string, playerId: number): string {
  return `pearls:${purchaseId}:${playerId}`;
}

export function parseInvoicePayload(s: unknown): { purchase: PearlPurchase; playerId: number } | null {
  if (typeof s !== "string") return null;
  const m = /^pearls:([a-z0-9_]+):(\d+)$/.exec(s);
  const purchase = m ? purchaseById(m[1]) : null;
  const playerId = m ? Number(m[2]) : NaN;
  return purchase && Number.isSafeInteger(playerId) ? { purchase, playerId } : null;
}

/** Счёт можно оплатить: покупка существует, счёт выписан этому игроку и сумма совпадает с ценой */
export function checkoutOk(payload: unknown, fromId: number, currency: string, amount: number): boolean {
  const p = parseInvoicePayload(payload);
  return !!p && p.playerId === fromId && currency === PEARL_SHOP.currency && amount === p.purchase.stars;
}
