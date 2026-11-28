import { randomInt } from "node:crypto";
import {
  FISH_BY_ID, GEAR_BY_ID, LOCATION_BY_ID, LOCATIONS, SLOTS, STARTER_INVENTORY, STARTER_LOADOUT, START_COINS,
  HOOK_WINDOW_MS, MIN_REACTION_MS,
  fightParams, levelFromXp, pickLang, resolveLoadout, rollCast, sellPrice, simulateFight, validToggles, xpForCatch, xpForLevel,
  type Lang, type Loadout, type Slot
} from "@bite/shared";
import type { Db } from "./db";
import type { TgUser } from "./auth";

export class GameError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

/** Допуск на сетевую задержку при подсечке, мс */
const NET_GRACE_MS = 600;
/** Бой нельзя завершить быстрее, чем он шёл в симуляции (с допуском), и намного позже */
const FIGHT_EARLY_GRACE_MS = 1500;
const FIGHT_LATE_GRACE_MS = 20_000;

interface PlayerRow {
  id: number; username: string | null; first_name: string; lang: Lang;
  coins: number; pearls: number; xp: number; loadout: Loadout; location_id: string;
}

export async function upsertPlayer(db: Db, u: TgUser): Promise<void> {
  const res = await db.query(
    `INSERT INTO players (id, username, first_name, lang, coins, loadout, location_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, first_name = EXCLUDED.first_name
     RETURNING (xmax = 0) AS created`,
    [u.id, u.username ?? null, u.first_name ?? "", pickLang(u.language_code), START_COINS, JSON.stringify(STARTER_LOADOUT), LOCATIONS[0]!.id]
  );
  if (res.rows[0].created) {
    for (const [gearId, qty] of Object.entries(STARTER_INVENTORY)) {
      await db.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)", [u.id, gearId, qty]);
    }
  }
}

async function lockPlayer(db: Db, id: number): Promise<PlayerRow> {
  const res = await db.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [id]);
  if (!res.rows[0]) throw new GameError("no_player", 401);
  return res.rows[0] as PlayerRow;
}

async function inventoryOf(db: Db, id: number): Promise<Record<string, number>> {
  const res = await db.query("SELECT gear_id, qty FROM inventory WHERE player_id = $1 AND qty > 0", [id]);
  return Object.fromEntries(res.rows.map((r) => [r.gear_id as string, r.qty as number]));
}

export async function getState(db: Db, id: number) {
  const p = (await db.query("SELECT * FROM players WHERE id = $1", [id])).rows[0] as PlayerRow | undefined;
  if (!p) throw new GameError("no_player", 401);
  const inventory = await inventoryOf(db, id);
  const keepnet = (await db.query(
    "SELECT id, fish_id, weight_kg, location_id, caught_at FROM catches WHERE player_id = $1 AND sold_at IS NULL ORDER BY caught_at DESC",
    [id]
  )).rows.map((r) => ({ id: r.id as number, fishId: r.fish_id as string, weightKg: r.weight_kg as number, locationId: r.location_id as string }));
  const permits = (await db.query("SELECT location_id FROM permits WHERE player_id = $1 AND day = CURRENT_DATE", [id])).rows.map((r) => r.location_id as string);
  const soldToday = await soldTodayBySpecies(db, id);
  const level = levelFromXp(p.xp);
  return {
    player: {
      id: p.id, firstName: p.first_name, lang: p.lang, coins: p.coins, pearls: p.pearls,
      xp: p.xp, level, xpLevelStart: xpForLevel(level), xpNextLevel: xpForLevel(level + 1),
      loadout: p.loadout, locationId: p.location_id
    },
    inventory, keepnet, permits, soldToday
  };
}

async function soldTodayBySpecies(db: Db, id: number): Promise<Record<string, number>> {
  const res = await db.query(
    "SELECT fish_id, count(*)::int AS n FROM catches WHERE player_id = $1 AND sold_at >= CURRENT_DATE GROUP BY fish_id",
    [id]
  );
  return Object.fromEntries(res.rows.map((r) => [r.fish_id as string, r.n as number]));
}

