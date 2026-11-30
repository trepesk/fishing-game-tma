import { randomInt } from "node:crypto";
import {
  PEARL_PASSES, groupPassPrice, passGroup,
  BOAT_BY_ID, FISH_BY_ID, GEAR, GEAR_BY_ID, LOCATION_BY_ID, LOCATIONS, SLOTS, STARTER_INVENTORY, STARTER_LOADOUT, START_COINS,
  HOOK_WINDOW_MS, MIN_REACTION_MS,
  activeSlots, castPowerClamp, isRetrieve, retrieveParams, simulateRetrieve, boatClass, countsForScore, fightParams, gearAllowed, isBreakable, isConsumable, isStackable, isRepairable, packSize, rentPrice, repairPrice, levelFromXp, nextScore, pickLang, resolveLoadout, rollCast, sellPrice, simulateFight, tackleProblem, validToggles, xpForCatch, xpForLevel,
  KARMA, clampKarma, karmaForRelease, karmaNow, luckPct,
  SNACK_BY_ID, TONUS, clampTonus, snackPrice, snackRestore, tonusDrain, tonusMax, tonusNow,
  RECIPE_BY_ID, butcherYield, canCraft, ordersFor, rollFind,
  VALUABLE_BY_ID, TREASURE, artifactPrice, rollTreasure, ticketTarget,
  type Gear, type Lang, type Loadout, type Slot, type TournamentRules,
  gearPriceFor
} from "@bite/shared";
import type { Db } from "./db";
import type { TgUser } from "./auth";
import { buildingsState } from "./buildings";
import { myLots } from "./market";
import { bumpQuests, questsState } from "./quests";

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
  tonus: number; tonus_at: Date;
  karma: number; karma_at: Date;
}

/** Тонус игрока прямо сейчас, с учётом отдыха */
function currentTonus(p: Pick<PlayerRow, "tonus" | "tonus_at" | "xp">): number {
  return tonusNow(Number(p.tonus), Date.now() - new Date(p.tonus_at).getTime(), levelFromXp(p.xp));
}

async function saveTonus(db: Db, id: number, tonus: number, level: number): Promise<void> {
  await db.query("UPDATE players SET tonus = $2, tonus_at = now() WHERE id = $1", [id, clampTonus(tonus, level)]);
}

/** Карма игрока прямо сейчас, с учётом таяния */
function currentKarma(p: Pick<PlayerRow, "karma" | "karma_at">): number {
  return karmaNow(Number(p.karma), Date.now() - new Date(p.karma_at).getTime());
}

async function saveKarma(db: Db, id: number, karma: number): Promise<void> {
  await db.query("UPDATE players SET karma = $2, karma_at = now() WHERE id = $1", [id, clampKarma(karma)]);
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

export async function lockPlayer(db: Db, id: number): Promise<PlayerRow> {
  const res = await db.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [id]);
  if (!res.rows[0]) throw new GameError("no_player", 401);
  return res.rows[0] as PlayerRow;
}

export async function inventoryOf(db: Db, id: number): Promise<Record<string, number>> {
  const res = await db.query("SELECT gear_id, qty FROM inventory WHERE player_id = $1 AND qty > 0", [id]);
  return Object.fromEntries(res.rows.map((r) => [r.gear_id as string, r.qty as number]));
}

export async function getState(db: Db, id: number) {
  const p = (await db.query("SELECT * FROM players WHERE id = $1", [id])).rows[0] as PlayerRow | undefined;
  if (!p) throw new GameError("no_player", 401);
  // Сначала вернуть товар с истёкших лотов, чтобы рюкзак ниже был уже с ним
  const lots = await myLots(db, id);
  const inventory = await inventoryOf(db, id);
  const keepnet = (await db.query(
    "SELECT id, fish_id, weight_kg, location_id, caught_at FROM catches WHERE player_id = $1 AND sold_at IS NULL ORDER BY caught_at DESC",
    [id]
  )).rows.map((r) => ({ id: r.id as number, fishId: r.fish_id as string, weightKg: r.weight_kg as number, locationId: r.location_id as string }));
  const permits = (await db.query("SELECT location_id FROM permits WHERE player_id = $1 AND day = CURRENT_DATE", [id])).rows.map((r) => r.location_id as string);
  const passes: Record<string, string> = {};
  for (const r of (await db.query("SELECT location_id, expires_at FROM pearl_passes WHERE player_id = $1 AND expires_at > now()", [id])).rows) {
    passes[r.location_id as string] = (r.expires_at as Date).toISOString();
    permits.push(r.location_id as string);
  }
  const soldToday = await soldTodayBySpecies(db, id);
  const trophies = await trophiesOf(db, id);
  const broken = await brokenOf(db, id);
  const rented = await rentedBoats(db, id);
  const chum = await activeChum(db, id);
  const level = levelFromXp(p.xp);
  const quests = await questsState(db, id, level, p.location_id, trophies);
  const orders = await ordersOf(db, id, level);
  const buildings = await buildingsState(db, id);
  return {
    player: {
      id: p.id, firstName: p.first_name, lang: p.lang, coins: p.coins, pearls: p.pearls,
      xp: p.xp, level, xpLevelStart: xpForLevel(level), xpNextLevel: xpForLevel(level + 1),
      loadout: p.loadout, locationId: p.location_id,
      tonus: Math.round(currentTonus(p) * 10) / 10, tonusMax: tonusMax(level),
      karma: Math.round(currentKarma(p) * 10) / 10, karmaMax: KARMA.max
    },
    inventory, keepnet, permits, passes, soldToday, trophies, broken, rentedBoats: rented, chum, orders, quests, buildings, lots
  };
}

/** Положить в рюкзак: снасть, еду или материал */
async function addItem(db: Db, id: number, itemId: string, qty: number): Promise<void> {
  await db.query(
    `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty`,
    [id, itemId, qty]
  );
}

