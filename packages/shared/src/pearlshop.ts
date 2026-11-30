import type { Text } from "./types";

/**
 * Покупка жемчуга за Telegram Stars. Курс 1 жемчужина = 1 Star, крупные наборы дают бонус.
 * Часть купленного идёт в фонд выплат построек: так фонд пополняется настоящими платежами.
 */
export const PEARL_SHOP = {
  /** Доля купленного жемчуга, которая добавляется в фонд выплат */
  fundShare: 0.25,
  /** Валюта Telegram Stars в Bot API */
  currency: "XTR"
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

/** Данные счёта: кому и какой набор. Telegram возвращает их при оплате. */
export function invoicePayload(packId: string, playerId: number): string {
  return `pearls:${packId}:${playerId}`;
}

export function parseInvoicePayload(s: unknown): { pack: PearlPack; playerId: number } | null {
  if (typeof s !== "string") return null;
  const m = /^pearls:([a-z0-9_]+):(\d+)$/.exec(s);
  const pack = m ? PEARL_PACK_BY_ID[m[1]!] : undefined;
  const playerId = m ? Number(m[2]) : NaN;
  return pack && Number.isSafeInteger(playerId) ? { pack, playerId } : null;
}

/** Счёт можно оплатить: набор существует, счёт выписан этому игроку и сумма совпадает с ценой набора */
export function checkoutOk(payload: unknown, fromId: number, currency: string, amount: number): boolean {
  const p = parseInvoicePayload(payload);
  return !!p && p.playerId === fromId && currency === PEARL_SHOP.currency && amount === p.pack.stars;
}
