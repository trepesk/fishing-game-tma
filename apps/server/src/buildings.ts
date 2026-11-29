import { bumpQuests } from "./quests";
import {
  BUILD, BUILDINGS, BUILDING_BY_ID, LOCATION_BY_ID, biteRate, buildingIncome, buildingLevelReq, canIssue, levelFromXp, shiftDone, upgradeCost,
  type Building, type DayActivity
} from "@bite/shared";
import type { Db } from "./db";
import { GameError, inventoryOf, lockPlayer } from "./game";

/** Расчёт идёт за прошедшие дни, но не дальше стольких назад (если сервер долго стоял) */
const MAX_BACKFILL_DAYS = 7;

interface Row { id: number; player_id: number; building_id: string; level: number; pending: number; built_day: string }

/** Активность игроков за день: забросы, вытащенные рыбы, их вес и сколько из них морских */
async function activityOn(db: Db, day: string, playerId?: number): Promise<Map<number, DayActivity>> {
  const out = new Map<number, DayActivity>();
  const get = (id: number) => {
    let a = out.get(id);
    if (!a) out.set(id, (a = { casts: 0, fish: 0, kg: 0, sea: 0 }));
    return a;
  };
  const who = playerId === undefined ? "" : " AND player_id = $2";
  const args = playerId === undefined ? [day] : [day, playerId];
  for (const r of (await db.query(
    `SELECT player_id, count(*)::int AS n FROM casts WHERE created_at >= $1::date AND created_at < $1::date + 1${who} GROUP BY player_id`, args
  )).rows) get(r.player_id as number).casts = r.n as number;
  for (const r of (await db.query(
    `SELECT player_id, location_id, count(*)::int AS n, sum(weight_kg)::float AS kg FROM catches
     WHERE caught_at >= $1::date AND caught_at < $1::date + 1${who} GROUP BY player_id, location_id`, args
  )).rows) {
    const a = get(r.player_id as number);
    a.fish += r.n as number;
    a.kg += Number(r.kg);
    if (LOCATION_BY_ID[r.location_id as string]?.water === "sea") a.sea += r.n as number;
  }
  return out;
}

/**
 * Дневной расчёт фонда: за каждый прошедший день фонд получает поступление и платит постройкам,
 * чьи владельцы отработали смену. Не хватает денег: все получают одинаковую долю (K).
 * Запускается из любого запроса; дешёвая проверка без блокировки, расчёт один раз под advisory-блокировкой.
 */
export async function settle(db: Db): Promise<void> {
  const due = (await db.query("SELECT last_day < CURRENT_DATE - 1 AS due FROM econ_fund WHERE id = 1")).rows[0];
  if (!due?.due) return;
  if (!(await db.query("SELECT pg_try_advisory_xact_lock(4242) AS ok")).rows[0].ok) return;
  const f = (await db.query(
    `SELECT balance, inflow, GREATEST(last_day, CURRENT_DATE - 1 - $1::int) AS from_day, (CURRENT_DATE - 1)::text AS to_day
     FROM econ_fund WHERE id = 1 FOR UPDATE`, [MAX_BACKFILL_DAYS]
  )).rows[0];
  let balance = Number(f.balance);
  const inflow = Number(f.inflow);
  const days = (await db.query("SELECT d::date::text AS d FROM generate_series($1::date + 1, $2::date, '1 day') AS d", [f.from_day, f.to_day])).rows.map((r) => r.d as string);
  let lastK = 1;
  for (const day of days) {
    balance += inflow;
    const rows = (await db.query(
      "SELECT id, player_id, building_id, level, pending FROM buildings WHERE built_at < $1::date + 1", [day]
    )).rows as Row[];
    const act = await activityOn(db, day);
    const owed = { pearls: 0, coins: 0 };
    const earning: { row: Row; b: Building; amount: number }[] = [];
    for (const row of rows) {
      const b = BUILDING_BY_ID[row.building_id];
      if (!b || !shiftDone(b, act.get(row.player_id) ?? { casts: 0, fish: 0, kg: 0, sea: 0 })) continue;
      const amount = buildingIncome(b, row.level);
      owed[b.currency] += amount;
      earning.push({ row, b, amount });
    }
    const k = biteRate(balance, owed.pearls);
    const kCoins = biteRate(Math.min(balance - owed.pearls * k, inflow * BUILD.coinShare), owed.coins);
    const paid = owed.pearls * k + owed.coins * kCoins;
    balance -= paid;
    for (const e of earning) {
      await db.query("UPDATE buildings SET pending = pending + $2 WHERE id = $1", [e.row.id, e.amount * (e.b.currency === "coins" ? kCoins : k)]);
    }
    await db.query(
      `INSERT INTO fund_days (day, inflow, owed, paid, k, k_coins, balance) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (day) DO NOTHING`, [day, inflow, owed.pearls + owed.coins, paid, k, kCoins, balance]
    );
    lastK = Math.min(k, kCoins);
  }
  await db.query("UPDATE econ_fund SET balance = $1, last_day = CURRENT_DATE - 1, last_k = $2 WHERE id = 1", [balance, lastK]);
}