/** Доска заказов на сегодня. Уровень доски фиксируется при первом просмотре за день. */
async function boardOf(db: Db, id: number, level: number) {
  const row = (await db.query(
    `WITH ins AS (
       INSERT INTO order_boards (player_id, day, level) VALUES ($1, CURRENT_DATE, $2) ON CONFLICT DO NOTHING RETURNING level
     )
     SELECT COALESCE((SELECT level FROM ins), (SELECT level FROM order_boards WHERE player_id = $1 AND day = CURRENT_DATE)) AS level,
            (CURRENT_DATE - DATE '2026-01-01')::int AS day`,
    [id, level]
  )).rows[0];
  return ordersFor(id, Number(row.day), Number(row.level));
}

async function ordersOf(db: Db, id: number, level: number) {
  const board = await boardOf(db, id, level);
  const done = new Set((await db.query("SELECT idx FROM order_claims WHERE player_id = $1 AND day = CURRENT_DATE", [id])).rows.map((r) => Number(r.idx)));
  return board.map((o) => ({ ...o, done: done.has(o.idx) }));
}

/** Сдать рыбу из садка в заказ: нужное число рыб нужного вида не легче заказанного веса */
export async function deliverOrder(db: Db, id: number, idx: unknown, catchIds: unknown) {
  if (!Number.isSafeInteger(idx)) throw new GameError("bad_order");
  if (!(Array.isArray(catchIds) && catchIds.length > 0 && catchIds.length <= 10 && catchIds.every((x) => Number.isSafeInteger(x)))) throw new GameError("bad_ids");
  const p = await lockPlayer(db, id);
  const order = (await ordersOf(db, id, levelFromXp(p.xp))).find((o) => o.idx === idx);
  if (!order) throw new GameError("bad_order");
  if (order.done) throw new GameError("order_done");
  const ids = [...new Set(catchIds as number[])];
  if (ids.length !== order.qty) throw new GameError("order_fish");
  const rows = (await db.query(
    "SELECT id, fish_id, weight_kg FROM catches WHERE player_id = $1 AND sold_at IS NULL AND id = ANY($2::bigint[]) FOR UPDATE",
    [id, ids]
  )).rows;
  if (rows.length !== ids.length || rows.some((r) => r.fish_id !== order.fishId || Number(r.weight_kg) < order.minKg)) throw new GameError("order_fish");
  await db.query("UPDATE catches SET sold_at = now(), sold_price = 0, fate = 'order' WHERE id = ANY($1::bigint[])", [ids]);
  await db.query("INSERT INTO order_claims (player_id, day, idx, coins) VALUES ($1, CURRENT_DATE, $2, $3)", [id, idx, order.coins]);
  await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [id, order.coins]);
  await addItem(db, id, order.material, 1);
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "order" }]);
  return { coins: order.coins, material: order.material };
}

/** Разделать рыбу из садка на материалы вместо продажи */
export async function butcher(db: Db, id: number, catchId: unknown) {
  if (!Number.isSafeInteger(catchId)) throw new GameError("bad_ids");
  const p = await lockPlayer(db, id);
  const r = (await db.query(
    "UPDATE catches SET sold_at = now(), sold_price = 0, fate = 'butchered' WHERE id = $1 AND player_id = $2 AND sold_at IS NULL RETURNING fish_id, weight_kg",
    [catchId, id]
  )).rows[0];
  if (!r) throw new GameError("bad_ids");
  const got = butcherYield(FISH_BY_ID[r.fish_id as string]!, Number(r.weight_kg));
  for (const [mat, n] of Object.entries(got)) await addItem(db, id, mat, n);
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "butcher" }]);
  return { materials: got };
}

/** Мастерская: материалы и немного монет за работу превращаются в прикормку или еду */
export async function craft(db: Db, id: number, recipeId: unknown) {
  const r = typeof recipeId === "string" ? RECIPE_BY_ID[recipeId] : undefined;
  if (!r) throw new GameError("bad_recipe");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < r.minLevel) throw new GameError("level_too_low");
  if (!canCraft(r, await inventoryOf(db, id))) throw new GameError("not_enough_materials");
  if (p.coins < r.coins) throw new GameError("not_enough_coins");
  for (const [mat, n] of Object.entries(r.needs)) {
    await db.query("UPDATE inventory SET qty = qty - $3 WHERE player_id = $1 AND gear_id = $2", [id, mat, n]);
  }
  if (r.coins) await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, r.coins]);
  await addItem(db, id, r.out, r.qty);
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "craft" }]);
  return { out: r.out, qty: r.qty };
}

/** Снять один предмет из рюкзака; ошибка, если его нет */
async function takeItem(db: Db, id: number, itemId: string): Promise<void> {
  const r = await db.query("UPDATE inventory SET qty = qty - 1 WHERE player_id = $1 AND gear_id = $2 AND qty > 0", [id, itemId]);
  if (!r.rowCount) throw new GameError("no_item");
}

/** Продать артефакт скупщику */
export async function sellArtifact(db: Db, id: number, itemId: unknown) {
  const price = typeof itemId === "string" ? artifactPrice(itemId) : 0;
  if (!price) throw new GameError("bad_item");
  await lockPlayer(db, id);
  await takeItem(db, id, itemId as string);
  await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [id, price]);
  return { coins: price };
}