export async function setLang(db: Db, id: number, lang: unknown): Promise<void> {
  if (lang !== "ru" && lang !== "en") throw new GameError("bad_lang");
  await db.query("UPDATE players SET lang = $2 WHERE id = $1", [id, lang]);
}

export async function setLocation(db: Db, id: number, locationId: unknown): Promise<void> {
  const loc = typeof locationId === "string" ? LOCATION_BY_ID[locationId] : undefined;
  if (!loc) throw new GameError("bad_location");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < loc.minLevel) throw new GameError("level_too_low");
  if (loc.dailyFee > 0) {
    const has = await db.query("SELECT 1 FROM permits WHERE player_id = $1 AND location_id = $2 AND day = CURRENT_DATE", [id, loc.id]);
    if (!has.rowCount) {
      if (p.coins < loc.dailyFee) throw new GameError("not_enough_coins");
      await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, loc.dailyFee]);
      await db.query("INSERT INTO permits (player_id, location_id, day) VALUES ($1, $2, CURRENT_DATE)", [id, loc.id]);
    }
  }
  await db.query("UPDATE players SET location_id = $2 WHERE id = $1", [id, loc.id]);
}

export async function equip(db: Db, id: number, gearId: unknown): Promise<void> {
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  if (!g) throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  const inv = await inventoryOf(db, id);
  if (!inv[g.id]) throw new GameError("not_owned");
  const loadout = { ...p.loadout, [g.slot]: g.id };
  await db.query("UPDATE players SET loadout = $2 WHERE id = $1", [id, JSON.stringify(loadout)]);
}

export async function buy(db: Db, id: number, gearId: unknown): Promise<void> {
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  if (!g) throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < g.minLevel) throw new GameError("level_too_low");
  const inv = await inventoryOf(db, id);
  const isBait = g.slot === "bait";
  if (!isBait && inv[g.id]) throw new GameError("already_owned");
  if (g.premium) {
    if (p.pearls < g.price) throw new GameError("not_enough_pearls");
    await db.query("UPDATE players SET pearls = pearls - $2 WHERE id = $1", [id, g.price]);
  } else {
    if (p.coins < g.price) throw new GameError("not_enough_coins");
    await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, g.price]);
  }
  const qty = g.slot === "bait" ? g.pack : 1;
  await db.query(
    `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty`,
    [id, g.id, qty]
  );
}

export async function cast(db: Db, id: number) {
  const p = await lockPlayer(db, id);
  const loc = LOCATION_BY_ID[p.location_id];
  if (!loc) throw new GameError("bad_location");
  if (levelFromXp(p.xp) < loc.minLevel) throw new GameError("level_too_low");
  const gear = resolveLoadout(p.loadout);
  const inv = await inventoryOf(db, id);
  for (const slot of SLOTS) if (!inv[p.loadout[slot as Slot]]) throw new GameError(slot === "bait" ? "no_bait" : "not_owned");
  if (loc.reserve && SLOTS.some((s) => GEAR_BY_ID[p.loadout[s]]!.premium)) throw new GameError("premium_not_allowed");

  // Одновременно только один заброс; наживка тратится на каждый
  await db.query("UPDATE casts SET status = 'lost' WHERE player_id = $1 AND status IN ('waiting', 'fighting')", [id]);
  await db.query("UPDATE inventory SET qty = qty - 1 WHERE player_id = $1 AND gear_id = $2", [id, p.loadout.bait]);
  const seed = randomInt(1, 2 ** 31 - 1);
  const row = (await db.query(
    "INSERT INTO casts (player_id, location_id, loadout, seed) VALUES ($1, $2, $3, $4) RETURNING id",
    [id, loc.id, JSON.stringify(p.loadout), seed]
  )).rows[0];
  const roll = rollCast(seed, loc, gear);
  // Клиенту отдаём только время поклёвки; вид и вес остаются на сервере до подсечки
  return { castId: row.id as string, biteDelayMs: roll.biteDelayMs, hookWindowMs: HOOK_WINDOW_MS, baitLeft: inv[p.loadout.bait]! - 1 };
}