async function fundOf(db: Db) {
  const f = (await db.query("SELECT balance, inflow, last_k FROM econ_fund WHERE id = 1")).rows[0];
  return { balance: Number(f?.balance ?? 0), inflow: Number(f?.inflow ?? 0), lastK: Number(f?.last_k ?? 1) };
}

/** Сколько жемчуга в день обещают все постройки этой валюты */
async function capacityOf(db: Db, currency: Building["currency"]): Promise<number> {
  let sum = 0;
  for (const r of (await db.query("SELECT building_id, level, count(*)::int AS n FROM buildings GROUP BY building_id, level")).rows) {
    const b = BUILDING_BY_ID[r.building_id as string];
    if (b?.currency === currency) sum += buildingIncome(b, r.level as number) * (r.n as number);
  }
  return sum;
}

async function mayIssue(db: Db, b: Building, income: number): Promise<boolean> {
  const f = await fundOf(db);
  return canIssue({ currency: b.currency, income, capacity: await capacityOf(db, b.currency), inflow: f.inflow, fund: f.balance, lastK: f.lastK });
}

/** Постройки игрока, его смена сегодня и состояние фонда: для экрана */
export async function buildingsState(db: Db, id: number) {
  await settle(db);
  const rows = (await db.query("SELECT id, building_id, level, pending FROM buildings WHERE player_id = $1 ORDER BY id", [id])).rows;
  const today = (await db.query("SELECT CURRENT_DATE::text AS d")).rows[0].d as string;
  const act = (await activityOn(db, today, id)).get(id) ?? { casts: 0, fish: 0, kg: 0, sea: 0 };
  act.kg = Math.round(act.kg * 100) / 100;
  const f = await fundOf(db);
  // Открыт ли выпуск: проверяем по самой дешёвой постройке каждой валюты
  const open: Record<Building["currency"], boolean> = { pearls: false, coins: false };
  for (const cur of ["pearls", "coins"] as const) {
    const cheapest = Math.min(...BUILDINGS.filter((b) => b.currency === cur).map((b) => b.income));
    open[cur] = canIssue({ currency: cur, income: cheapest, capacity: await capacityOf(db, cur), inflow: f.inflow, fund: f.balance, lastK: f.lastK });
  }
  return {
    list: rows.map((r) => ({ id: r.id as number, buildingId: r.building_id as string, level: r.level as number, pending: Math.floor(Number(r.pending) * 10) / 10 })),
    today: act,
    k: Math.round(f.lastK * 100) / 100,
    open
  };
}

async function pay(db: Db, id: number, currency: Building["currency"], amount: number, have: number): Promise<void> {
  if (have < amount) throw new GameError(currency === "pearls" ? "not_enough_pearls" : "not_enough_coins");
  await db.query(`UPDATE players SET ${currency === "pearls" ? "pearls = pearls" : "coins = coins"} - $2 WHERE id = $1`, [id, amount]);
}

