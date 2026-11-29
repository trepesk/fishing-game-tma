import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { Fight, GEAR_BY_ID, LOCATION_BY_ID, START_COINS, type FightParams } from "@bite/shared";
import { buildApp } from "./app";
import { pool } from "./db";
import { migrate } from "./migrate";

let app: FastifyInstance;
let token = "";
const UID = 900_000_001;

async function api(method: "GET" | "POST", url: string, body?: unknown, tok = token) {
  const res = await app.inject({ method, url, payload: body as object | undefined, headers: tok ? { authorization: `Bearer ${tok}` } : {} });
  return { status: res.statusCode, json: res.json() as any };
}

/** Журнал нажатий аккуратного игрока */
function play(p: FightParams): { toggles: number[]; ms: number; done: string } {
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

/** Сдвигаем время в базе вместо реального ожидания */
const ageCast = (id: string, ms: number) => pool.query("UPDATE casts SET created_at = created_at - ($2 || ' milliseconds')::interval WHERE id = $1", [id, ms]);
const ageHook = (id: string, ms: number) => pool.query("UPDATE casts SET hooked_at = hooked_at - ($2 || ' milliseconds')::interval WHERE id = $1", [id, ms]);

beforeAll(async () => {
  await migrate();
  await pool.query("DELETE FROM players WHERE id >= 900000000");
  app = await buildApp();
  const res = await api("POST", "/api/auth", { devUserId: UID, devLang: "ru" }, "");
  token = res.json.token;
});
afterAll(async () => { await app.close(); });

describe("api", () => {
  it("creates a player with starter kit", async () => {
    const { json } = await api("GET", "/api/me");
    expect(json.player.coins).toBe(START_COINS);
    expect(json.player.level).toBe(1);
    expect(json.player.lang).toBe("ru");
    expect(json.inventory.bait_worm).toBe(30);
  });

  it("rejects requests without a session", async () => {
    expect((await api("GET", "/api/me", undefined, "")).status).toBe(401);
    expect((await api("GET", "/api/me", undefined, "1.99999999999.forged")).status).toBe(401);
  });

  it("strike before the bite loses the fish and still spends bait", async () => {
    const c = await api("POST", "/api/cast");
    expect(c.status).toBe(200);
    expect(c.json.state.inventory.bait_worm).toBe(29);
    expect(c.json.result.fishId).toBeUndefined();
    const h = await api("POST", "/api/hook", { castId: c.json.result.castId });
    expect(h.json.result).toEqual({ ok: false, reason: "too_early" });
  });

  it("strike after the window is a miss", async () => {
    const c = await api("POST", "/api/cast");
    await ageCast(c.json.result.castId, c.json.result.biteDelayMs + 5000);
    const h = await api("POST", "/api/hook", { castId: c.json.result.castId });
    expect(h.json.result).toEqual({ ok: false, reason: "missed" });
  });

  it("full loop: cast, strike, fight, land, sell", async () => {
    let landed: any = null;
    for (let i = 0; i < 10 && !landed; i++) {
      const c = await api("POST", "/api/cast");
      const castId = c.json.result.castId;
      await ageCast(castId, c.json.result.biteDelayMs + 400);
      const h = await api("POST", "/api/hook", { castId });
      expect(h.json.result.ok).toBe(true);
      const game = play(h.json.result.fight);

      // Мгновенная отправка результата (быстрее, чем шёл бой) отклоняется только для пойманной рыбы
      if (game.done !== "landed") continue;
      await ageHook(castId, game.ms);
      const f = await api("POST", "/api/fight/finish", { castId, toggles: game.toggles });
      expect(f.json.result.outcome).toBe("landed");
      landed = f.json;
      // Повторно тот же бой засчитать нельзя
      expect((await api("POST", "/api/fight/finish", { castId, toggles: game.toggles })).status).toBe(400);
    }
    expect(landed).not.toBeNull();
    expect(landed.state.keepnet).toHaveLength(1);
    expect(landed.state.player.xp).toBe(landed.result.xp);

    const s = await api("POST", "/api/sell", { catchIds: "all" });
    expect(s.json.result.sold).toBe(1);
    expect(s.json.state.keepnet).toHaveLength(0);
    expect(s.json.state.player.coins).toBe(START_COINS + s.json.result.coins);
  });

  it("rejects a winning fight submitted faster than real time", async () => {
    for (let i = 0; i < 10; i++) {
      const c = await api("POST", "/api/cast");
      const castId = c.json.result.castId;
      await ageCast(castId, c.json.result.biteDelayMs + 400);
      const h = await api("POST", "/api/hook", { castId });
      const game = play(h.json.result.fight);
      if (game.done !== "landed") continue;
      const f = await api("POST", "/api/fight/finish", { castId, toggles: game.toggles });
      expect(f.json.result.outcome).toBe("rejected");
      expect(f.json.state.keepnet).toHaveLength(0);
      return;
    }
    throw new Error("no landable fish in 10 casts");
  });

  it("rejects malformed toggles", async () => {
    const c = await api("POST", "/api/cast");
    const castId = c.json.result.castId;
    await ageCast(castId, c.json.result.biteDelayMs + 400);
    await api("POST", "/api/hook", { castId });
    expect((await api("POST", "/api/fight/finish", { castId, toggles: [5, 1] })).status).toBe(400);
    expect((await api("POST", "/api/fight/finish", { castId, toggles: "x" })).status).toBe(400);
  });

  it("shop: buys bait, refuses unaffordable and level-locked gear", async () => {
    const before = (await api("GET", "/api/me")).json;
    const b = await api("POST", "/api/shop/buy", { gearId: "bait_bread" });
    expect(b.json.state.inventory.bait_bread).toBe(before.inventory.bait_bread + 20);
    expect(b.json.state.player.coins).toBe(before.player.coins - GEAR_BY_ID.bait_bread!.price);
    expect((await api("POST", "/api/shop/buy", { gearId: "rod_glass" })).json.error).toBe("level_too_low");
    expect((await api("POST", "/api/shop/buy", { gearId: "rod_hazel" })).json.error).toBe("already_owned");
    expect((await api("POST", "/api/shop/buy", { gearId: "nope" })).json.error).toBe("bad_gear");
  });

  it("equip requires ownership; location requires level", async () => {
    expect((await api("POST", "/api/equip", { gearId: "reel_spin" })).json.error).toBe("not_owned");
    const e = await api("POST", "/api/equip", { gearId: "bait_bread" });
    expect(e.json.state.player.loadout.bait).toBe("bait_bread");
    expect((await api("POST", "/api/location", { locationId: "mill_pool" })).json.error).toBe("level_too_low");
  });

  it("reserve charges a day permit once and bans premium gear", async () => {
    await pool.query("UPDATE players SET xp = 5000, pearls = 500 WHERE id = $1", [UID]);
    const before = (await api("GET", "/api/me")).json.player.coins;
    const l1 = await api("POST", "/api/location", { locationId: "alder_creek" });
    expect(l1.json.state.player.coins).toBe(before - LOCATION_BY_ID.alder_creek!.dailyFee);
    await api("POST", "/api/location", { locationId: "reed_pond" });
    const l2 = await api("POST", "/api/location", { locationId: "alder_creek" });
    expect(l2.json.state.player.coins).toBe(before - LOCATION_BY_ID.alder_creek!.dailyFee);

    await api("POST", "/api/shop/buy", { gearId: "line_fluoro" });
    await api("POST", "/api/equip", { gearId: "line_fluoro" });
    expect((await api("POST", "/api/cast")).json.error).toBe("premium_not_allowed");
    await api("POST", "/api/equip", { gearId: "line_02" });
    expect((await api("POST", "/api/cast")).status).toBe(200);
  });

  it("no bait means no cast", async () => {
    await pool.query("UPDATE inventory SET qty = 0 WHERE player_id = $1 AND gear_id LIKE 'bait_%'", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("no_bait");
  });

  it("language switch", async () => {
    expect((await api("POST", "/api/lang", { lang: "en" })).json.state.player.lang).toBe("en");
    expect((await api("POST", "/api/lang", { lang: "de" })).json.error).toBe("bad_lang");
  });
});

describe("tackle kinds", () => {
  const give = (gearId: string) => pool.query(
    "INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 1) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 1", [UID, gearId]);

  it("a spinning rod refuses natural bait, takes a lure and does not spend it on a cast", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET location_id = 'reed_pond' WHERE id = $1", [UID]);
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id LIKE 'lure_%'", [UID]);
    await give("spin_start");
    const e = await api("POST", "/api/equip", { gearId: "spin_start" });
    expect(GEAR_KIND(e.json.state.player.loadout.bait)).toBe("float");
    expect((await api("POST", "/api/cast")).json.error).toBe("bait_mismatch");

    await give("lure_spinner");
    await api("POST", "/api/equip", { gearId: "lure_spinner" });
    const c = await api("POST", "/api/cast");
    expect(c.status).toBe(200);
    expect(typeof c.json.result.noBite).toBe("boolean");
    expect(c.json.state.inventory.lure_spinner).toBe(1);

    // вернули поплавочное удилище: приманка сама сменилась на подходящую
    await give("bait_worm");
    const back = await api("POST", "/api/equip", { gearId: "rod_hazel" });
    expect(GEAR_KIND(back.json.state.player.loadout.bait)).toBe("float");
  });

  it("the sea needs a sea rod", async () => {
    await pool.query("UPDATE players SET location_id = 'stone_cape', xp = 10000000 WHERE id = $1", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("water_mismatch");
    await pool.query("UPDATE players SET location_id = 'reed_pond', xp = 0 WHERE id = $1", [UID]);
  });
});

function GEAR_KIND(baitId: string): string {
  const g = GEAR_BY_ID[baitId]!;
  return g.slot === "bait" ? g.tackle : "";
}