/** Открыть пропуск из находки: закрытое место края (или все, если пропуск там общий) на несколько часов */
export async function useTicket(db: Db, id: number, itemId: unknown) {
  const v = typeof itemId === "string" ? VALUABLE_BY_ID[itemId] : undefined;
  const loc = v?.kind === "ticket" ? ticketTarget(v.regionId) : undefined;
  if (!loc) throw new GameError("bad_item");
  await lockPlayer(db, id);
  await takeItem(db, id, v!.id);
  const ids = passGroup(loc).map((l) => l.id);
  await db.query(
    `WITH base AS (
       SELECT GREATEST(now(), COALESCE(MAX(expires_at), now())) AS t FROM pearl_passes WHERE player_id = $1 AND location_id = ANY($2::text[])
     )
     INSERT INTO pearl_passes (player_id, location_id, expires_at)
     SELECT $1, l, (SELECT t FROM base) + make_interval(hours => $3) FROM unnest($2::text[]) AS l
     ON CONFLICT (player_id, location_id) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
    [id, ids, TREASURE.ticketHours]
  );
  return { locationId: loc.id };
}

/** Прикормка, которая действует у игрока прямо сейчас */
async function activeChum(db: Db, id: number): Promise<{ id: string; locationId: string; until: string } | null> {
  const r = (await db.query("SELECT gear_id, location_id, expires_at FROM chums WHERE player_id = $1 AND expires_at > now()", [id])).rows[0];
  return r && GEAR_BY_ID[r.gear_id as string]?.slot === "chum" ? { id: r.gear_id as string, locationId: r.location_id as string, until: (r.expires_at as Date).toISOString() } : null;
}

/** Бросить прикормку в локации, где игрок сейчас. Тратит одну штуку, заменяет прежнюю. */
export async function useChum(db: Db, id: number, gearId: unknown): Promise<void> {
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  if (!g || g.slot !== "chum") throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  const loc = LOCATION_BY_ID[p.location_id];
  if (!loc) throw new GameError("bad_location");
  const inv = await inventoryOf(db, id);
  if (!inv[g.id]) throw new GameError("not_owned");
  // В заповеднике жемчужное не работает; прицельная прикормка нужна там, где живёт её рыба
  if (loc.reserve && g.premium) throw new GameError("premium_not_allowed");
  if (g.targets && !loc.spawns.some((s) => g.targets!.includes(s.fishId))) throw new GameError("chum_useless");
  await db.query("UPDATE inventory SET qty = qty - 1 WHERE player_id = $1 AND gear_id = $2", [id, g.id]);
  await db.query(
    `INSERT INTO chums (player_id, gear_id, location_id, expires_at) VALUES ($1, $2, $3, now() + make_interval(hours => $4))
     ON CONFLICT (player_id) DO UPDATE SET gear_id = EXCLUDED.gear_id, location_id = EXCLUDED.location_id, expires_at = EXCLUDED.expires_at`,
    [id, g.id, loc.id, g.hours]
  );
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "chum", locationId: loc.id }]);
}

/** Трофеи: по каждому пойманному виду рекордный вес, где он взят, сколько поймано, на какие наживки и в каких местах рыба уже попадалась */
export async function trophiesOf(db: Db, id: number): Promise<Record<string, { kg: number; locationId: string; count: number; baits: string[]; locations: string[] }>> {
  const res = await db.query(
    `SELECT c.fish_id, max(c.weight_kg)::float8 AS kg, count(*)::int AS n,
            (array_agg(c.location_id ORDER BY c.weight_kg DESC))[1] AS best_loc,
            array_agg(DISTINCT c.location_id) AS locs,
            array_remove(array_agg(DISTINCT k.loadout->>'bait'), NULL) AS baits
       FROM catches c JOIN casts k ON k.id = c.cast_id
      WHERE c.player_id = $1 GROUP BY c.fish_id`,
    [id]
  );
  return Object.fromEntries(res.rows.map((r) => [r.fish_id as string, {
    kg: Number(r.kg), locationId: r.best_loc as string, count: r.n as number, baits: r.baits as string[], locations: r.locs as string[]
  }]));
}

async function soldTodayBySpecies(db: Db, id: number): Promise<Record<string, number>> {
  const res = await db.query(
    "SELECT fish_id, count(*)::int AS n FROM catches WHERE player_id = $1 AND sold_at >= CURRENT_DATE AND sold_price > 0 GROUP BY fish_id",
    [id]
  );
  return Object.fromEntries(res.rows.map((r) => [r.fish_id as string, r.n as number]));
}

/** Сломанные удилища: лежат у игрока и ждут починки */
async function brokenOf(db: Db, id: number): Promise<string[]> {
  const res = await db.query("SELECT gear_id FROM inventory WHERE player_id = $1 AND broken AND qty = 0", [id]);
  return res.rows.map((r) => r.gear_id as string);
}

async function rentedBoats(db: Db, id: number): Promise<string[]> {
  const res = await db.query("SELECT boat_id FROM boat_rentals WHERE player_id = $1 AND day = CURRENT_DATE", [id]);
  return res.rows.map((r) => r.boat_id as string);
}

/** Класс лучшей лодки игрока: своей или взятой сегодня напрокат */
async function playerBoatClass(db: Db, id: number): Promise<number> {
  return boatClass([...Object.keys(await inventoryOf(db, id)), ...(await rentedBoats(db, id))]);
}

export async function setLang(db: Db, id: number, lang: unknown): Promise<void> {
  if (lang !== "ru" && lang !== "en") throw new GameError("bad_lang");
  await db.query("UPDATE players SET lang = $2 WHERE id = $1", [id, lang]);
}

async function hasPearlPass(db: Db, id: number, locationId: string): Promise<boolean> {
  return !!(await db.query("SELECT 1 FROM pearl_passes WHERE player_id = $1 AND location_id = $2 AND expires_at > now()", [id, locationId])).rowCount;
}

/**
 * Покупка пропуска: списывает жемчуг и открывает сразу всю группу мест (все платные места региона,
 * если их там два и больше). Новый срок прибавляется к самому позднему действующему в группе.
 */
async function chargePass(db: Db, id: number, pearls: number, level: number, locationId: string, pass: (typeof PEARL_PASSES)[number]): Promise<void> {
  const price = groupPassPrice(locationId, level, pass.id);
  if (pearls < price) throw new GameError("not_enough_pearls");
  await db.query("UPDATE players SET pearls = pearls - $2 WHERE id = $1", [id, price]);
  const ids = passGroup(LOCATION_BY_ID[locationId]!).map((l) => l.id);
  await db.query(
    `WITH base AS (
       SELECT GREATEST(now(), COALESCE(MAX(expires_at), now())) AS t FROM pearl_passes WHERE player_id = $1 AND location_id = ANY($2::text[])
     )
     INSERT INTO pearl_passes (player_id, location_id, expires_at)
     SELECT $1, l, (SELECT t FROM base) + make_interval(hours => $3) FROM unnest($2::text[]) AS l
     ON CONFLICT (player_id, location_id) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
    [id, ids, pass.hours]
  );
}