export async function build(db: Db, id: number, buildingId: unknown) {
  const b = typeof buildingId === "string" ? BUILDING_BY_ID[buildingId] : undefined;
  if (!b) throw new GameError("bad_building");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < b.minLevel) throw new GameError("level_too_low");
  const have = (await db.query("SELECT count(*)::int AS n FROM buildings WHERE player_id = $1 AND building_id = $2", [id, b.id])).rows[0].n as number;
  if (have >= b.limit) throw new GameError("building_limit");
  if (!(await mayIssue(db, b, b.income))) throw new GameError("issue_closed");
  await pay(db, id, b.currency, b.price, b.currency === "pearls" ? p.pearls : p.coins);
  const row = (await db.query("INSERT INTO buildings (player_id, building_id) VALUES ($1, $2) RETURNING id", [id, b.id])).rows[0];
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "build", building: b.id }]);
  return { id: row.id as number };
}

export async function upgrade(db: Db, id: number, rowId: unknown) {
  if (!Number.isSafeInteger(rowId)) throw new GameError("bad_building");
  const p = await lockPlayer(db, id);
  const r = (await db.query("SELECT building_id, level FROM buildings WHERE id = $1 AND player_id = $2 FOR UPDATE", [rowId, id])).rows[0];
  const b = r && BUILDING_BY_ID[r.building_id as string];
  if (!b) throw new GameError("bad_building");
  const next = (r.level as number) + 1;
  if (next > BUILD.maxLevel) throw new GameError("max_level");
  if (levelFromXp(p.xp) < buildingLevelReq(b, next)) throw new GameError("level_too_low");
  const cost = upgradeCost(b, next);
  const inv = await inventoryOf(db, id);
  if (Object.entries(cost.needs).some(([m, n]) => (inv[m] ?? 0) < n)) throw new GameError("not_enough_materials");
  if (!(await mayIssue(db, b, buildingIncome(b, next) - buildingIncome(b, next - 1)))) throw new GameError("issue_closed");
  await pay(db, id, b.currency, cost.price, b.currency === "pearls" ? p.pearls : p.coins);
  for (const [m, n] of Object.entries(cost.needs)) {
    await db.query("UPDATE inventory SET qty = qty - $3 WHERE player_id = $1 AND gear_id = $2", [id, m, n]);
  }
  await db.query("UPDATE buildings SET level = $2 WHERE id = $1", [rowId, next]);
  return { level: next };
}

/** Забрать начисленный жемчуг со всех построек (целыми жемчужинами, дробный остаток копится дальше) */
export async function collect(db: Db, id: number) {
  await lockPlayer(db, id);
  const got = Number((await db.query(
    "SELECT COALESCE(sum(floor(pending)), 0) AS n FROM (SELECT pending FROM buildings WHERE player_id = $1 FOR UPDATE) b", [id]
  )).rows[0].n);
  await db.query("UPDATE buildings SET pending = pending - floor(pending) WHERE player_id = $1 AND pending >= 1", [id]);
  if (got > 0) await db.query("UPDATE players SET pearls = pearls + $2, pearls_earned = pearls_earned + $2 WHERE id = $1", [id, got]);
  return { pearls: got };
}

/**
 * Админ: поменять дневное поступление в фонд и/или пополнить фонд. Пока нет платежей,
 * этими числами задаётся, сколько жемчуга игра готова платить постройкам.
 */
export async function adminFund(db: Db, adminId: number, body: Record<string, unknown>) {
  const { isAdmin } = await import("./tournaments");
  if (!isAdmin(adminId)) throw new GameError("forbidden", 403);
  const inflow = body.inflow, add = body.add;
  if (inflow !== undefined && !(typeof inflow === "number" && inflow >= 0 && Number.isFinite(inflow))) throw new GameError("bad_amount");
  if (add !== undefined && !(typeof add === "number" && Number.isFinite(add))) throw new GameError("bad_amount");
  await db.query(
    "UPDATE econ_fund SET inflow = COALESCE($1, inflow), balance = GREATEST(0, balance + COALESCE($2, 0)) WHERE id = 1",
    [inflow ?? null, add ?? null]
  );
  const f = await fundOf(db);
  return { ...f, pearlsCapacity: await capacityOf(db, "pearls"), coinsCapacity: await capacityOf(db, "coins") };
}
