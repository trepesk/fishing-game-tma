import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Fight, QUEST_BY_ID, START_COINS, xpForLevel, type FightParams } from "@bite/shared";
import { buildApp } from "./app";
import { pool } from "./db";
import { migrate } from "./migrate";

let app: FastifyInstance;
let token = "";
const UID = 900_000_301;

async function api(method: "GET" | "POST", url: string, body?: unknown) {
  const res = await app.inject({ method, url, payload: body as object | undefined, headers: token ? { authorization: `Bearer ${token}` } : {} });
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

const age = (col: "created_at" | "hooked_at", id: string, ms: number) =>
  pool.query(`UPDATE casts SET ${col} = ${col} - ($2 || ' milliseconds')::interval WHERE id = $1`, [id, ms]);

/** Ловит, пока не вытащит одну рыбу */
async function landOne() {
  for (let i = 0; i < 15; i++) {
    const c = await api("POST", "/api/cast");
    const castId = c.json.result.castId;
    if (c.json.result.noBite) continue;
    await age("created_at", castId, c.json.result.biteDelayMs + 400);
    const h = await api("POST", "/api/hook", { castId });
    if (!h.json.result.ok) continue;
    const g = play(h.json.result.fight);
    if (g.done !== "landed") continue;
    await age("hooked_at", castId, g.ms);
    const f = await api("POST", "/api/fight/finish", { castId, toggles: g.toggles });
    if (f.json.result.outcome === "landed") return f.json;
  }
  throw new Error("no fish landed");
}

beforeAll(async () => {
  await migrate();
  await pool.query("DELETE FROM players WHERE id = $1", [UID]);
  app = await buildApp();
  token = (await app.inject({ method: "POST", url: "/api/auth", payload: { devUserId: UID, devLang: "ru" } })).json().token;
});
afterAll(async () => { await app.close(); });

describe("quests", () => {
  it("a new player sees no progress and cannot claim an unfinished quest", async () => {
    const { json } = await api("GET", "/api/me");
    expect(json.quests).toEqual({ progress: {}, claimed: [] });
    expect((await api("POST", "/api/quests/claim", { questId: "reed_pond_first" })).json.error).toBe("quest_not_done");
    expect((await api("POST", "/api/quests/claim", { questId: "nope" })).json.error).toBe("bad_quest");
    // Задание выше уровня игрока не видно и не выполняется
    expect((await api("POST", "/api/quests/claim", { questId: "the_abyss_sig" })).json.error).toBe("level_too_low");
  });

  it("a landed fish moves catch quests, the reward is paid once", async () => {
    const res = await landOne();
    expect(res.state.quests.progress.reed_pond_first).toBe(1);
    expect(res.state.quests.progress.lakeland_first).toBe(1);
    const q = QUEST_BY_ID.reed_pond_first!;
    const before = res.state;
    const c = await api("POST", "/api/quests/claim", { questId: q.id });
    expect(c.status).toBe(200);
    expect(c.json.state.player.coins).toBe(before.player.coins + q.reward.coins);
    expect(c.json.state.inventory.bait_worm).toBe(before.inventory.bait_worm + q.reward.items!.bait_worm!);
    expect(c.json.state.quests.claimed).toContain(q.id);
    expect(c.json.state.quests.progress.reed_pond_first).toBeUndefined();
    expect((await api("POST", "/api/quests/claim", { questId: q.id })).json.error).toBe("already_claimed");
  });

  it("selling counts coins earned in the region, once the quest is open by level", async () => {
    // На 1 уровне задание на заработок ещё не видно: продажа его не двигает
    await pool.query("UPDATE players SET xp = $2 WHERE id = $1", [UID, xpForLevel(7)]);
    const s = await api("POST", "/api/sell", { catchIds: "all" });
    expect(s.json.result.coins).toBeGreaterThan(0);
    expect(s.json.state.quests.progress.lakeland_earn).toBe(s.json.result.coins);
  });

  it("travel and owning gear complete their quests; level gates visibility", async () => {
    await pool.query("UPDATE players SET coins = $2 WHERE id = $1", [UID, 5000]);
    const v = await api("POST", "/api/location", { locationId: "alder_creek" });
    expect(v.json.state.quests.progress.visit_alder_creek).toBe(1);
    expect(v.json.state.quests.progress.own_net).toBeUndefined();
    await api("POST", "/api/shop/buy", { gearId: "net_basic" });
    const me = (await api("GET", "/api/me")).json;
    expect(me.quests.progress.own_net).toBe(1);
    const c = await api("POST", "/api/quests/claim", { questId: "own_net" });
    expect(c.json.state.player.coins).toBe(me.player.coins + QUEST_BY_ID.own_net!.reward.coins);
    expect(START_COINS).toBeGreaterThan(0);
  });

  it("cleaning a fish counts for the workshop quest", async () => {
    const res = await landOne();
    const b = await api("POST", "/api/butcher", { catchId: res.result.catchId });
    expect(b.status).toBe(200);
    expect(b.json.state.quests.progress.craft_butcher1).toBe(1);
  });
});