/** Пропуск из магазина: без переезда на место */
export async function buyPass(db: Db, id: number, locationId: unknown, passId: unknown): Promise<void> {
  const loc = typeof locationId === "string" ? LOCATION_BY_ID[locationId] : undefined;
  if (!loc?.pearlFee) throw new GameError("bad_location");
  const pass = PEARL_PASSES.find((x) => x.id === passId);
  if (!pass) throw new GameError("bad_pass");
  const p = await lockPlayer(db, id);
  await chargePass(db, id, p.pearls, levelFromXp(p.xp), loc.id, pass);
}

export async function setLocation(db: Db, id: number, locationId: unknown, passId?: unknown): Promise<void> {
  const loc = typeof locationId === "string" ? LOCATION_BY_ID[locationId] : undefined;
  if (!loc) throw new GameError("bad_location");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < loc.minLevel) throw new GameError("level_too_low");
  if (loc.boat && (await playerBoatClass(db, id)) < loc.boat) throw new GameError("boat_required");
  if (loc.pearlFee) {
    const pass = PEARL_PASSES.find((x) => x.id === passId);
    if (passId !== undefined && !pass) throw new GameError("bad_pass");
    const has = await hasPearlPass(db, id, loc.id);
    // Действующий пропуск можно продлить: новый срок прибавляется к остатку
    if (!has && !pass) throw new GameError("pass_required");
    if (pass) await chargePass(db, id, p.pearls, levelFromXp(p.xp), loc.id, pass);
  } else if (loc.dailyFee > 0) {
    const has = await db.query("SELECT 1 FROM permits WHERE player_id = $1 AND location_id = $2 AND day = CURRENT_DATE", [id, loc.id]);
    if (!has.rowCount) {
      if (p.coins < loc.dailyFee) throw new GameError("not_enough_coins");
      await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, loc.dailyFee]);
      await db.query("INSERT INTO permits (player_id, location_id, day) VALUES ($1, $2, CURRENT_DATE)", [id, loc.id]);
    }
  }
  await db.query("UPDATE players SET location_id = $2 WHERE id = $1", [id, loc.id]);
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "visit", locationId: loc.id }]);
}

export async function equip(db: Db, id: number, gearId: unknown): Promise<void> {
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  // Прикормку не надевают, её бросают (useChum)
  if (!g || g.slot === "chum") throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  const inv = await inventoryOf(db, id);
  if (!inv[g.id]) throw new GameError("not_owned");
  const loadout = { ...p.loadout, [g.slot]: g.id };
  // Сменили вид удилища: ставим подходящие катушку и приманку из рюкзака, если прежние к нему не идут
  if (g.slot === "rod") {
    const cur = GEAR_BY_ID[loadout.bait];
    if (cur?.slot !== "bait" || cur.tackle !== g.kind) {
      const fit = GEAR.find((x) => x.slot === "bait" && x.tackle === g.kind && inv[x.id]);
      if (fit) loadout.bait = fit.id;
    }
    const reel = GEAR_BY_ID[loadout.reel];
    if (reel?.slot !== "reel" || reel.kind !== g.kind) {
      const fit = GEAR.filter((x) => x.slot === "reel" && x.kind === g.kind && inv[x.id]).sort((a, b) => b.minLevel - a.minLevel)[0];
      if (fit) loadout.reel = fit.id;
    }
  }
  await db.query("UPDATE players SET loadout = $2 WHERE id = $1", [id, JSON.stringify(loadout)]);
}

/** Покупка лодки: за монеты, один раз */
async function buyBoat(db: Db, id: number, boatId: string): Promise<void> {
  const b = BOAT_BY_ID[boatId]!;
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < b.minLevel) throw new GameError("level_too_low");
  if ((await inventoryOf(db, id))[b.id]) throw new GameError("already_owned");
  if (p.coins < b.price) throw new GameError("not_enough_coins");
  await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, b.price]);
  await db.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 1) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 1", [id, b.id]);
}

/** Прокат лодки до конца дня: способ попробовать локацию до покупки */
export async function rentBoat(db: Db, id: number, boatId: unknown): Promise<void> {
  const b = typeof boatId === "string" ? BOAT_BY_ID[boatId] : undefined;
  if (!b) throw new GameError("bad_boat");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < b.minLevel) throw new GameError("level_too_low");
  if ((await inventoryOf(db, id))[b.id] || (await rentedBoats(db, id)).includes(b.id)) throw new GameError("already_owned");
  const price = rentPrice(b);
  if (p.coins < price) throw new GameError("not_enough_coins");
  await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, price]);
  await db.query("INSERT INTO boat_rentals (player_id, boat_id, day) VALUES ($1, $2, CURRENT_DATE)", [id, b.id]);
}

/** Починка сломанного удилища за часть цены */
export async function repair(db: Db, id: number, gearId: unknown): Promise<void> {
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  if (!g || !isRepairable(g)) throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  if (!(await brokenOf(db, id)).includes(g.id)) throw new GameError("not_broken");
  const price = repairPrice(g);
  if (p.coins < price) throw new GameError("not_enough_coins");
  await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, price]);
  await db.query("UPDATE inventory SET qty = 1, broken = false WHERE player_id = $1 AND gear_id = $2", [id, g.id]);
  await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "repair" }]);
}

/** Еда и напитки: цена от уровня игрока, ложатся в рюкзак, съесть можно в любой момент */
async function buySnack(db: Db, id: number, snackId: string): Promise<void> {
  const s = SNACK_BY_ID[snackId]!;
  const p = await lockPlayer(db, id);
  const price = snackPrice(s, levelFromXp(p.xp));
  if (p.coins < price) throw new GameError("not_enough_coins");
  await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, price]);
  await db.query(
    `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 1)
     ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + 1`,
    [id, s.id]
  );
}

