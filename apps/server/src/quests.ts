import {
  GEAR_BY_ID, QUESTS, QUEST_BY_ID, isCounterGoal, levelFromXp, questDone, questIncrement, questProgress, questVisible,
  type QuestContext, type QuestEvent, type QuestReward
} from "@bite/shared";
import type { Db } from "./db";
import { GameError, lockPlayer } from "./game";

/**
 * Задания на сервере. События двигают счётчики только у заданий, которые игрок уже видит (по уровню)
 * и за которые ещё не забрал награду. «Иметь снасть» и «собрать виды» считаются по состоянию игрока.
 */
export async function bumpQuests(db: Db, id: number, level: number, events: QuestEvent[]): Promise<void> {
  if (!events.length) return;
  const ids: string[] = [], incs: number[] = [];
  for (const q of QUESTS) {
    if (!isCounterGoal(q.goal) || !questVisible(q, level)) continue;
    let d = 0;
    for (const e of events) d += questIncrement(q.goal, e);
    if (d > 0) { ids.push(q.id); incs.push(d); }
  }
  if (!ids.length) return;
  await db.query(
    `INSERT INTO quest_progress (player_id, quest_id, progress)
     SELECT $1, q, d FROM unnest($2::text[], $3::float8[]) AS x(q, d)
     ON CONFLICT (player_id, quest_id) DO UPDATE SET progress = quest_progress.progress + EXCLUDED.progress
     WHERE quest_progress.claimed_at IS NULL`,
    [id, ids, incs]
  );
}

/** То же для игрока, чей уровень ещё не известен в вызывающем коде */
export async function bumpQuestsFor(db: Db, id: number, events: QuestEvent[]): Promise<void> {
  const xp = (await db.query("SELECT xp FROM players WHERE id = $1", [id])).rows[0]?.xp as number | undefined;
  if (xp == null) return;
  await bumpQuests(db, id, levelFromXp(xp), events);
}

async function contextOf(db: Db, id: number, locationId: string, trophies: QuestContext["trophies"]): Promise<{ ctx: QuestContext; claimed: Set<string> }> {
  const rows = (await db.query("SELECT quest_id, progress, claimed_at FROM quest_progress WHERE player_id = $1", [id])).rows;
  const counters: Record<string, number> = {};
  const claimed = new Set<string>();
  for (const r of rows) {
    counters[r.quest_id as string] = Number(r.progress);
    if (r.claimed_at) claimed.add(r.quest_id as string);
  }
  // Купленное когда-либо: строка в рюкзаке остаётся и после поломки или расхода (qty = 0)
  const owned = new Set((await db.query("SELECT gear_id FROM inventory WHERE player_id = $1", [id])).rows.map((r) => r.gear_id as string));
  return { ctx: { counters, trophies, owned, locationId }, claimed };
}

/** Для состояния игрока: прогресс видимых заданий и какие награды уже забраны */
export async function questsState(db: Db, id: number, level: number, locationId: string, trophies: QuestContext["trophies"]) {
  const { ctx, claimed } = await contextOf(db, id, locationId, trophies);
  const progress: Record<string, number> = {};
  for (const q of QUESTS) {
    if (!questVisible(q, level) || claimed.has(q.id)) continue;
    const p = questProgress(q, ctx);
    if (p > 0) progress[q.id] = Math.round(p * 1000) / 1000;
  }
  return { progress, claimed: [...claimed].filter((qid) => QUEST_BY_ID[qid]) };
}

/** Забрать награду за выполненное задание */
export async function claimQuest(db: Db, id: number, questId: unknown, trophiesOf: (db: Db, id: number) => Promise<QuestContext["trophies"]>): Promise<{ reward: QuestReward }> {
  const q = typeof questId === "string" ? QUEST_BY_ID[questId] : undefined;
  if (!q) throw new GameError("bad_quest");
  const p = await lockPlayer(db, id);
  if (!questVisible(q, levelFromXp(p.xp))) throw new GameError("level_too_low");
  const { ctx, claimed } = await contextOf(db, id, p.location_id, await trophiesOf(db, id));
  if (claimed.has(q.id)) throw new GameError("already_claimed");
  if (!questDone(q, ctx)) throw new GameError("quest_not_done");
  const r = q.reward;
  await db.query("UPDATE players SET coins = coins + $2, pearls = pearls + $3 WHERE id = $1", [id, r.coins, r.pearls]);
  const items: Record<string, number> = { ...(r.items ?? {}) };
  // Эксклюзивная снасть выдаётся, когда она уже есть в игре (сейчас таких наград нет)
  if (r.exclusive && GEAR_BY_ID[r.exclusive]) items[r.exclusive] = (items[r.exclusive] ?? 0) + 1;
  for (const [gearId, qty] of Object.entries(items)) {
    if (!GEAR_BY_ID[gearId]) continue;
    await db.query(
      `INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3)
       ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = inventory.qty + EXCLUDED.qty`,
      [id, gearId, qty]
    );
  }
  await db.query(
    `INSERT INTO quest_progress (player_id, quest_id, progress, claimed_at) VALUES ($1, $2, 0, now())
     ON CONFLICT (player_id, quest_id) DO UPDATE SET claimed_at = now()`,
    [id, q.id]
  );
  return { reward: r };
}
