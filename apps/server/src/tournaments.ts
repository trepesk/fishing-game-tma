import { bumpQuests } from "./quests";
import { levelFromXp, payoutFor, validateTournament, type Text, type TournamentDraft, type TournamentRules } from "@bite/shared";
import { config } from "./config";
import type { Db } from "./db";
import { GameError, lockPlayer } from "./game";

export const isAdmin = (id: number): boolean => config.adminIds.includes(id);

/** Конструктор: администратор создаёт турнир с любым сочетанием правил */
export async function createTournament(db: Db, adminId: number, draft: unknown): Promise<{ id: number }> {
  if (!isAdmin(adminId)) throw new GameError("forbidden", 403);
  const err = validateTournament(draft);
  if (err) throw new GameError(err);
  const d = draft as TournamentDraft;
  if (Date.parse(d.endsAt) <= Date.now()) throw new GameError("bad_time");
  const row = (await db.query(
    "INSERT INTO tournaments (title, rules, starts_at, ends_at, created_by, registration) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    [JSON.stringify({ ru: d.title.ru.trim(), en: d.title.en.trim() }), JSON.stringify(d.rules), d.startsAt, d.endsAt, adminId, d.rules.minPlayers !== undefined]
  )).rows[0];
  return { id: Number(row.id) };
}

export async function joinTournament(db: Db, id: number, tournamentId: unknown): Promise<void> {
  if (!Number.isSafeInteger(tournamentId)) throw new GameError("bad_tournament");
  const p = await lockPlayer(db, id);
  const t = (await db.query(
    "SELECT rules, registration, now() < starts_at AS early, now() >= ends_at OR cancelled_at IS NOT NULL AS over FROM tournaments WHERE id = $1 FOR UPDATE", [tournamentId]
  )).rows[0];
  if (!t) throw new GameError("bad_tournament");
  if (t.over) throw new GameError("tournament_over");
  if (t.registration && t.early) throw new GameError("registration_not_open");
  const rules = t.rules as TournamentRules;
  const level = levelFromXp(p.xp);
  if (level < rules.minLevel) throw new GameError("level_too_low");
  if (rules.maxLevel !== undefined && level > rules.maxLevel) throw new GameError("level_too_high");
  const already = await db.query("SELECT 1 FROM tournament_entries WHERE tournament_id = $1 AND player_id = $2", [tournamentId, id]);
  if (already.rowCount) throw new GameError("already_joined");
  if (rules.maxPlayers !== undefined) {
    const n = (await db.query("SELECT count(*)::int AS n FROM tournament_entries WHERE tournament_id = $1", [tournamentId])).rows[0].n as number;
    if (n >= rules.maxPlayers) throw new GameError("tournament_full");
  }
  const { currency, amount } = rules.entry;
  if (amount > 0) {
    if (p[currency] < amount) throw new GameError(currency === "coins" ? "not_enough_coins" : "not_enough_pearls");
    await db.query(`UPDATE players SET ${currency === "coins" ? "coins" : "pearls"} = ${currency === "coins" ? "coins" : "pearls"} - $2 WHERE id = $1`, [id, amount]);
  }
  await db.query("INSERT INTO tournament_entries (tournament_id, player_id) VALUES ($1, $2)", [tournamentId, id]);
  await bumpQuests(db, id, level, [{ type: "tournament" }]);
  // Набрался минимум: турнир стартует сразу и идёт durationMin минут. Строка турнира заблокирована выше, гонки нет
  if (t.registration && rules.minPlayers !== undefined) {
    const n = (await db.query("SELECT count(*)::int AS n FROM tournament_entries WHERE tournament_id = $1", [tournamentId])).rows[0].n as number;
    if (n >= rules.minPlayers) {
      await db.query(
        "UPDATE tournaments SET registration = false, starts_at = now(), ends_at = now() + make_interval(mins => $2) WHERE id = $1",
        [tournamentId, rules.durationMin ?? 60]
      );
    }
  }
}