/** Съесть или выпить из рюкзака: тонус растёт, но не выше максимума */
export async function eat(db: Db, id: number, snackId: unknown): Promise<{ tonus: number }> {
  const s = typeof snackId === "string" ? SNACK_BY_ID[snackId] : undefined;
  if (!s) throw new GameError("bad_snack");
  const p = await lockPlayer(db, id);
  const level = levelFromXp(p.xp);
  const now = currentTonus(p);
  if (now >= tonusMax(level) - 0.5) throw new GameError("tonus_full");
  const r = await db.query("UPDATE inventory SET qty = qty - 1 WHERE player_id = $1 AND gear_id = $2 AND qty > 0", [id, s.id]);
  if (!r.rowCount) throw new GameError("not_owned");
  const tonus = clampTonus(now + snackRestore(s, level), level);
  await saveTonus(db, id, tonus, level);
  await bumpQuests(db, id, level, [{ type: "eat" }]);
  return { tonus };
}

export async function buy(db: Db, id: number, gearId: unknown): Promise<void> {
  if (typeof gearId === "string" && BOAT_BY_ID[gearId]) return buyBoat(db, id, gearId);
  if (typeof gearId === "string" && SNACK_BY_ID[gearId]) return buySnack(db, id, gearId);
  const g = typeof gearId === "string" ? GEAR_BY_ID[gearId] : undefined;
  // Прикормка мастера делается только в мастерской
  if (!g || (g.slot === "chum" && g.craftOnly)) throw new GameError("bad_gear");
  const p = await lockPlayer(db, id);
  if (levelFromXp(p.xp) < g.minLevel) throw new GameError("level_too_low");
  const inv = await inventoryOf(db, id);
  // Наживку, леску и крючки докупают сколько угодно, остальное берут один раз
  const stackable = isStackable(g);
  if (!stackable && inv[g.id]) throw new GameError("already_owned");
  if (g.premium) {
    // Акция дня: одна снасть за жемчуг дешевле на 20–40%
    const price = gearPriceFor(g, id, levelFromXp(p.xp));
    if (p.pearls < price) throw new GameError("not_enough_pearls");
    await db.query("UPDATE players SET pearls = pearls - $2 WHERE id = $1", [id, price]);
  } else {
    if (p.coins < g.price) throw new GameError("not_enough_coins");
    await db.query("UPDATE players SET coins = coins - $2 WHERE id = $1", [id, g.price]);
  }
  const qty = packSize(g);
  await db.query(
    `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty, broken = false`,
    [id, g.id, qty]
  );
}

/** Турнир, в котором игрок участвует и который идёт прямо сейчас */
async function liveTournament(db: Db, id: number, tournamentId: unknown): Promise<{ id: number; rules: TournamentRules }> {
  if (!Number.isSafeInteger(tournamentId)) throw new GameError("bad_tournament");
  const row = (await db.query(
    `SELECT t.id, t.rules, (now() >= t.starts_at AND now() < t.ends_at AND NOT t.registration AND t.cancelled_at IS NULL) AS live, e.player_id AS joined
     FROM tournaments t LEFT JOIN tournament_entries e ON e.tournament_id = t.id AND e.player_id = $2
     WHERE t.id = $1`,
    [tournamentId, id]
  )).rows[0];
  if (!row) throw new GameError("bad_tournament");
  if (!row.joined) throw new GameError("not_joined");
  if (!row.live) throw new GameError("tournament_not_live");
  return { id: Number(row.id), rules: row.rules as TournamentRules };
}

