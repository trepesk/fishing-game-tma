import { MARKET, isTradeable, levelFromXp, priceAllowed, refPrice, sellerGets } from "@bite/shared";
import type { Db } from "./db";
import { GameError, lockPlayer } from "./game";

/** Средняя цена по последним сделкам товара */
async function refOf(db: Db, itemId: string): Promise<number | null> {
  const rows = (await db.query("SELECT price FROM market_sales WHERE item_id = $1 ORDER BY at DESC LIMIT $2", [itemId, MARKET.refSales])).rows;
  return refPrice(rows.map((r) => Number(r.price)));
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
    "SELECT id, item_id, qty, left_qty, price, expires_at FROM market_lots WHERE seller_id = $1 AND closed_at IS NULL ORDER BY id", [id]
  )).rows.map((r) => ({ id: Number(r.id), itemId: r.item_id as string, qty: Number(r.qty), left: Number(r.left_qty), price: Number(r.price), expiresAt: (r.expires_at as Date).toISOString() }));
}

/** Витрина: по каждому товару самая низкая цена, сколько штук и средняя цена сделок */
export async function overview(db: Db) {
  const rows = (await db.query(
    `SELECT item_id, min(price) AS min_price, sum(left_qty)::int AS qty, count(*)::int AS lots
     FROM market_lots WHERE closed_at IS NULL AND expires_at > now() GROUP BY item_id ORDER BY item_id`
  )).rows;
  const out = [];
  for (const r of rows) {
    out.push({ itemId: r.item_id as string, minPrice: Number(r.min_price), qty: Number(r.qty), lots: Number(r.lots), ref: await refOf(db, r.item_id as string) });
  }
  return out;
}

/** Лоты одного товара, дешёвые первыми, и средняя цена (для подсказки при продаже) */
export async function lotsOf(db: Db, id: number, itemId: unknown) {
  if (typeof itemId !== "string" || !isTradeable(itemId)) throw new GameError("bad_item");
  const lots = (await db.query(
    `SELECT id, seller_id, left_qty, price FROM market_lots
     WHERE item_id = $1 AND closed_at IS NULL AND expires_at > now() ORDER BY price, id LIMIT 50`, [itemId]
  )).rows.map((r) => ({ id: Number(r.id), left: Number(r.left_qty), price: Number(r.price), mine: Number(r.seller_id) === id }));
  return { itemId, lots, ref: await refOf(db, itemId) };
}

export async function list(db: Db, id: number, itemId: unknown, qty: unknown, price: unknown) {
  if (typeof itemId !== "string" || !isTradeable(itemId)) throw new GameError("bad_item");
  if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > MARKET.maxQty) throw new GameError("bad_qty");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < MARKET.minLevel) throw new GameError("level_too_low");
  if (!priceAllowed(price as number, await refOf(db, itemId))) throw new GameError("bad_price");
  await returnExpired(db, id);
  const open = (await db.query("SELECT count(*)::int AS n FROM market_lots WHERE seller_id = $1 AND closed_at IS NULL", [id])).rows[0].n as number;
  if (open >= MARKET.maxLots) throw new GameError("too_many_lots");
  const took = await db.query("UPDATE inventory SET qty = qty - $3 WHERE player_id = $1 AND gear_id = $2 AND qty >= $3", [id, itemId, qty]);
  if (!took.rowCount) throw new GameError("no_item");
  const row = (await db.query(
    `INSERT INTO market_lots (seller_id, item_id, qty, left_qty, price, expires_at)
     VALUES ($1, $2, $3, $3, $4, now() + make_interval(days => $5)) RETURNING id`, [id, itemId, qty, price, MARKET.lotDays]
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
    "SELECT seller_id, item_id, left_qty, price FROM market_lots WHERE id = $1 AND closed_at IS NULL AND expires_at > now() FOR UPDATE", [lotId]
  )).rows[0];
  if (!lot) throw new GameError("lot_gone");
  const sellerId = Number(lot.seller_id);
  if (sellerId === id) throw new GameError("own_lot");
  if (n > Number(lot.left_qty)) throw new GameError("bad_qty");
  const price = Number(lot.price), total = price * n;
  if (buyer.coins < total) throw new GameError("not_enough_coins");
  await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, total]);
  await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [sellerId, sellerGets(price, n)]);
  await give(db, id, lot.item_id as string, n);
  await db.query(
    "UPDATE market_lots SET left_qty = left_qty - $2, closed_at = CASE WHEN left_qty - $2 = 0 THEN now() END WHERE id = $1", [lotId, n]
  );
  await db.query(
    "INSERT INTO market_sales (lot_id, buyer_id, seller_id, item_id, qty, price) VALUES ($1, $2, $3, $4, $5, $6)",
    [lotId, id, sellerId, lot.item_id, n, price]
  );
  return { itemId: lot.item_id as string, qty: n, paid: total };
}
