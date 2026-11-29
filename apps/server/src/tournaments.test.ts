import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Fight, type FightParams, type TournamentDraft } from "@bite/shared";
import { buildApp } from "./app";
import { pool } from "./db";
import { migrate } from "./migrate";

let app: FastifyInstance;
const tokens: Record<number, string> = {};
const A = 900_000_101, B = 900_000_102;

async function api(uid: number, method: "GET" | "POST", url: string, body?: unknown) {
  const res = await app.inject({ method, url, payload: body as object | undefined, headers: tokens[uid] ? { authorization: `Bearer ${tokens[uid]}` } : {} });
  return { status: res.statusCode, json: res.json() as any };
}

function play(p: FightParams) {
  const f = new Fight(p);
  const toggles: number[] = [];
  let pressed = false;
  while (!f.state.done) {
    const want = f.state.tension < 0.6;
    if (want !== pressed) { toggles.push(f.state.t); pressed = want; }
    f.step(pressed);
  }
  return { toggles, ms: f.state.t, done: f.state.done! };
}

const ageCast = (id: string, ms: number) => pool.query("UPDATE casts SET created_at = created_at - ($2 || ' milliseconds')::interval WHERE id = $1", [id, ms]);
const ageHook = (id: string, ms: number) => pool.query("UPDATE casts SET hooked_at = hooked_at - ($2 || ' milliseconds')::interval WHERE id = $1", [id, ms]);

/** Ловит одну рыбу в зачёт турнира; возвращает ответ сервера */
async function landOne(uid: number, tournamentId: number) {
  for (let i = 0; i < 15; i++) {
    const c = await api(uid, "POST", "/api/cast", { tournamentId });
    expect(c.status).toBe(200);
    const castId = c.json.result.castId;
    await ageCast(castId, c.json.result.biteDelayMs + 400);
    const h = await api(uid, "POST", "/api/hook", { castId });
    const game = play(h.json.result.fight);
    if (game.done !== "landed") continue;
    await ageHook(castId, game.ms);
    const f = await api(uid, "POST", "/api/fight/finish", { castId, toggles: game.toggles });
    expect(f.json.result.outcome).toBe("landed");
    return { cast: c.json, finish: f.json };
  }
  throw new Error("no fish landed");
}

const draft = (over: Partial<TournamentDraft["rules"]> = {}): TournamentDraft => ({
  title: { ru: "Кубок протоки", en: "Creek Cup" },
  startsAt: new Date(Date.now() - 60_000).toISOString(),
  endsAt: new Date(Date.now() + 3600_000).toISOString(),
  rules: {
    locationId: "alder_creek", gear: "kit",
    kit: { rod: "rod_carbon", reel: "reel_spin", line: "line_braid", hook: "hook_mid", bait: "bait_worm" },
    minLevel: 1, scoring: "total_weight",
    entry: { currency: "coins", amount: 50 }, prizes: [100, 40], prizeCurrency: "coins", poolShares: [50, 20],
    ...over
  }
});

beforeAll(async () => {
  await migrate();
  await pool.query("DELETE FROM tournaments WHERE created_by >= 900000000");
  await pool.query("DELETE FROM players WHERE id IN ($1, $2)", [A, B]);
  app = await buildApp();
  for (const uid of [A, B]) tokens[uid] = (await api(uid, "POST", "/api/auth", { devUserId: uid, devLang: "ru" })).json.token;
  // Расчёты в тестах ниже идут от 300 монет на счету
  await pool.query("UPDATE players SET coins = 300 WHERE id IN ($1, $2)", [A, B]);
});
afterAll(async () => { await app.close(); });