/** Заброс. С tournamentId идёт в зачёт турнира: локация и правило снастей берутся из турнира. */
/** power: сила заброса 0..1, только для приманки на спиннинге и море; без неё бросаем в полную силу */
export async function cast(db: Db, id: number, tournamentId?: unknown, power?: unknown) {
  let p = await lockPlayer(db, id);
  // Брошенный бой (закрыли игру или забросили заново): рыба ушла с крючком, а суждённая поломка случилась
  const dropped = (await db.query(
    "SELECT location_id, loadout, seed, tournament_id, cast_power, luck FROM casts WHERE player_id = $1 AND status = 'fighting' FOR UPDATE", [id]
  )).rows;
  for (const d of dropped) {
    if (await castUsesKit(db, d.tournament_id)) continue;
    const dGear = resolveLoadout(d.loadout as Loadout);
    const dLoc = LOCATION_BY_ID[d.location_id as string]!;
    const br = fightParams(rollCast(d.seed as number, dLoc, dGear, (d.cast_power as number | null) ?? 1, ((d.luck as number | null) ?? 0) / 100), dLoc, dGear).breakAt;
    await applyLosses(db, id, p.loadout, dGear, br ? `${br.what}_broke` : "line_broke");
    p = await lockPlayer(db, id);
  }
  // Нет сил: сначала поесть или отдохнуть
  if (currentTonus(p) < TONUS.minToCast) throw new GameError("no_tonus");
  const tour = tournamentId == null ? null : await liveTournament(db, id, tournamentId);
  const loc = LOCATION_BY_ID[tour ? tour.rules.locationId : p.location_id];
  if (!loc) throw new GameError("bad_location");
  if (!tour && levelFromXp(p.xp) < loc.minLevel) throw new GameError("level_too_low");
  if (!tour && loc.pearlFee && !(await hasPearlPass(db, id, loc.id))) throw new GameError("pass_expired");
  // В турнире на место ловли всех привозит организатор, своя лодка не нужна
  if (!tour && loc.boat && (await playerBoatClass(db, id)) < loc.boat) throw new GameError("boat_required");
  const kit = tour?.rules.gear === "kit" ? tour.rules.kit! : null;
  const loadout: Loadout = kit ?? { ...p.loadout };
  const inv = await inventoryOf(db, id);
  // Подхват необязателен: в турнире он не участвует (условия у всех равные), в заповеднике жемчужный не работает
  const landing = loadout.landing ? GEAR_BY_ID[loadout.landing] : undefined;
  if (!landing || landing.slot !== "landing" || tour || !inv[landing.id] || (loc.reserve && landing.premium)) delete loadout.landing;
  // Прикормка: действует, если брошена в этой локации и срок не вышел. В турнире не участвует.
  delete loadout.chum;
  const chum = tour ? null : await activeChum(db, id);
  if (chum && chum.locationId === loc.id) loadout.chum = chum.id;
  const gear = resolveLoadout(loadout);
  const problem = tackleProblem(gear.rod, gear.bait, loc, gear.reel);
  if (problem) throw new GameError(problem);
  let baitLeft: number | null = null;
  if (!kit) {
    const used = activeSlots(loadout);
    for (const slot of used) if (!inv[loadout[slot as Slot]]) throw new GameError(slot === "bait" ? "no_bait" : "not_owned");
    if (loc.reserve && used.some((s) => GEAR_BY_ID[loadout[s]]!.premium)) throw new GameError("premium_not_allowed");
    if (tour && !gearAllowed(tour.rules, loadout)) throw new GameError("premium_not_allowed");
  }

  // Одновременно только один заброс; своя наживка тратится на каждый, выданная турниром нет.
  // Искусственная приманка на заброс не тратится: она теряется только при обрыве лески.
  await db.query("UPDATE casts SET status = 'lost' WHERE player_id = $1 AND status IN ('waiting', 'fighting')", [id]);
  if (!kit) {
    baitLeft = inv[loadout.bait]!;
    if (!gear.bait.lure) {
      await db.query("UPDATE inventory SET qty = qty - 1 WHERE player_id = $1 AND gear_id = $2", [id, loadout.bait]);
      baitLeft -= 1;
    }
  }
  const seed = randomInt(1, 2 ** 31 - 1);
  const castPower = isRetrieve(gear) ? castPowerClamp(power) : null;
  // Удача от кармы: действует и сжигается только вне турнира. Запоминаем её в забросе целым процентом.
  let luck = 0;
  if (!tour) {
    const karma = currentKarma(p);
    luck = luckPct(karma);
    if (karma > 0) await saveKarma(db, id, karma - KARMA.burnPerCast);
  }
  const row = (await db.query(
    "INSERT INTO casts (player_id, location_id, loadout, seed, tournament_id, cast_power, luck) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
    [id, loc.id, JSON.stringify(loadout), seed, tour?.id ?? null, castPower, luck]
  )).rows[0];
  const roll = rollCast(seed, loc, gear, castPower ?? 1, luck / 100);
  // Клиенту отдаём только время поклёвки; вид и вес остаются на сервере до подсечки
  if (roll.noBite) await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
  return { castId: row.id as string, biteDelayMs: roll.biteDelayMs, noBite: roll.noBite, hookWindowMs: HOOK_WINDOW_MS, baitLeft, castM: roll.castM };
}

async function loadCast(db: Db, id: number, castId: unknown, status: string) {
  if (typeof castId !== "string" || !/^[0-9a-f-]{36}$/i.test(castId)) throw new GameError("bad_cast");
  const row = (await db.query(
    `SELECT id, location_id, loadout, seed, status, tournament_id, start_m, cast_power, vigor, luck,
            EXTRACT(EPOCH FROM (now() - created_at)) * 1000 AS since_cast_ms,
            EXTRACT(EPOCH FROM (now() - hooked_at)) * 1000 AS since_hook_ms
     FROM casts WHERE id = $1 AND player_id = $2 FOR UPDATE`,
    [castId, id]
  )).rows[0];
  if (!row || row.status !== status) throw new GameError("bad_cast");
  const loc = LOCATION_BY_ID[row.location_id as string]!;
  const gear = resolveLoadout(row.loadout as Loadout);
  const roll = rollCast(row.seed as number, loc, gear, (row.cast_power as number | null) ?? 1, ((row.luck as number | null) ?? 0) / 100);
  return { row, loc, gear, roll };
}

/** retrieve: журнал нажатий проводки (мс от начала проводки), только для приманки на спиннинге и море */
export async function hook(db: Db, id: number, castId: unknown, retrieve?: unknown) {
  const { row, loc, gear, roll } = await loadCast(db, id, castId, "waiting");
  let biteAt = roll.biteDelayMs, startM: number | undefined;
  if (isRetrieve(gear)) {
    // Поклёвка наступает, когда приманка наиграла нужное время: повторяем проводку по журналу
    if (!validToggles(retrieve)) throw new GameError("bad_toggles");
    const r = simulateRetrieve(retrieveParams(roll, gear), retrieve);
    if (r.done !== "bite") {
      await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
      return { ok: false as const, reason: "too_early" as const };
    }
    biteAt = r.t;
    startM = Math.round(r.dist * 10) / 10;
  }
  const reaction = Number(row.since_cast_ms) - biteAt;
  if (reaction < MIN_REACTION_MS) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    return { ok: false as const, reason: "too_early" as const };
  }
  if (reaction > HOOK_WINDOW_MS + NET_GRACE_MS) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    return { ok: false as const, reason: "missed" as const };
  }
  // Тонус запоминаем на момент подсечки: по нему сервер потом повторит бой. В турнире у всех равные условия.
  // Доля шкалы в процентах, целым числом: клиент и сервер получают одинаковое vigor = pct / 100 до последнего бита
  const pl = (await db.query("SELECT tonus, tonus_at, xp FROM players WHERE id = $1", [id])).rows[0] as Pick<PlayerRow, "tonus" | "tonus_at" | "xp">;
  const pct = Math.round((currentTonus(pl) / tonusMax(levelFromXp(pl.xp))) * 100);
  await db.query("UPDATE casts SET status = 'fighting', hooked_at = now(), start_m = $2, vigor = $3 WHERE id = $1", [row.id, startM ?? null, pct]);
  return { ok: true as const, fight: fightParams(roll, loc, gear, startM, pct / 100) };
}

async function castUsesKit(db: Db, tournamentId: unknown): Promise<boolean> {
  if (tournamentId == null) return false;
  const tr = (await db.query("SELECT rules FROM tournaments WHERE id = $1", [tournamentId])).rows[0];
  return (tr?.rules as TournamentRules | undefined)?.gear === "kit";
}

