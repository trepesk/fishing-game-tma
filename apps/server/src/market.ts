import { MARKET, MARKET_CURRENCIES, type MarketCurrency, isTradeable, levelFromXp, priceAllowed, refPrice, sellerGets } from "@bite/shared";
import type { Db } from "./db";
import { GameError, lockPlayer } from "./game";

/** Средняя цена по последним сделкам товара в этой валюте */
async function refOf(db: Db, itemId: string, currency: MarketCurrency): Promise<number | null> {
  const rows = (await db.query(
    "SELECT price FROM market_sales WHERE item_id = $1 AND currency = $2 ORDER BY at DESC LIMIT $3", [itemId, currency, MARKET.refSales]
  )).rows;
  return refPrice(rows.map((r) => Number(r.price)));
}

function currencyOf(v: unknown): MarketCurrency {
  if (v === undefined) return "coins";
  if (!MARKET_CURRENCIES.includes(v as MarketCurrency)) throw new GameError("bad_currency");
  return v as MarketCurrency;
}

async function give(db: Db, id: number, itemId: string, qty: number): Promise<void> {
  await db.query(
    `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty`, [id, itemId, qty]
  );
}

/** Истёкшие лоты игрока: закрываем и возвращаем товар в рюкзак */
export async function returnExpired(db: Db, id: number): Promise<void> {
  const rows = (await db.query(
    "UPDATE market_lots SET closed_at = now() WHERE seller_id = $1 AND closed_at IS NULL AND expires_at <= now() RETURNING item_id, left_qty", [id]
  )).rows;
  for (const r of rows) if (Number(r.left_qty) > 0) await give(db, id, r.item_id as string, Number(r.left_qty));
}

/** Свои открытые лоты: для состояния игры */
export async function myLots(db: Db, id: number) {
  await returnExpired(db, id);
  return (await db.query(
    "SELECT id, item_id, qty, left_qty, price, currency, expires_at FROM market_lots WHERE seller_id = $1 AND closed_at IS NULL ORDER BY id", [id]
  )).rows.map((r) => ({
    id: Number(r.id), itemId: r.item_id as string, qty: Number(r.qty), left: Number(r.left_qty), price: Number(r.price),
    currency: r.currency as MarketCurrency, expiresAt: (r.expires_at as Date).toISOString()
  }));
}

/** Витрина: по каждому товару и валюте самая низкая цена, сколько штук и средняя цена сделок */
export async function overview(db: Db) {
  const rows = (await db.query(
    `SELECT item_id, currency, min(price) AS min_price, sum(left_qty)::int AS qty, count(*)::int AS lots
     FROM market_lots WHERE closed_at IS NULL AND expires_at > now() GROUP BY item_id, currency ORDER BY item_id, currency`
  )).rows;
  const out = [];
  for (const r of rows) {
    const currency = r.currency as MarketCurrency;
    out.push({ itemId: r.item_id as string, currency, minPrice: Number(r.min_price), qty: Number(r.qty), lots: Number(r.lots), ref: await refOf(db, r.item_id as string, currency) });
  }
  return out;
}

/** Лоты одного товара, дешёвые первыми, и средняя цена (для подсказки при продаже) */
export async function lotsOf(db: Db, id: number, itemId: unknown) {
  if (typeof itemId !== "string" || !isTradeable(itemId)) throw new GameError("bad_item");
  const lots = (await db.query(
    `SELECT id, seller_id, left_qty, price, currency FROM market_lots
     WHERE item_id = $1 AND closed_at IS NULL AND expires_at > now() ORDER BY currency, price, id LIMIT 100`, [itemId]
  )).rows.map((r) => ({ id: Number(r.id), left: Number(r.left_qty), price: Number(r.price), currency: r.currency as MarketCurrency, mine: Number(r.seller_id) === id }));
  return { itemId, lots, ref: { coins: await refOf(db, itemId, "coins"), pearls: await refOf(db, itemId, "pearls") } };
}