describe("tournaments", () => {
  let tid = 0;

  it("constructor validates the draft", async () => {
    expect((await api(B, "POST", "/api/admin/tournaments", draft())).status).toBe(403);
    expect((await api(A, "POST", "/api/admin/tournaments", draft({ locationId: "nowhere" }))).json.error).toBe("bad_location");
    expect((await api(A, "POST", "/api/admin/tournaments", draft({ kit: undefined }))).json.error).toBe("bad_kit");
    expect((await api(A, "POST", "/api/admin/tournaments", draft({ poolShares: [80, 30] }))).json.error).toBe("bad_prizes");
    const ok = await api(A, "POST", "/api/admin/tournaments", draft());
    expect(ok.status).toBe(200);
    tid = ok.json.result.id;
  });

  it("joining charges the fee once; fishing needs an entry", async () => {
    expect((await api(A, "POST", "/api/cast", { tournamentId: tid })).json.error).toBe("not_joined");
    const j = await api(A, "POST", "/api/tournaments/join", { tournamentId: tid });
    expect(j.json.state.player.coins).toBe(250);
    expect((await api(A, "POST", "/api/tournaments/join", { tournamentId: tid })).json.error).toBe("already_joined");
    await api(B, "POST", "/api/tournaments/join", { tournamentId: tid });
  });

  it("issued kit: same gear for everyone, own bait untouched, fish is released and scored", async () => {
    const before = (await api(A, "GET", "/api/me")).json;
    // Игрок 1 уровня ловит на локации 3 уровня: условия турнира важнее обычных ограничений
    const { cast, finish } = await landOne(A, tid);
    expect(cast.result.baitLeft).toBeNull();
    expect(finish.state.inventory).toEqual(before.inventory);
    expect(finish.result.released).toBe(true);
    expect(finish.state.keepnet).toHaveLength(0);
    expect(finish.result.tournament.counted).toBe(true);
    expect(finish.result.tournament.score).toBeCloseTo(finish.result.weightKg, 3);

    const list = (await api(B, "GET", "/api/tournaments")).json;
    const t = list.tournaments.find((x: any) => x.id === tid);
    expect(t.entrants).toBe(2);
    expect(t.top[0].playerId).toBe(A);
    expect(t.top[0].bestFishId).toBe(finish.result.fishId);
    expect(t.me.rank).toBe(2);
  });

  it("after the end: places and prizes are paid once, no more fishing", async () => {
    await pool.query("UPDATE tournaments SET starts_at = now() - interval '2 hours', ends_at = now() - interval '1 second' WHERE id = $1", [tid]);
    expect((await api(A, "POST", "/api/cast", { tournamentId: tid })).json.error).toBe("tournament_not_live");
    const t = (await api(A, "GET", "/api/tournaments")).json.tournaments.find((x: any) => x.id === tid);
    // 1 место: 100 гарантированных + 50% от двух взносов по 50
    expect(t.me.prizeCoins).toBe(150);
    await api(A, "GET", "/api/tournaments");
    expect((await api(A, "GET", "/api/me")).json.player.coins).toBe(250 + 150);
    // Без зачётной рыбы приза нет
    expect((await api(B, "GET", "/api/me")).json.player.coins).toBe(250);
    expect((await api(B, "POST", "/api/tournaments/join", { tournamentId: tid })).json.error).toBe("tournament_over");
  });

  it("free-only rule uses the player's own coin gear and spends their bait", async () => {
    const id = (await api(A, "POST", "/api/admin/tournaments", draft({ locationId: "reed_pond", gear: "free_only", kit: undefined, entry: { currency: "coins", amount: 0 }, scoring: "count", poolShares: undefined }))).json.result.id;
    await api(B, "POST", "/api/tournaments/join", { tournamentId: id });
    const { cast, finish } = await landOne(B, id);
    expect(cast.result.baitLeft).toBeTypeOf("number");
    expect(finish.result.released).toBe(false);
    expect(finish.state.keepnet).toHaveLength(1);
    expect(finish.result.tournament.score).toBe(1);
  });

  it("registration: starts only when the minimum joins, then runs durationMin", async () => {
    expect((await api(A, "POST", "/api/admin/tournaments", draft({ minPlayers: 2 }))).json.error).toBe("bad_duration");
    expect((await api(A, "POST", "/api/admin/tournaments", draft({ minPlayers: 3, maxPlayers: 2, durationMin: 30 }))).json.error).toBe("bad_min_players");
    const id = (await api(A, "POST", "/api/admin/tournaments", draft({ locationId: "reed_pond", gear: "free_only", kit: undefined, entry: { currency: "coins", amount: 0 }, minPlayers: 2, durationMin: 30 }))).json.result.id;
    await api(A, "POST", "/api/tournaments/join", { tournamentId: id });
    let t = (await api(A, "GET", "/api/tournaments")).json.tournaments.find((x: any) => x.id === id);
    expect(t.registration).toBe(true);
    expect(t.entrants).toBe(1);
    expect((await api(A, "POST", "/api/cast", { tournamentId: id })).json.error).toBe("tournament_not_live");

    await api(B, "POST", "/api/tournaments/join", { tournamentId: id });
    t = (await api(A, "GET", "/api/tournaments")).json.tournaments.find((x: any) => x.id === id);
    expect(t.registration).toBe(false);
    const len = Date.parse(t.endsAt) - Date.parse(t.startsAt);
    expect(len).toBe(30 * 60_000);
    expect(Math.abs(Date.parse(t.startsAt) - Date.now())).toBeLessThan(60_000);
    const c = await api(A, "POST", "/api/cast", { tournamentId: id });
    expect(c.status).toBe(200);
  });

  it("registration: not filled by the deadline means cancelled and fees refunded", async () => {
    await pool.query("UPDATE players SET coins = 300 WHERE id IN ($1, $2)", [A, B]);
    const id = (await api(A, "POST", "/api/admin/tournaments", draft({ minPlayers: 3, durationMin: 60 }))).json.result.id;
    await api(A, "POST", "/api/tournaments/join", { tournamentId: id });
    await api(B, "POST", "/api/tournaments/join", { tournamentId: id });
    expect((await api(A, "GET", "/api/me")).json.player.coins).toBe(250);
    await pool.query("UPDATE tournaments SET ends_at = now() - interval '1 second' WHERE id = $1", [id]);
    const t = (await api(A, "GET", "/api/tournaments")).json.tournaments.find((x: any) => x.id === id);
    expect(t.cancelled).toBe(true);
    expect((await api(A, "GET", "/api/me")).json.player.coins).toBe(300);
    expect((await api(B, "GET", "/api/me")).json.player.coins).toBe(300);
    // Повторный разбор не возвращает взнос второй раз
    await api(A, "GET", "/api/tournaments");
    expect((await api(A, "GET", "/api/me")).json.player.coins).toBe(300);
  });
});