/**
 * Потери после неудачного боя. Обрыв лески: уходят кусок лески, крючок и искусственная приманка.
 * Поломка: уходят катушка или удилище, а с рыбой крючок и приманка.
 * Если что-то кончилось, в руки берётся лучшее из оставшегося в рюкзаке: стартовый набор есть всегда.
 */
async function applyLosses(db: Db, id: number, loadout: Loadout, gear: ReturnType<typeof resolveLoadout>, outcome: string): Promise<string[]> {
  const lose: Gear[] = [];
  if (outcome === "line_broke" && isConsumable(gear.line)) lose.push(gear.line);
  if (outcome === "line_broke" || outcome === "reel_broke" || outcome === "rod_broke") {
    if (isConsumable(gear.hook)) lose.push(gear.hook);
    // Жемчужная приманка не теряется
    if (gear.bait.lure && !gear.bait.premium) lose.push(gear.bait);
  }
  if (outcome === "reel_broke" && isBreakable(gear.reel)) lose.push(gear.reel);
  if (outcome === "rod_broke" && isBreakable(gear.rod)) lose.push(gear.rod);
  if (!lose.length) return [];
  for (const g of lose) {
    // Сломанное удилище остаётся у игрока с отметкой: его можно починить
    await db.query("UPDATE inventory SET qty = GREATEST(qty - 1, 0), broken = $3 WHERE player_id = $1 AND gear_id = $2", [id, g.id, isRepairable(g) && outcome === "rod_broke"]);
  }
  // Что из надетого закончилось, меняем на лучшее из оставшегося
  const inv = await inventoryOf(db, id);
  const next = { ...loadout };
  const best = (slot: Slot, fits: (g: Gear) => boolean = () => true) =>
    GEAR.filter((g) => g.slot === slot && inv[g.id] && fits(g)).sort((a, b) => b.minLevel - a.minLevel)[0];
  for (const slot of ["line", "hook"] as const) {
    if (!inv[next[slot]]) next[slot] = best(slot)?.id ?? STARTER_LOADOUT[slot];
  }
  if (!inv[next.rod]) {
    const kind = gear.rod.kind;
    next.rod = (best("rod", (g) => g.slot === "rod" && g.kind === kind) ?? best("rod"))?.id ?? STARTER_LOADOUT.rod;
  }
  const rod = GEAR_BY_ID[next.rod];
  // Катушку берём того же вида, что удилище: другая на него не встанет
  if (!inv[next.reel]) {
    const kind = rod?.slot === "rod" ? rod.kind : gear.rod.kind;
    next.reel = (best("reel", (g) => g.slot === "reel" && g.kind === kind) ?? best("reel"))?.id ?? STARTER_LOADOUT.reel;
  }
  const bait = GEAR_BY_ID[next.bait];
  if (rod?.slot === "rod" && (bait?.slot !== "bait" || bait.tackle !== rod.kind)) {
    const fit = best("bait", (g) => g.slot === "bait" && g.tackle === rod.kind);
    if (fit) next.bait = fit.id;
  }
  if (SLOTS.some((s) => next[s] !== loadout[s])) {
    await db.query("UPDATE players SET loadout = $2 WHERE id = $1", [id, JSON.stringify(next)]);
  }
  return lose.map((g) => g.id);
}