export async function list(db: Db, id: number, itemId: unknown, qty: unknown, price: unknown, cur?: unknown) {
  if (typeof itemId !== "string" || !isTradeable(itemId)) throw new GameError("bad_item");
  const currency = currencyOf(cur);
  if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > MARKET.maxQty) throw new GameError("bad_qty");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < MARKET.minLevel) throw new GameError("level_too_low");
  if (!priceAllowed(price as number, await refOf(db, itemId, currency))) throw new GameError("bad_price");
  await returnExpired(db, id);
  const open = (await db.query("SELECT count(*)::int AS n FROM market_lots WHERE seller_id = $1 AND closed_at IS NULL", [id])).rows[0].n as number;
  if (open >= MARKET.maxLots) throw new GameError("too_many_lots");
  const took = await db.query("UPDATE inventory SET qty = qty - $3 WHERE player_id = $1 AND gear_id = $2 AND qty >= $3", [id, itemId, qty]);
  if (!took.rowCount) throw new GameError("no_item");
  const row = (await db.query(
    `INSERT INTO market_lots (seller_id, item_id, qty, left_qty, price, currency, expires_at)
     VALUES ($1, $2, $3, $3, $4, $5, now() + make_interval(days => $6)) RETURNING id`, [id, itemId, qty, price, currency, MARKET.lotDays]
  )).rows[0];
  return { lotId: Number(row.id) };
}

export async function cancel(db: Db, id: number, lotId: unknown) {
  if (!Number.isSafeInteger(lotId)) throw new GameError("bad_lot");
  await lockPlayer(db, id);
  const r = (await db.query(
    "UPDATE market_lots SET closed_at = now() WHERE id = $1 AND seller_id = $2 AND closed_at IS NULL RETURNING item_id, left_qty", [lotId, id]
  )).rows[0];
  if (!r) throw new GameError("bad_lot");
  if (Number(r.left_qty) > 0) await give(db, id, r.item_id as string, Number(r.left_qty));
  return { returned: Number(r.left_qty) };
}

export async function buy(db: Db, id: number, lotId: unknown, qty: unknown) {
  if (!Number.isSafeInteger(lotId)) throw new GameError("bad_lot");
  if (!Number.isInteger(qty) || (qty as number) < 1) throw new GameError("bad_qty");
  const n = qty as number;
  const buyer = await lockPlayer(db, id);
  const lot = (await db.query(
    "SELECT seller_id, item_id, left_qty, price, currency FROM market_lots WHERE id = $1 AND closed_at IS NULL AND expires_at > now() FOR UPDATE", [lotId]
  )).rows[0];
  if (!lot) throw new GameError("lot_gone");
  const sellerId = Number(lot.seller_id);
  if (sellerId === id) throw new GameError("own_lot");
  if (n > Number(lot.left_qty)) throw new GameError("bad_qty");
  const price = Number(lot.price), total = price * n;
  const currency = lot.currency as MarketCurrency;
  // Столбец валюты берём из белого списка, а не из запроса
  const col = currency === "pearls" ? "pearls" : "coins";
  if (Number(buyer[col]) < total) throw new GameError(currency === "pearls" ? "not_enough_pearls" : "not_enough_coins");
  await db.query(`UPDATE players SET ${col} = ${col} - $2 WHERE id = $1`, [id, total]);
  await db.query(`UPDATE players SET ${col} = ${col} + $2 WHERE id = $1`, [sellerId, sellerGets(price, n, currency)]);
  await give(db, id, lot.item_id as string, n);
  await db.query(
    "UPDATE market_lots SET left_qty = left_qty - $2, closed_at = CASE WHEN left_qty - $2 = 0 THEN now() END WHERE id = $1", [lotId, n]
  );
  await db.query(
    "INSERT INTO market_sales (lot_id, buyer_id, seller_id, item_id, qty, price, currency) VALUES ($1, $2, $3, $4, $5, $6, $7)",
    [lotId, id, sellerId, lot.item_id, n, price, currency]
  );
  return { itemId: lot.item_id as string, qty: n, paid: total, currency };
}