/** Подводит итоги закончившихся турниров: места и призы. Безопасно вызывать сколько угодно раз. */
export async function finalizeDue(db: Db): Promise<number> {
  const due = (await db.query(
    "SELECT id, rules, registration FROM tournaments WHERE finalized_at IS NULL AND ends_at <= now() ORDER BY id FOR UPDATE SKIP LOCKED"
  )).rows;
  for (const t of due) {
    const rules = t.rules as TournamentRules;
    if (t.registration) {
      // Регистрация закрылась, а минимум не набрался: отменяем и возвращаем взносы
      const col = rules.entry.currency === "coins" ? "coins" : "pearls";
      if (rules.entry.amount > 0) {
        await db.query(
          `UPDATE players SET ${col} = ${col} + $2 WHERE id IN (SELECT player_id FROM tournament_entries WHERE tournament_id = $1)`,
          [t.id, rules.entry.amount]
        );
      }
      await db.query("UPDATE tournaments SET cancelled_at = now(), finalized_at = now() WHERE id = $1", [t.id]);
      continue;
    }
    const entries = (await db.query(
      "SELECT player_id, score FROM tournament_entries WHERE tournament_id = $1 ORDER BY score DESC, scored_at, player_id FOR UPDATE", [t.id]
    )).rows;
    let place = 0;
    for (const e of entries) {
      if (Number(e.score) <= 0) break; // без зачётной рыбы места и приза нет
      place++;
      const pay = payoutFor(rules, place, entries.length);
      await db.query(
        "UPDATE tournament_entries SET place = $3, prize_coins = $4, prize_pearls = $5 WHERE tournament_id = $1 AND player_id = $2",
        [t.id, e.player_id, place, pay.coins, pay.pearls]
      );
      if (pay.coins || pay.pearls) {
        await db.query("UPDATE players SET coins = coins + $2, pearls = pearls + $3 WHERE id = $1", [e.player_id, pay.coins, pay.pearls]);
      }
    }
    await db.query("UPDATE tournaments SET finalized_at = now() WHERE id = $1", [t.id]);
  }
  return due.length;
}

const TOP_N = 10;

/** Турниры для экрана: будущие, идущие и закончившиеся за последние трое суток */
export async function listTournaments(db: Db, id: number) {
  await finalizeDue(db);
  const rows = (await db.query(
    `SELECT t.id, t.title, t.rules, t.starts_at, t.ends_at, t.registration, t.cancelled_at IS NOT NULL AS cancelled,
            (SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id = t.id) AS entrants
     FROM tournaments t WHERE t.ends_at > now() - interval '3 days'
     ORDER BY (t.ends_at <= now()), t.starts_at LIMIT 50`
  )).rows;
  const tournaments = [];
  for (const r of rows) {
    const ranked = (await db.query(
      `SELECT e.player_id, p.first_name, e.score, e.fish_count, e.prize_coins, e.prize_pearls, e.best_fish_id,
              (row_number() OVER (ORDER BY e.score DESC, e.scored_at, e.player_id))::int AS rank
       FROM tournament_entries e JOIN players p ON p.id = e.player_id WHERE e.tournament_id = $1
       ORDER BY rank`,
      [r.id]
    )).rows.map((e) => ({
      playerId: Number(e.player_id), name: (e.first_name as string) || "…", score: Number(e.score), fishCount: e.fish_count as number,
      rank: e.rank as number, prizeCoins: Number(e.prize_coins), prizePearls: Number(e.prize_pearls),
      bestFishId: (e.best_fish_id as string | null) ?? null
    }));
    tournaments.push({
      id: Number(r.id), title: r.title as Text, rules: r.rules as TournamentRules,
      startsAt: (r.starts_at as Date).toISOString(), endsAt: (r.ends_at as Date).toISOString(),
      entrants: r.entrants as number,
      registration: r.registration as boolean, cancelled: r.cancelled as boolean,
      top: ranked.slice(0, TOP_N),
      me: ranked.find((e) => e.playerId === id) ?? null
    });
  }
  return { now: new Date().toISOString(), tournaments };
}