export async function finishFight(db: Db, id: number, castId: unknown, toggles: unknown) {
  if (!validToggles(toggles)) throw new GameError("bad_toggles");
  const p = await lockPlayer(db, id);
  const { row, loc, gear, roll } = await loadCast(db, id, castId, "fighting");
  const params = fightParams(roll, loc, gear, row.start_m == null ? undefined : Number(row.start_m), row.vigor == null ? undefined : Number(row.vigor) / 100);
  const result = simulateFight(params, toggles);
  // Тонус тратится на сам бой, чем бы он ни кончился, и в турнире тоже
  await saveTonus(db, id, currentTonus(p) - tonusDrain(roll.weightKg, result.t), levelFromXp(p.xp));
  const real = Number(row.since_hook_ms);
  const timingOk = real >= result.t - FIGHT_EARLY_GRACE_MS && real <= result.t + FIGHT_LATE_GRACE_MS;
  if (result.done !== "landed" || !timingOk) {
    await db.query("UPDATE casts SET status = 'lost' WHERE id = $1", [row.id]);
    // Поломка решена по сиду заброса. Если рыбу не вытащили, снасть ломается, даже когда бой бросили раньше:
    // иначе изменённый клиент спасал бы катушку, нарочно отпуская рыбу.
    const outcome = result.done === "landed" ? ("rejected" as const)
      : params.breakAt ? (params.breakAt.what === "reel" ? ("reel_broke" as const) : ("rod_broke" as const))
      : result.done!;
    let lost: string[] = [];
    // Снасть, выданную турниром, не списываем: игрок теряет только рыбу
    if (!(await castUsesKit(db, row.tournament_id))) lost = await applyLosses(db, id, p.loadout, gear, outcome);
    return { outcome, lost };
  }
  const fish = FISH_BY_ID[roll.fishId]!;
  const xp = xpForCatch(fish, roll.weightKg, loc.id);
  await db.query("UPDATE casts SET status = 'landed' WHERE id = $1", [row.id]);

  // Зачёт турнира: считается только рыба, вытащенная до конца турнира
  let tournament: { counted: boolean; score: number } | undefined;
  let released = false;
  if (row.tournament_id != null) {
    const tr = (await db.query("SELECT rules, now() < ends_at AND NOT registration AND cancelled_at IS NULL AS live FROM tournaments WHERE id = $1", [row.tournament_id])).rows[0];
    if (tr) {
      const rules = tr.rules as TournamentRules;
      // Рыбу, пойманную выданным комплектом, отпускаем: иначе турнир стал бы способом заработка сильной снастью
      released = rules.gear === "kit";
      const entry = (await db.query(
        "SELECT score FROM tournament_entries WHERE tournament_id = $1 AND player_id = $2 FOR UPDATE", [row.tournament_id, id]
      )).rows[0];
      if (entry) {
        const counted = Boolean(tr.live) && countsForScore(rules, fish.id);
        const before = Number(entry.score);
        const score = counted ? nextScore(rules.scoring, before, roll.weightKg) : before;
        if (counted) {
          await db.query(
            `UPDATE tournament_entries SET score = $3, fish_count = fish_count + 1,
               scored_at = CASE WHEN $3 > score THEN now() ELSE scored_at END,
               best_fish_id = CASE WHEN $4 > best_weight_kg THEN $5 ELSE best_fish_id END,
               best_weight_kg = GREATEST(best_weight_kg, $4)
             WHERE tournament_id = $1 AND player_id = $2`,
            [row.tournament_id, id, score, roll.weightKg, fish.id]
          );
        }
        tournament = { counted, score };
      }
    }
  }
  const catchId = Number((await db.query(
    `INSERT INTO catches (player_id, cast_id, fish_id, weight_kg, location_id, tournament_id, sold_at, sold_price)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $7 THEN now() END, CASE WHEN $7 THEN 0 END) RETURNING id`,
    [id, row.id, fish.id, roll.weightKg, loc.id, row.tournament_id ?? null, released]
  )).rows[0].id);
  // Цена, за которую рыбу можно продать прямо сейчас, с учётом уже проданных сегодня
  const price = released ? 0 : sellPrice(fish, roll.weightKg, loc.id, (await soldTodayBySpecies(db, id))[fish.id] ?? 0, Date.now());
  await db.query("UPDATE players SET xp = xp + $2 WHERE id = $1", [id, xp]);
  // Находка: иногда вместе с рыбой попадается материал региона. С выданным турниром комплектом не бывает.
  const found = released ? null : rollFind(loc.regionId, fish, randomInt(0, 1_000_000) / 1_000_000, randomInt(0, 1_000_000) / 1_000_000);
  if (found) await addItem(db, id, found, 1);
  // Редкая находка: мешочек монет или жемчуга, артефакт или пропуск. Тоже не с турнирным комплектом.
  const treasure = released ? null
    : rollTreasure(loc.regionId, fish, sellPrice(fish, roll.weightKg, loc.id, 0), randomInt(0, 1_000_000) / 1_000_000, randomInt(0, 1_000_000) / 1_000_000);
  if (treasure?.kind === "coins") await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [id, treasure.n]);
  if (treasure?.kind === "pearls") await db.query("UPDATE players SET pearls = pearls + $2 WHERE id = $1", [id, treasure.n]);
  if (treasure?.kind === "item") await addItem(db, id, treasure.id, 1);
  // Задания считают обычную ловлю: турнирный улов идёт в зачёт турнира
  if (row.tournament_id == null) {
    await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "catch", fishId: fish.id, locationId: loc.id, kg: roll.weightKg, tackle: gear.rod.kind }]);
  }
  return {
    outcome: "landed" as const, fishId: fish.id, weightKg: roll.weightKg, xp,
    levelUp: levelFromXp(p.xp + xp) > levelFromXp(p.xp), released, tournament, catchId, price, found, treasure
  };
}

export async function sell(db: Db, id: number, catchIds: unknown) {
  const p = await lockPlayer(db, id);
  const all = catchIds === "all";
  if (!all && !(Array.isArray(catchIds) && catchIds.length <= 500 && catchIds.every((x) => Number.isSafeInteger(x)))) throw new GameError("bad_ids");
  const rows = (await db.query(
    `SELECT id, fish_id, weight_kg, location_id FROM catches
     WHERE player_id = $1 AND sold_at IS NULL AND ($2::bool OR id = ANY($3::bigint[]))
     ORDER BY weight_kg DESC FOR UPDATE`,
    [id, all, all ? [] : catchIds]
  )).rows;
  const sold = await soldTodayBySpecies(db, id);
  // Одно время на всю продажу: рыбы дня не меняются посреди пачки
  const now = Date.now();
  let total = 0;
  const byLoc: Record<string, number> = {};
  for (const r of rows) {
    const fish = FISH_BY_ID[r.fish_id as string]!;
    const n = sold[fish.id] ?? 0;
    const price = sellPrice(fish, r.weight_kg as number, r.location_id as string, n, now);
    sold[fish.id] = n + 1;
    total += price;
    byLoc[r.location_id as string] = (byLoc[r.location_id as string] ?? 0) + price;
    await db.query("UPDATE catches SET sold_at = now(), sold_price = $2 WHERE id = $1", [r.id, price]);
  }
  await db.query("UPDATE players SET coins = coins + $2 WHERE id = $1", [id, total]);
  await bumpQuests(db, id, levelFromXp(p.xp), Object.entries(byLoc).map(([locationId, coins]) => ({ type: "sell" as const, coins, locationId })));
  return { sold: rows.length, coins: total };
}

/** Выпустить рыбу из садка: монет не даёт, трофей и опыт остаются. Прибавляет карму по редкости и весу. */
export async function release(db: Db, id: number, catchId: unknown) {
  if (!Number.isSafeInteger(catchId)) throw new GameError("bad_ids");
  const p = await lockPlayer(db, id);
  const r = await db.query(
    "UPDATE catches SET sold_at = now(), sold_price = 0 WHERE id = $1 AND player_id = $2 AND sold_at IS NULL RETURNING fish_id, weight_kg",
    [catchId, id]
  );
  const before = currentKarma(p);
  const row = r.rows[0];
  const fish = row ? FISH_BY_ID[row.fish_id as string] : undefined;
  const gain = fish ? karmaForRelease(fish, Number(row.weight_kg)) : 0;
  const karma = clampKarma(before + gain);
  if (r.rowCount) await bumpQuests(db, id, levelFromXp(p.xp), [{ type: "release" }]);
  if (gain > 0) await saveKarma(db, id, karma);
  return { released: r.rowCount ?? 0, karmaGain: Math.round((karma - before) * 10) / 10, karma: Math.round(karma * 10) / 10 };
}