async function loadCast(db: Db, id: number, castId: unknown, status: string) {
  if (typeof castId !== "string" || !/^[0-9a-f-]{36}$/i.test(castId)) throw new GameError("bad_cast");
  const row = (await db.query(
    `SELECT id, location_id, loadout, seed, status,
            EXTRACT(EPOCH FROM (now() - created_at)) * 1000 AS since_cast_ms,
            EXTRACT(EPOCH FROM (now() - hooked_at)) * 1000 AS since_hook_ms
     FROM casts WHERE id = $1 AND player_id = $2 FOR UPDATE`,
    [castId, id]
  )).rows[0];
  if (!row || row.status !== status) throw new GameError("bad_cast");
  const loc = LOCATION_BY_ID[row.location_id as string]!;
  const gear = resolveLoadout(row.loadout as Loadout);
  const roll = rollCast(row.seed as number, loc, gear);
  return { row, loc, gear, roll };
}

export async function hook(db: Db, id: number, castId: unknown) {
  const { row, loc, gear, roll } = await loadCast(db, id, castId, "waiting");
  const reaction = Number(row.since_cast_ms) - roll.biteDelayMs;
  if (reaction < MIN_REACTION_MS) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    return { ok: false as const, reason: "too_early" as const };
  }
  if (reaction > HOOK_WINDOW_MS + NET_GRACE_MS) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    return { ok: false as const, reason: "missed" as const };
  }
  await db.query("UPDATE casts SET status = 'fighting', hooked_at = now() WHERE id = $1", [row.id]);
  return { ok: true as const, fight: fightParams(roll, loc, gear) };
}

export async function finishFight(db: Db, id: number, castId: unknown, toggles: unknown) {
  if (!validToggles(toggles)) throw new GameError("bad_toggles");
  const p = await lockPlayer(db, id);
  const { row, loc, gear, roll } = await loadCast(db, id, castId, "fighting");
  const result = simulateFight(fightParams(roll, loc, gear), toggles);
  const real = Number(row.since_hook_ms);
  const timingOk = real >= result.t - FIGHT_EARLY_GRACE_MS && real <= result.t + FIGHT_LATE_GRACE_MS;
  if (result.done !== "landed" || !timingOk) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    return { outcome: result.done === "landed" ? ("rejected" as const) : result.done! };
  }
  const fish = FISH_BY_ID[roll.fishId]!;
  const xp = xpForCatch(fish, roll.weightKg);
  await db.query("UPDATE casts SET status = 'landed' WHERE id = $1", [row.id]);
  await db.query(
    "INSERT INTO catches (player_id, cast_id, fish_id, weight_kg, location_id) VALUES ($1, $2, $3, $4, $5)",
    [id, row.id, fish.id, roll.weightKg, loc.id]
  );
  await db.query("UPDATE players SET xp = xp + $2 WHERE id = $1", [id, xp]);
  return {
    outcome: "landed" as const, fishId: fish.id, weightKg: roll.weightKg, xp,
    levelUp: levelFromXp(p.xp + xp) > levelFromXp(p.xp)
  };
}

export async function sell(db: Db, id: number, catchIds: unknown) {
  await lockPlayer(db, id);
  const all = catchIds === "all";
  if (!all && !(Array.isArray(catchIds) && catchIds.length <= 500 && catchIds.every((x) => Number.isSafeInteger(x)))) throw new GameError("bad_ids");
  const rows = (await db.query(
    `SELECT id, fish_id, weight_kg FROM catches
     WHERE player_id = $1 AND sold_at IS NULL AND ($2::bool OR id = ANY($3::bigint[]))
     ORDER BY weight_kg DESC FOR UPDATE`,
    [id, all, all ? [] : catchIds]
  )).rows;
  const sold = await soldTodayBySpecies(db, id);
  let total = 0;
  for (const r of rows) {
    const fish = FISH_BY_ID[r.fish_id as string]!;
    const n = sold[fish.id] ?? 0;
    const price = sellPrice(fish, r.weight_kg as number, n);
    sold[fish.id] = n + 1;
    total += price;
    await db.query("UPDATE catches SET sold_at = now(), sold_price = $2 WHERE id = $1", [r.id, price]);
  }
  await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [id, total]);
  return { sold: rows.length, coins: total };
}
