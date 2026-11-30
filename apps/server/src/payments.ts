import { PEARL_SHOP, checkoutOk, customId, customOk, invoicePayload, parseInvoicePayload, pickLang, purchaseById } from "@bite/shared";
import type { Db } from "./db";
import { GameError } from "./game";

/** Создаёт ссылку на счёт в Stars. Задаётся ботом при запуске; без бота покупки выключены. */
type InvoiceMaker = (o: { title: string; description: string; payload: string; stars: number }) => Promise<string>;
let makeInvoice: InvoiceMaker | null = null;
export function setInvoiceMaker(fn: InvoiceMaker | null): void { makeInvoice = fn; }

const TEXT = {
  ru: (n: number) => `${n} жемчужин для игры «Клёвое место»`,
  en: (n: number) => `${n} pearls for Bite Spot`
};
const CUSTOM_TITLE = { ru: "Жемчуг", en: "Pearls" };

/** Счёт на набор (packId) или на свою сумму (stars) */
export async function createInvoice(db: Db, id: number, packId: unknown, stars?: unknown) {
  let buy;
  if (stars !== undefined && stars !== null) {
    if (!customOk(stars)) throw new GameError("bad_amount");
    buy = purchaseById(customId(stars));
  } else {
    buy = purchaseById(packId);
  }
  if (!buy) throw new GameError("bad_pack");
  if (!makeInvoice) throw new GameError("payments_off");
  const lang = pickLang((await db.query("SELECT lang FROM players WHERE id = $1", [id])).rows[0]?.lang as string | undefined);
  const url = await makeInvoice({ title: buy.pack ? buy.pack.name[lang] : CUSTOM_TITLE[lang], description: TEXT[lang](buy.pearls), payload: invoicePayload(buy.id, id), stars: buy.stars });
  return { url };
}

/** Проверка перед оплатой: Telegram ждёт ответ не дольше 10 секунд */
export async function preCheckout(db: Db, fromId: number, currency: string, amount: number, payload: string): Promise<boolean> {
  if (!checkoutOk(payload, fromId, currency, amount)) return false;
  return !!(await db.query("SELECT 1 FROM players WHERE id = $1", [fromId])).rowCount;
}

/**
 * Оплата прошла: начисляем жемчуг. Telegram может прислать уведомление повторно,
 * поэтому начисление привязано к уникальному charge_id.
 */
export async function creditPayment(db: Db, fromId: number, currency: string, amount: number, payload: string, chargeId: string): Promise<{ credited: number }> {
  const p = parseInvoicePayload(payload);
  if (!p || !checkoutOk(payload, fromId, currency, amount) || !chargeId) throw new GameError("bad_payment");
  const pearls = p.purchase.pearls;
  const ins = await db.query(
    "INSERT INTO star_payments (player_id, pack_id, stars, pearls, charge_id) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (charge_id) DO NOTHING",
    [fromId, p.purchase.id, amount, pearls, chargeId]
  );
  if (!ins.rowCount) return { credited: 0 };
  const up = await db.query("UPDATE players SET pearls = pearls + $2, pearls_bought = pearls_bought + $2 WHERE id = $1", [fromId, pearls]);
  if (!up.rowCount) throw new GameError("no_player");
  // Доля покупки пополняет фонд, из которого платят постройки
  await db.query("UPDATE econ_fund SET balance = balance + $1 WHERE id = 1", [Math.round(pearls * PEARL_SHOP.fundShare)]);
  return { credited: pearls };
}
