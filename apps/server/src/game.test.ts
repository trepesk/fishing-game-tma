import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { BOAT_BY_ID, ECON, Fight, GEAR_BY_ID, rentPrice, repairPrice, LOCATION_BY_ID, START_COINS, pearlPassPrice, groupPassPrice, passGroup, xpForLevel, fightParams, resolveLoadout, rollCast, Retrieve, retrieveParams, SNACK_BY_ID, RECIPE_BY_ID, STARTER_LOADOUT, artifactPrice, snackPrice, snackRestore, tonusDrain, tonusMax, levelFromXp, FISH_BY_ID, KARMA, karmaForRelease, invoicePayload, type FightParams, type Loadout } from "@bite/shared";
import { buildApp } from "./app";
import { pool, tx } from "./db";
import * as payments from "./payments";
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
    // Трофей появляется с первой же рыбой: рекорд, место и наживка, на которую она взяла
    const tr = landed.state.trophies[landed.result.fishId];
    expect(tr.kg).toBeCloseTo(landed.result.weightKg, 3);
    expect(tr.count).toBe(1);
    expect(tr.locations).toHaveLength(1);
    expect(tr.baits).toHaveLength(1);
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
    await pool.query("UPDATE players SET xp = 5000, pearls = 3000 WHERE id = $1", [UID]);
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

  it("a region with several pearl spots sells one pass for all of them, also from the shop", async () => {
    await pool.query("DELETE FROM pearl_passes WHERE player_id = $1", [UID]);
    // Уровень 60: в джунглях открыты оба места за жемчуг, цена по самому дорогому из открытых
    await pool.query("UPDATE players SET xp = $2, pearls = 1000 WHERE id = $1", [UID, xpForLevel(70)]);
    const group = passGroup(LOCATION_BY_ID.jaguar_temple!).map((l) => l.id);
    expect(group.sort()).toEqual(["glow_lagoon", "jaguar_temple"]);
    const price = groupPassPrice("jaguar_temple", 70, "day");
    expect(price).toBe(pearlPassPrice(Math.max(LOCATION_BY_ID.jaguar_temple!.pearlFee!, LOCATION_BY_ID.glow_lagoon!.pearlFee!), "day"));
    const r = await api("POST", "/api/pass", { locationId: "jaguar_temple", pass: "day" });
    expect(r.json.state.player.pearls).toBe(1000 - price);
    expect(r.json.state.passes.jaguar_temple).toBe(r.json.state.passes.glow_lagoon);
    // Покупка из магазина не переносит игрока, а пропуск пускает в оба места
    expect(r.json.state.player.locationId).not.toBe("jaguar_temple");
    expect((await api("POST", "/api/location", { locationId: "glow_lagoon" })).status).toBe(200);
    // Продление прибавляет срок сразу всей группе
    const r2 = await api("POST", "/api/pass", { locationId: "glow_lagoon", pass: "h4" });
    expect(r2.json.state.passes.jaguar_temple).toBe(r2.json.state.passes.glow_lagoon);
    expect(Date.parse(r2.json.state.passes.glow_lagoon) - Date.parse(r.json.state.passes.glow_lagoon)).toBeGreaterThan(3.9 * 3600_000);
    // Одиночное место за жемчуг: пропуск только на него
    expect(passGroup(LOCATION_BY_ID.fish_farm!).map((l) => l.id)).toEqual(["fish_farm"]);
    expect((await api("POST", "/api/pass", { locationId: "reed_pond", pass: "day" })).json.error).toBe("bad_location");
    await api("POST", "/api/location", { locationId: "reed_pond" });
  });

  it("a pearl location sells passes for 4 hours, a day or a week", async () => {
    const fee = LOCATION_BY_ID.fish_farm!.pearlFee!;
    const me = (await api("GET", "/api/me")).json.player;
    await pool.query("DELETE FROM pearl_passes WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET xp = 50000, pearls = 0 WHERE id = $1", [UID]);
    expect((await api("POST", "/api/location", { locationId: "fish_farm" })).json.error).toBe("pass_required");
    expect((await api("POST", "/api/location", { locationId: "fish_farm", pass: "year" })).json.error).toBe("bad_pass");
    expect((await api("POST", "/api/location", { locationId: "fish_farm", pass: "h4" })).json.error).toBe("not_enough_pearls");
    await pool.query("UPDATE players SET pearls = $2 WHERE id = $1", [UID, 1000]);
    const l1 = await api("POST", "/api/location", { locationId: "fish_farm", pass: "h4" });
    expect(l1.json.state.player.pearls).toBe(1000 - pearlPassPrice(fee, "h4"));
    expect(l1.json.state.player.coins).toBe((await api("GET", "/api/me")).json.player.coins);
    const left = (iso: string) => (Date.parse(iso) - Date.now()) / 3600_000;
    expect(left(l1.json.state.passes.fish_farm)).toBeGreaterThan(3.9);
    expect(left(l1.json.state.passes.fish_farm)).toBeLessThan(4.1);
    // С действующим пропуском вход бесплатный
    await api("POST", "/api/location", { locationId: "reed_pond" });
    expect((await api("POST", "/api/location", { locationId: "fish_farm" })).json.state.player.pearls).toBe(1000 - pearlPassPrice(fee, "h4"));
    // Покупка поверх действующего продлевает срок
    const l2 = await api("POST", "/api/location", { locationId: "fish_farm", pass: "week" });
    expect(l2.json.state.player.pearls).toBe(1000 - pearlPassPrice(fee, "h4") - pearlPassPrice(fee, "week"));
    expect(left(l2.json.state.passes.fish_farm)).toBeGreaterThan(171.9);
    expect(pearlPassPrice(fee, "day")).toBe(fee);
    // Пропуск истёк: заброс не проходит
    await pool.query("UPDATE pearl_passes SET expires_at = now() - interval '1 minute' WHERE player_id = $1", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("pass_expired");
    await api("POST", "/api/location", { locationId: "reed_pond" });
    await pool.query("DELETE FROM pearl_passes WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET xp = $2, pearls = $3 WHERE id = $1", [UID, me.xp ?? 5000, me.pearls]);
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
    // поплавочная катушка на спиннинг не встаёт
    expect((await api("POST", "/api/cast")).json.error).toBe("reel_mismatch");
    await give("reel_start");
    await api("POST", "/api/equip", { gearId: "reel_start" });
    expect((await api("POST", "/api/cast")).json.error).toBe("bait_mismatch");

    await give("lure_spinner");
    await api("POST", "/api/equip", { gearId: "lure_spinner" });
    const c = await api("POST", "/api/cast");
    expect(c.status).toBe(200);
    expect(typeof c.json.result.noBite).toBe("boolean");
    expect(c.json.state.inventory.lure_spinner).toBe(1);
    expect(c.json.result.castM).toBe(100);
    // Сила заброса задаёт дальность; мусор вместо числа считаем полной силой
    expect((await api("POST", "/api/cast", { power: 0 })).json.result.castM).toBe(20);
    expect((await api("POST", "/api/cast", { power: 0.5 })).json.result.castM).toBe(60);
    expect((await api("POST", "/api/cast", { power: "x" })).json.result.castM).toBe(100);
    expect((await api("POST", "/api/cast", { power: 7 })).json.result.castM).toBe(100);

    // Проводка: подсечка проверяется по журналу нажатий, бой начинается с дистанции поклёвки
    const lureGear = resolveLoadout(c.json.state.player.loadout);
    for (let i = 0; i < 20; i++) {
      const cc = await api("POST", "/api/cast");
      if (cc.json.result.noBite) continue;
      const roll = { noBite: false, fishId: "", weightKg: 0, biteDelayMs: cc.json.result.biteDelayMs, fightSeed: 0, castM: cc.json.result.castM };
      const rp = retrieveParams(roll, lureGear);
      const rt = new Retrieve(rp);
      const toggles: number[] = [];
      let pressed = false;
      while (!rt.state.done) { const want = rt.state.speed < (rp.lo + rp.hi) / 2; if (want !== pressed) { toggles.push(rt.state.t); pressed = want; } rt.step(pressed); }
      if (rt.state.done !== "bite") continue;
      const castId = cc.json.result.castId;
      // Слишком рано: проводка по журналу ещё не дошла до поклёвки
      expect((await api("POST", "/api/hook", { castId, retrieve: toggles.slice(0, 1) })).json.result.ok).toBe(false);
      const c2 = await api("POST", "/api/cast");
      if (c2.json.result.noBite) continue;
      const rp2 = retrieveParams({ ...roll, biteDelayMs: c2.json.result.biteDelayMs, castM: c2.json.result.castM }, lureGear);
      const rt2 = new Retrieve(rp2);
      const t2: number[] = [];
      pressed = false;
      while (!rt2.state.done) { const want = rt2.state.speed < (rp2.lo + rp2.hi) / 2; if (want !== pressed) { t2.push(rt2.state.t); pressed = want; } rt2.step(pressed); }
      if (rt2.state.done !== "bite") continue;
      await ageCast(c2.json.result.castId, rt2.state.t + 300);
      const h = await api("POST", "/api/hook", { castId: c2.json.result.castId, retrieve: t2 });
      expect(h.json.result.ok).toBe(true);
      expect(h.json.result.fight.startDistance).toBeCloseTo(rt2.state.dist, 0);
      break;
    }

    // вернули поплавочное удилище: приманка сама сменилась на подходящую
    await give("bait_worm");
    const back = await api("POST", "/api/equip", { gearId: "rod_hazel" });
    expect(GEAR_KIND(back.json.state.player.loadout.bait)).toBe("float");
    // и катушка тоже: на поплавочное встала поплавочная из рюкзака
    expect(back.json.state.player.loadout.reel).toBe("reel_simple");
  });

  it("the sea needs a sea rod", async () => {
    await pool.query("UPDATE players SET location_id = 'stone_cape', xp = 10000000 WHERE id = $1", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("water_mismatch");
    await pool.query("UPDATE players SET location_id = 'reed_pond', xp = 0 WHERE id = $1", [UID]);
  });
});

describe("break-offs and breakage", () => {
  const set = (gearId: string, qty: number) => pool.query(
    "INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = $3", [UID, gearId, qty]);
  const wear = (loadout: Loadout, locationId: string) => pool.query(
    "UPDATE players SET loadout = $2, location_id = $3, xp = 100000000, coins = 100000 WHERE id = $1", [UID, JSON.stringify(loadout), locationId]);
  it("line and hooks are bought as a spare and can be bought again; a reel only once", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await wear({ rod: "rod_hazel", reel: "reel_simple", line: "line_02", hook: "hook_small", bait: "bait_worm" }, "reed_pond");
    await set("bait_worm", 50);
    const a = await api("POST", "/api/shop/buy", { gearId: "line_025" });
    expect(a.json.state.inventory.line_025).toBe(ECON.spool);
    const b = await api("POST", "/api/shop/buy", { gearId: "line_025" });
    expect(b.json.state.inventory.line_025).toBe(ECON.spool * 2);
    await api("POST", "/api/shop/buy", { gearId: "reel_spin" });
    expect((await api("POST", "/api/shop/buy", { gearId: "reel_spin" })).json.error).toBe("already_owned");
  });

  it("a snapped line costs a piece of line and a hook; the starter kit is endless", async () => {
    // Жемчужная леска из прошлых тестов оказалась бы лучшей из оставшихся
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id = 'line_fluoro'", [UID]);
    await set("line_025", 2);
    await set("hook_mid", 1);
    await wear({ rod: "rod_hazel", reel: "reel_simple", line: "line_025", hook: "hook_mid", bait: "bait_worm" }, "reed_pond");
    const snap = async () => {
      for (let i = 0; i < 20; i++) {
        const c = await api("POST", "/api/cast");
        const castId = c.json.result.castId;
        await ageCast(castId, c.json.result.biteDelayMs + 400);
        const h = await api("POST", "/api/hook", { castId });
        if (!h.json.result.ok) continue;
        // Тянем не отпуская: леска рвётся
        const f = await api("POST", "/api/fight/finish", { castId, toggles: [0] });
        if (f.json.result.outcome === "line_broke") return f.json;
      }
      throw new Error("the line never snapped");
    };
    const first = await snap();
    expect(first.result.lost.sort()).toEqual(["hook_mid", "line_025"]);
    expect(first.state.inventory.line_025).toBe(1);
    // Крючки кончились: в руках стартовый, леска ещё есть
    expect(first.state.inventory.hook_mid).toBeUndefined();
    expect(first.state.player.loadout.hook).toBe("hook_small");
    expect(first.state.player.loadout.line).toBe("line_025");
    const second = await snap();
    expect(second.result.lost).toEqual(["line_025"]);
    expect(second.state.player.loadout.line).toBe("line_02");
    // Стартовый набор не тратится
    const third = await snap();
    expect(third.result.lost).toEqual([]);
    expect(third.state.inventory.line_02).toBe(1);
    expect(third.state.inventory.hook_small).toBe(1);
  });

  it("an abandoned fight still costs the hook and the line", async () => {
    await set("line_025", 3);
    await set("hook_mid", 3);
    await wear({ rod: "rod_hazel", reel: "reel_simple", line: "line_025", hook: "hook_mid", bait: "bait_worm" }, "reed_pond");
    for (let i = 0; i < 20; i++) {
      const c = await api("POST", "/api/cast");
      await ageCast(c.json.result.castId, c.json.result.biteDelayMs + 400);
      if ((await api("POST", "/api/hook", { castId: c.json.result.castId })).json.result.ok) break;
    }
    // Бой не доведён до конца, игрок просто забросил снова
    const next = await api("POST", "/api/cast");
    expect(next.json.state.inventory.line_025).toBe(2);
    expect(next.json.state.inventory.hook_mid).toBe(2);
  });

  it("a weak reel on a giant breaks for good, even if the fish is let go early", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    const loadout: Loadout = { rod: "sea_wolf", reel: "reel_multi", line: "line_sea800", hook: "hook_sea", bait: "lure_troll" };
    for (const id of Object.values(loadout)) await set(id, id === "hook_sea" ? 2 : 1);
    // Запасные: поплавочная старше, но на морское удилище встаёт только морская
    await set("reel_fmaster", 1);
    await set("reel_dock", 1);
    await set("boat_sea", 1);
    await wear(loadout, "open_sea");
    const loc = LOCATION_BY_ID.open_sea!, gear = resolveLoadout(loadout);
    let seed = 1;
    for (;; seed++) {
      const roll = rollCast(seed, loc, gear);
      if (!roll.noBite && fightParams(roll, loc, gear).breakAt?.what === "reel") break;
    }
    const c = await api("POST", "/api/cast");
    const castId = c.json.result.castId;
    await pool.query("UPDATE casts SET seed = $2, status = 'waiting' WHERE id = $1", [castId, seed]);
    // Приманка на море: проводка до поклёвки, подсечка с журналом нажатий
    const rp = retrieveParams(rollCast(seed, loc, gear), gear);
    const rt = new Retrieve(rp);
    const retrieve: number[] = [];
    let held = false;
    while (!rt.state.done) { const want = rt.state.speed < (rp.lo + rp.hi) / 2; if (want !== held) { retrieve.push(rt.state.t); held = want; } rt.step(held); }
    expect(rt.state.done).toBe("bite");
    await ageCast(castId, rt.state.t + 400);
    const h = await api("POST", "/api/hook", { castId, retrieve });
    expect(h.json.result.ok).toBe(true);
    expect(h.json.result.fight.breakAt.what).toBe("reel");
    // Клиент не нажимает вовсе: рыба сошла бы раньше, но поломка всё равно засчитана
    const f = await api("POST", "/api/fight/finish", { castId, toggles: [] });
    expect(f.json.result.outcome).toBe("reel_broke");
    // С приманкой отдельный крючок не участвует и не теряется
    expect(f.json.result.lost.sort()).toEqual(["lure_troll", "reel_multi"]);
    expect(f.json.state.inventory.reel_multi).toBeUndefined();
    expect(f.json.state.inventory.hook_sea).toBe(2);
    // В руках лучшая из оставшихся катушек того же вида, что удилище
    expect(f.json.state.player.loadout.reel).toBe("reel_dock");
    expect(f.json.state.player.loadout.rod).toBe("sea_wolf");
  });
});

describe("boats and rod repair", () => {
  const set = (gearId: string, qty: number) => pool.query(
    "INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = $3, broken = false", [UID, gearId, qty]);
  const coins = async () => (await api("GET", "/api/me")).json.player.coins as number;

  it("a boat location needs a boat: rent for a day or buy", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id LIKE 'boat_%'", [UID]);
    await pool.query("DELETE FROM boat_rentals WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET xp = 100000000, coins = 10000000, location_id = 'reed_pond' WHERE id = $1", [UID]);
    expect((await api("POST", "/api/location", { locationId: "mill_deep" })).json.error).toBe("boat_required");
    expect((await api("POST", "/api/location", { locationId: "open_sea" })).json.error).toBe("boat_required");

    const before = await coins();
    const r = await api("POST", "/api/boats/rent", { boatId: "boat_inflatable" });
    expect(r.json.state.rentedBoats).toEqual(["boat_inflatable"]);
    expect(r.json.state.player.coins).toBe(before - rentPrice(BOAT_BY_ID.boat_inflatable!));
    expect((await api("POST", "/api/boats/rent", { boatId: "boat_inflatable" })).json.error).toBe("already_owned");
    expect((await api("POST", "/api/location", { locationId: "mill_deep" })).status).toBe(200);
    // Надувная лодка в море не пускает
    expect((await api("POST", "/api/location", { locationId: "open_sea" })).json.error).toBe("boat_required");

    const b = await api("POST", "/api/shop/buy", { gearId: "boat_sea" });
    expect(b.json.state.inventory.boat_sea).toBe(1);
    expect((await api("POST", "/api/shop/buy", { gearId: "boat_sea" })).json.error).toBe("already_owned");
    expect((await api("POST", "/api/location", { locationId: "open_sea" })).status).toBe(200);
    // Старшая лодка заменяет младшие, а вчерашний прокат уже не действует
    await pool.query("UPDATE boat_rentals SET day = CURRENT_DATE - 1 WHERE player_id = $1", [UID]);
    expect((await api("POST", "/api/location", { locationId: "mill_deep" })).status).toBe(200);
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id = 'boat_sea'", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("boat_required");
    expect((await api("POST", "/api/boats/rent", { boatId: "nope" })).json.error).toBe("bad_boat");
  });

  it("a broken rod stays with the player and is repaired for half the price", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await set("boat_sea", 1);
    // Слабое удилище и сильная катушка: ломаться будет удилище
    const loadout: Loadout = { rod: "sea_pier", reel: "reel_narwhal", line: "line_sea800", hook: "hook_sea", bait: "bait_squid" };
    for (const id of Object.values(loadout)) await set(id, 3);
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id LIKE 'sea_%'", [UID]);
    await set("sea_pier", 1);
    await set("sea_breeze", 1);
    await pool.query("UPDATE players SET loadout = $2, location_id = 'open_sea' WHERE id = $1", [UID, JSON.stringify(loadout)]);
    const loc = LOCATION_BY_ID.open_sea!, gear = resolveLoadout(loadout);
    let seed = 1;
    for (;; seed++) {
      const roll = rollCast(seed, loc, gear);
      if (!roll.noBite && fightParams(roll, loc, gear).breakAt?.what === "rod") break;
    }
    const c = await api("POST", "/api/cast");
    const castId = c.json.result.castId;
    await pool.query("UPDATE casts SET seed = $2, status = 'waiting' WHERE id = $1", [castId, seed]);
    await ageCast(castId, rollCast(seed, loc, gear).biteDelayMs + 400);
    await api("POST", "/api/hook", { castId });
    const f = await api("POST", "/api/fight/finish", { castId, toggles: [] });
    expect(f.json.result.outcome).toBe("rod_broke");
    expect(f.json.state.broken).toEqual(["sea_pier"]);
    expect(f.json.state.inventory.sea_pier).toBeUndefined();
    // В руках другое морское удилище из рюкзака
    expect(f.json.state.player.loadout.rod).toBe("sea_breeze");
    expect((await api("POST", "/api/equip", { gearId: "sea_pier" })).json.error).toBe("not_owned");

    expect((await api("POST", "/api/shop/repair", { gearId: "sea_breeze" })).json.error).toBe("not_broken");
    expect((await api("POST", "/api/shop/repair", { gearId: "reel_spin" })).json.error).toBe("bad_gear");
    const before = await coins();
    const r = await api("POST", "/api/shop/repair", { gearId: "sea_pier" });
    expect(r.json.state.player.coins).toBe(before - repairPrice(GEAR_BY_ID.sea_pier!));
    expect(r.json.state.broken).toEqual([]);
    expect(r.json.state.inventory.sea_pier).toBe(1);
    expect((await api("POST", "/api/shop/repair", { gearId: "sea_pier" })).json.error).toBe("not_broken");
  });
});

describe("groundbait", () => {
  it("is bought in any quantity, thrown at the current location and travels with the cast", async () => {
    const tok = (await api("POST", "/api/auth", { devUserId: UID + 77, devLang: "ru" }, "")).json.token as string;
    await pool.query("UPDATE players SET coins = 1000000, xp = $2 WHERE id = $1", [UID + 77, xpForLevel(40)]);
    for (let i = 0; i < 2; i++) expect((await api("POST", "/api/shop/buy", { gearId: "chum_lakeland" }, tok)).status).toBe(200);
    expect((await api("POST", "/api/shop/buy", { gearId: "chum_highlands" }, tok)).status).toBe(200);
    // Прикормку не надевают
    expect((await api("POST", "/api/equip", { gearId: "chum_lakeland" }, tok)).status).toBe(400);
    // Чужая прикормка в этой локации бесполезна и не тратится
    const bad = await api("POST", "/api/chum", { gearId: "chum_highlands" }, tok);
    expect(bad.status).toBe(400);
    expect(bad.json.error).toBe("chum_useless");
    const used = await api("POST", "/api/chum", { gearId: "chum_lakeland" }, tok);
    expect(used.status).toBe(200);
    expect(used.json.state.inventory.chum_lakeland).toBe(1);
    expect(used.json.state.chum.id).toBe("chum_lakeland");
    expect(used.json.state.chum.locationId).toBe(used.json.state.player.locationId);
    const left = (Date.parse(used.json.state.chum.until) - Date.now()) / 3600000;
    expect(left).toBeGreaterThan(0.95);
    expect(left).toBeLessThan(1.05);
    const cast = await api("POST", "/api/cast", {}, tok);
    expect(cast.status).toBe(200);
    const row = (await pool.query("SELECT loadout FROM casts WHERE id = $1", [cast.json.result.castId])).rows[0];
    expect(row.loadout.chum).toBe("chum_lakeland");
    // Срок вышел: заброс идёт без прикормки
    await pool.query("UPDATE chums SET expires_at = now() - interval '1 minute' WHERE player_id = $1", [UID + 77]);
    const cast2 = await api("POST", "/api/cast", {}, tok);
    const row2 = (await pool.query("SELECT loadout FROM casts WHERE id = $1", [cast2.json.result.castId])).rows[0];
    expect(row2.loadout.chum).toBeUndefined();
    expect((await api("GET", "/api/me", undefined, tok)).json.chum).toBeNull();
  });
});

function GEAR_KIND(baitId: string): string {
  const g = GEAR_BY_ID[baitId]!;
  return g.slot === "bait" ? g.tackle : "";
}

describe("tonus", () => {
  const me = async () => (await api("GET", "/api/me")).json;

  it("a fight snapshots tonus, the server replays it and drains tonus by fight time and fish weight", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET xp = 0, coins = 1000, location_id = 'reed_pond', loadout = $2, tonus = 30, tonus_at = now() WHERE id = $1",
      [UID, JSON.stringify(STARTER_LOADOUT)]);
    await pool.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, 'bait_worm', 30) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 30", [UID]);
    const s0 = (await me()).player;
    expect(Math.round(s0.tonus)).toBe(30);
    expect(s0.tonusMax).toBe(100);
    let done = false;
    for (let i = 0; i < 10 && !done; i++) {
      const c = await api("POST", "/api/cast");
      const castId = c.json.result.castId;
      if (c.json.result.noBite) continue;
      await ageCast(castId, c.json.result.biteDelayMs + 400);
      const h = await api("POST", "/api/hook", { castId });
      const fp = h.json.result.fight as FightParams;
      expect(fp.vigor).toBe(0.3);
      const game = play(fp);
      await ageHook(castId, game.ms);
      const before = (await me()).player.tonus as number;
      const f = await api("POST", "/api/fight/finish", { castId, toggles: game.toggles });
      if (game.done === "landed") expect(f.json.result.outcome).toBe("landed");
      const after = f.json.state.player.tonus as number;
      expect(after).toBeLessThan(before);
      if (game.done === "landed") expect(before - after).toBeCloseTo(tonusDrain(f.json.result.weightKg, game.ms), 0);
      done = true;
    }
    expect(done).toBe(true);
  });

  it("with no tonus left you cannot cast", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET tonus = 0, tonus_at = now() WHERE id = $1", [UID]);
    expect((await api("POST", "/api/cast")).json.error).toBe("no_tonus");
  });

  it("snacks are bought by level price, kept in the bag and eaten to restore a share of the bar", async () => {
    await pool.query("UPDATE players SET xp = 0, coins = 1000, tonus = 10, tonus_at = now() WHERE id = $1", [UID]);
    await pool.query("DELETE FROM inventory WHERE player_id = $1 AND gear_id LIKE 'snack_%'", [UID]);
    const coffee = SNACK_BY_ID.snack_coffee!;
    const b = await api("POST", "/api/shop/buy", { gearId: coffee.id });
    expect(b.json.state.inventory.snack_coffee).toBe(1);
    expect(b.json.state.player.coins).toBe(1000 - snackPrice(coffee, 1));
    const e = await api("POST", "/api/eat", { snackId: coffee.id });
    expect(Math.round(e.json.result.tonus)).toBe(10 + snackRestore(coffee, 1));
    expect(e.json.state.inventory.snack_coffee).toBeUndefined();
    expect((await api("POST", "/api/eat", { snackId: coffee.id })).json.error).toBe("not_owned");
    await api("POST", "/api/shop/buy", { gearId: "snack_energy_xl" });
    await api("POST", "/api/shop/buy", { gearId: "snack_energy_xl" });
    expect((await api("POST", "/api/eat", { snackId: "snack_energy_xl" })).json.result.tonus).toBe(100);
    expect((await api("POST", "/api/eat", { snackId: "snack_energy_xl" })).json.error).toBe("tonus_full");
    expect((await api("POST", "/api/eat", { snackId: "nope" })).json.error).toBe("bad_snack");
  });

  it("the bar grows with level and refills 10% of itself an hour", async () => {
    await pool.query("UPDATE players SET xp = 0, tonus = 20, tonus_at = now() - interval '2 hours' WHERE id = $1", [UID]);
    expect(Math.round((await me()).player.tonus)).toBe(40);
    const xp = 100_000_000;
    const cap = tonusMax(levelFromXp(xp));
    expect(cap).toBeGreaterThan(150);
    await pool.query("UPDATE players SET xp = $2, tonus = 20, tonus_at = now() - interval '2 hours' WHERE id = $1", [UID, xp]);
    const p = (await me()).player;
    expect(p.tonusMax).toBe(cap);
    expect(Math.round(p.tonus)).toBe(Math.round(20 + cap * 0.2));
  });
});

describe("materials, workshop and orders", () => {
  const P = UID + 88;
  let tok = "";
  /** Кладём рыбу в садок напрямую, минуя бой */
  async function putFish(fishId: string, kg: number): Promise<number> {
    const c = (await pool.query(
      "INSERT INTO casts (player_id, location_id, loadout, seed, status) VALUES ($1, 'reed_pond', $2, 1, 'landed') RETURNING id",
      [P, JSON.stringify(STARTER_LOADOUT)]
    )).rows[0].id;
    return Number((await pool.query(
      "INSERT INTO catches (player_id, cast_id, fish_id, weight_kg, location_id) VALUES ($1, $2, $3, $4, 'reed_pond') RETURNING id",
      [P, c, fishId, kg]
    )).rows[0].id);
  }
  beforeAll(async () => {
    tok = (await api("POST", "/api/auth", { devUserId: P, devLang: "ru" }, "")).json.token as string;
    await pool.query("UPDATE players SET coins = 100000, xp = $2 WHERE id = $1", [P, xpForLevel(10)]);
  });

  it("butchering a fish gives materials and no coins", async () => {
    const id = await putFish("crucian", 0.8);
    const r = await api("POST", "/api/butcher", { catchId: id }, tok);
    expect(r.status).toBe(200);
    expect(r.json.result.materials.mat_scale).toBeGreaterThan(0);
    expect(r.json.state.inventory.mat_scale).toBe(r.json.result.materials.mat_scale);
    expect(r.json.state.keepnet).toHaveLength(0);
    expect(r.json.state.player.coins).toBe(100000);
    // Второй раз ту же рыбу не разделать
    expect((await api("POST", "/api/butcher", { catchId: id }, tok)).status).toBe(400);
  });

  it("the workshop spends materials and coins and gives the item; master groundbait is not sold", async () => {
    const r = RECIPE_BY_ID.r_chum_lakeland!;
    expect((await api("POST", "/api/craft", { recipeId: r.id }, tok)).json.error).toBe("not_enough_materials");
    for (const [mat, n] of Object.entries(r.needs)) {
      await pool.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = $3", [P, mat, n]);
    }
    const c = await api("POST", "/api/craft", { recipeId: r.id }, tok);
    expect(c.status).toBe(200);
    expect(c.json.state.inventory.chum_lakeland).toBe(1);
    expect(c.json.state.player.coins).toBe(100000 - r.coins);
    for (const mat of Object.keys(r.needs)) expect(c.json.state.inventory[mat] ?? 0).toBe(0);
    expect((await api("POST", "/api/shop/buy", { gearId: "chum_master" }, tok)).json.error).toBe("bad_gear");
    expect((await api("POST", "/api/craft", { recipeId: "nope" }, tok)).json.error).toBe("bad_recipe");
  });

  it("orders: a daily board, matching fish are delivered once for coins and a material", async () => {
    const me = (await api("GET", "/api/me", undefined, tok)).json;
    expect(me.orders).toHaveLength(3);
    const o = me.orders[0];
    expect(o.done).toBe(false);
    // Лёгкая рыба не подходит
    const light = await putFish(o.fishId, Math.max(0.01, o.minKg / 2));
    const extra = o.qty > 1 ? await Promise.all(Array.from({ length: o.qty - 1 }, () => putFish(o.fishId, o.minKg + 0.1))) : [];
    expect((await api("POST", "/api/order", { idx: o.idx, catchIds: [light, ...extra] }, tok)).json.error).toBe("order_fish");
    const good = await putFish(o.fishId, o.minKg + 0.1);
    const coins = me.player.coins;
    const d = await api("POST", "/api/order", { idx: o.idx, catchIds: [good, ...extra] }, tok);
    expect(d.status).toBe(200);
    expect(d.json.state.player.coins).toBe(coins + o.coins);
    expect(d.json.state.inventory[o.material]).toBeGreaterThan(0);
    expect(d.json.state.orders[0].done).toBe(true);
    expect(d.json.state.keepnet.map((c: { id: number }) => c.id)).toEqual([light]);
    expect((await api("POST", "/api/order", { idx: o.idx, catchIds: [light] }, tok)).json.error).toBe("order_done");
    // Доска не меняется после повышения уровня в тот же день
    await pool.query("UPDATE players SET xp = $2 WHERE id = $1", [P, xpForLevel(40)]);
    expect((await api("GET", "/api/me", undefined, tok)).json.orders.map((x: { fishId: string }) => x.fishId)).toEqual(me.orders.map((x: { fishId: string }) => x.fishId));
  });

  it("artifacts sell to the buyer and a found pass opens the locked spot", async () => {
    const give = (item: string) => pool.query(
      "INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 1) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 1", [P, item]
    );
    const before = (await api("GET", "/api/me", undefined, tok)).json.player.coins as number;
    expect((await api("POST", "/api/artifact/sell", { itemId: "art_lakeland" }, tok)).json.error).toBe("no_item");
    await give("art_lakeland");
    const s = await api("POST", "/api/artifact/sell", { itemId: "art_lakeland" }, tok);
    expect(s.status).toBe(200);
    expect(s.json.state.player.coins).toBe(before + artifactPrice("art_lakeland"));
    expect(s.json.state.inventory.art_lakeland).toBeUndefined();
    expect((await api("POST", "/api/artifact/sell", { itemId: "ticket_lakeland" }, tok)).json.error).toBe("bad_item");

    await give("ticket_lakeland");
    const u = await api("POST", "/api/ticket", { itemId: "ticket_lakeland" }, tok);
    expect(u.status).toBe(200);
    expect(u.json.state.passes.fish_farm).toBeTruthy();
    const left = new Date(u.json.state.passes.fish_farm).getTime() - Date.now();
    expect(left).toBeGreaterThan(3.9 * 3600_000);
    expect(left).toBeLessThan(4.1 * 3600_000);
    expect((await api("POST", "/api/ticket", { itemId: "ticket_lakeland" }, tok)).json.error).toBe("no_item");
  });
});

describe("karma", () => {
  const me = async () => (await api("GET", "/api/me")).json;
  /** Рыба в садке, будто пойманная своим забросом */
  const ins = async (fish: string, kg: number) => {
    const c = (await pool.query("INSERT INTO casts (player_id, location_id, loadout, seed, status) VALUES ($1, 'reed_pond', $2, 1, 'landed') RETURNING id",
      [UID, JSON.stringify(STARTER_LOADOUT)])).rows[0].id;
    return Number((await pool.query("INSERT INTO catches (player_id, cast_id, fish_id, weight_kg, location_id) VALUES ($1, $2, $3, $4, 'reed_pond') RETURNING id",
      [UID, c, fish, kg])).rows[0].id);
  };

  it("releasing a caught fish adds karma by rarity and weight, once", async () => {
    await pool.query("UPDATE players SET karma = 0, karma_at = now() WHERE id = $1", [UID]);
    const tenchKg = (FISH_BY_ID.tench!.minKg + FISH_BY_ID.tench!.maxKg) / 2;
    const id = await ins("tench", tenchKg);
    const r = await api("POST", "/api/release", { catchId: id });
    expect(r.json.result.released).toBe(1);
    expect(r.json.result.karmaGain).toBeCloseTo(karmaForRelease(FISH_BY_ID.tench!, tenchKg), 1);
    expect(r.json.state.player.karma).toBeCloseTo(r.json.result.karmaGain, 1);
    expect(r.json.state.player.karmaMax).toBe(KARMA.max);
    // Повторно ту же рыбу не выпустить
    const again = await api("POST", "/api/release", { catchId: id });
    expect(again.json.result.released).toBe(0);
    expect(again.json.result.karmaGain).toBe(0);
  });

  it("karma fades by the hour and caps at the bar", async () => {
    await pool.query("UPDATE players SET karma = 50, karma_at = now() - interval '2 hours' WHERE id = $1", [UID]);
    expect(Math.round((await me()).player.karma)).toBe(50 - 2 * KARMA.decayPerHour);
    await pool.query("UPDATE players SET karma = 99.9, karma_at = now() WHERE id = $1", [UID]);
    const id = await ins("tench", 2);
    expect((await api("POST", "/api/release", { catchId: id })).json.state.player.karma).toBe(KARMA.max);
  });

  it("each cast stores the luck it was thrown with and burns a little karma", async () => {
    await pool.query("UPDATE casts SET status = 'lost' WHERE player_id = $1", [UID]);
    await pool.query("UPDATE players SET xp = 0, location_id = 'reed_pond', loadout = $2, tonus = 100, tonus_at = now(), karma = 60, karma_at = now() WHERE id = $1",
      [UID, JSON.stringify(STARTER_LOADOUT)]);
    await pool.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, 'bait_worm', 30) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 30", [UID]);
    const c = await api("POST", "/api/cast");
    const row = (await pool.query("SELECT luck FROM casts WHERE id = $1", [c.json.result.castId])).rows[0];
    expect(row.luck).toBe(60);
    expect(c.json.state.player.karma).toBeCloseTo(60 - KARMA.burnPerCast, 1);
  });
});

describe("buildings", () => {
  const P = UID + 77;
  let tok = "";
  const me = async () => (await api("GET", "/api/me", undefined, tok)).json;
  /** Забросы и рыба за вчера, будто игрок отработал смену */
  async function workYesterday(casts: number, fish = 0) {
    for (let i = 0; i < casts; i++) {
      const c = (await pool.query(
        "INSERT INTO casts (player_id, location_id, loadout, seed, status, created_at) VALUES ($1, 'reed_pond', $2, 1, 'landed', now() - interval '1 day') RETURNING id",
        [P, JSON.stringify(STARTER_LOADOUT)]
      )).rows[0].id;
      if (i < fish) {
        await pool.query(
          "INSERT INTO catches (player_id, cast_id, fish_id, weight_kg, location_id, caught_at, sold_at, sold_price) VALUES ($1, $2, 'crucian', 1, 'reed_pond', now() - interval '1 day', now(), 0)",
          [P, c]
        );
      }
    }
  }
  /** Сдвинуть расчёт фонда назад, чтобы следующий запрос посчитал вчерашний день */
  const rewind = (balance: number, inflow: number) => pool.query(
    "UPDATE econ_fund SET balance = $1, inflow = $2, last_day = CURRENT_DATE - 2, last_k = 1 WHERE id = 1; ", [balance, inflow]
  ).then(() => pool.query("DELETE FROM fund_days WHERE day >= CURRENT_DATE - 1"))
    // Постройки, поставленные сегодня, за вчера не платят: считаем, что они стоят с позавчера
    .then(() => pool.query("UPDATE buildings SET built_at = now() - interval '2 days' WHERE player_id = $1", [P]));

  beforeAll(async () => {
    await pool.query("DELETE FROM buildings");
    await pool.query("UPDATE econ_fund SET balance = 90000, inflow = 3000, last_day = CURRENT_DATE - 1, last_k = 1 WHERE id = 1");
    tok = (await api("POST", "/api/auth", { devUserId: P, devLang: "ru" }, "")).json.token as string;
    await pool.query("UPDATE players SET pearls = 1000, coins = 1000000, xp = $2 WHERE id = $1", [P, xpForLevel(10)]);
  });

  it("builds within level, limit and wallet", async () => {
    const a = await api("POST", "/api/build", { buildingId: "b_bait_stall" }, tok);
    expect(a.status).toBe(200);
    expect(a.json.state.player.pearls).toBe(800);
    expect(a.json.state.buildings.list).toHaveLength(1);
    expect((await api("POST", "/api/build", { buildingId: "b_bait_stall" }, tok)).status).toBe(200);
    expect((await api("POST", "/api/build", { buildingId: "b_bait_stall" }, tok)).json.error).toBe("building_limit");
    expect((await api("POST", "/api/build", { buildingId: "b_tackle_shop" }, tok)).json.error).toBe("level_too_low");
    expect((await api("POST", "/api/build", { buildingId: "nope" }, tok)).json.error).toBe("bad_building");
  });

  it("pays only for days with a finished shift, and collects whole pearls", async () => {
    await rewind(90000, 3000);
    await workYesterday(10);
    let s = await me();
    // 10 забросов из 20: смена не отработана
    expect(s.buildings.list.every((b: { pending: number }) => b.pending === 0)).toBe(true);

    await workYesterday(10);
    await rewind(90000, 3000);
    s = await me();
    expect(s.buildings.k).toBe(1);
    expect(s.buildings.list.map((b: { pending: number }) => b.pending)).toEqual([3.3, 3.3]);
    const pearls = s.player.pearls;
    const c = await api("POST", "/api/build/collect", {}, tok);
    expect(c.json.result.pearls).toBe(6);
    expect(c.json.state.player.pearls).toBe(pearls + 6);
    expect(c.json.state.buildings.list.map((b: { pending: number }) => b.pending)).toEqual([0.3, 0.3]);
  });

  it("an empty fund pays everyone the same share and closes issuance", async () => {
    await rewind(0, 3.3);
    const s = await me();
    // В фонде только дневное поступление 3.3 на обещанные 6.6: K = 0.5
    expect(s.buildings.k).toBe(0.5);
    expect(s.buildings.list.map((b: { pending: number }) => b.pending)).toEqual([1.9, 1.9]);
    expect(s.buildings.open.pearls).toBe(false);
    expect((await api("POST", "/api/build", { buildingId: "b_smokehouse" }, tok)).json.error).toBe("issue_closed");
  });

  it("upgrades with pearls, materials and player level", async () => {
    await pool.query("UPDATE econ_fund SET balance = 90000, inflow = 3000, last_day = CURRENT_DATE - 1, last_k = 1 WHERE id = 1");
    const row = (await me()).buildings.list[0].id as number;
    expect((await api("POST", "/api/build/upgrade", { id: row }, tok)).json.error).toBe("not_enough_materials");
    for (const m of ["mat_bloodworm", "mat_reed"]) {
      await pool.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 3) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = 3", [P, m]);
    }
    const u = await api("POST", "/api/build/upgrade", { id: row }, tok);
    expect(u.status).toBe(200);
    expect(u.json.state.buildings.list[0].level).toBe(2);
    expect(u.json.state.inventory.mat_reed ?? 0).toBe(0);
  });

  it("admin can set the fund", async () => {
    expect((await api("POST", "/api/admin/fund", { inflow: 5000 }, tok)).status).toBe(403);
  });
});

describe("market", () => {
  const S = UID + 61, B = UID + 62;
  let ts = "", tb = "";
  const give = (p: number, item: string, qty: number) => pool.query(
    "INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, $3) ON CONFLICT (player_id, gear_id) DO UPDATE SET qty = $3", [p, item, qty]
  );
  beforeAll(async () => {
    await pool.query("DELETE FROM market_sales; DELETE FROM market_lots");
    ts = (await api("POST", "/api/auth", { devUserId: S, devLang: "ru" }, "")).json.token as string;
    tb = (await api("POST", "/api/auth", { devUserId: B, devLang: "ru" }, "")).json.token as string;
    await pool.query("UPDATE players SET coins = 10000, xp = $2 WHERE id = ANY($1::bigint[])", [[S, B], xpForLevel(12)]);
  });

  it("lists only tradeable items the seller has, from level 10", async () => {
    await give(S, "mat_amber", 5);
    expect((await api("POST", "/api/market/list", { itemId: "rod_start", qty: 1, price: 10 }, ts)).json.error).toBe("bad_item");
    expect((await api("POST", "/api/market/list", { itemId: "mat_amber", qty: 6, price: 10 }, ts)).json.error).toBe("no_item");
    expect((await api("POST", "/api/market/list", { itemId: "mat_amber", qty: 2, price: 0 }, ts)).json.error).toBe("bad_price");
    const r = await api("POST", "/api/market/list", { itemId: "mat_amber", qty: 3, price: 100 }, ts);
    expect(r.status).toBe(200);
    expect(r.json.state.inventory.mat_amber).toBe(2);
    expect(r.json.state.lots).toHaveLength(1);
    await pool.query("UPDATE players SET xp = 0 WHERE id = $1", [B]);
    await give(B, "mat_amber", 1);
    expect((await api("POST", "/api/market/list", { itemId: "mat_amber", qty: 1, price: 100 }, tb)).json.error).toBe("level_too_low");
    await pool.query("UPDATE players SET xp = $2 WHERE id = $1", [B, xpForLevel(12)]);
  });

  it("buying moves coins minus the fee and the items", async () => {
    const ov = (await api("GET", "/api/market", undefined, tb)).json;
    expect(ov.find((x: { itemId: string }) => x.itemId === "mat_amber")).toMatchObject({ minPrice: 100, qty: 3 });
    const lots = (await api("GET", "/api/market/lots?item=mat_amber", undefined, tb)).json.lots;
    const lot = lots[0];
    expect((await api("POST", "/api/market/buy", { lotId: lot.id, qty: 1 }, ts)).json.error).toBe("own_lot");
    expect((await api("POST", "/api/market/buy", { lotId: lot.id, qty: 4 }, tb)).json.error).toBe("bad_qty");
    const b = await api("POST", "/api/market/buy", { lotId: lot.id, qty: 2 }, tb);
    expect(b.status).toBe(200);
    expect(b.json.state.player.coins).toBe(10000 - 200);
    expect(b.json.state.inventory.mat_amber).toBe(3);
    const s = (await api("GET", "/api/me", undefined, ts)).json;
    expect(s.player.coins).toBe(10000 + 190);
    expect(s.lots[0].left).toBe(1);
  });

  it("cancel returns what is left; expired lots come back by themselves", async () => {
    const lotId = (await api("GET", "/api/me", undefined, ts)).json.lots[0].id;
    const c = await api("POST", "/api/market/cancel", { lotId }, ts);
    expect(c.json.result.returned).toBe(1);
    expect(c.json.state.inventory.mat_amber).toBe(3);
    expect(c.json.state.lots).toHaveLength(0);
    await api("POST", "/api/market/list", { itemId: "mat_amber", qty: 2, price: 120 }, ts);
    await pool.query("UPDATE market_lots SET expires_at = now() - interval '1 minute' WHERE seller_id = $1 AND closed_at IS NULL", [S]);
    const s = (await api("GET", "/api/me", undefined, ts)).json;
    expect(s.lots).toHaveLength(0);
    expect(s.inventory.mat_amber).toBe(3);
  });

  it("after a few sales the price must stay near the average", async () => {
    await give(S, "mat_reed", 50);
    for (let i = 0; i < 5; i++) {
      const id = (await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 1, price: 50 }, ts)).json.result.lotId;
      expect((await api("POST", "/api/market/buy", { lotId: id, qty: 1 }, tb)).status).toBe(200);
    }
    expect((await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 1, price: 5000 }, ts)).json.error).toBe("bad_price");
    expect((await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 1, price: 5 }, ts)).json.error).toBe("bad_price");
    expect((await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 1, price: 200 }, ts)).status).toBe(200);
  });

  it("pearl lots move pearls, keep their own average and ignore the coin one", async () => {
    await pool.query("UPDATE players SET pearls = 100 WHERE id = ANY($1::bigint[])", [[S, B]]);
    expect((await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 1, price: 3, currency: "gems" }, ts)).json.error).toBe("bad_currency");
    // У тростника средняя в монетах 50, но в жемчуге сделок ещё не было: цена свободная
    const r = await api("POST", "/api/market/list", { itemId: "mat_reed", qty: 4, price: 5, currency: "pearls" }, ts);
    expect(r.status).toBe(200);
    expect(r.json.state.lots.find((l: { id: number }) => l.id === r.json.result.lotId).currency).toBe("pearls");
    const ov = (await api("GET", "/api/market", undefined, tb)).json;
    expect(ov.filter((x: { itemId: string }) => x.itemId === "mat_reed").map((x: { currency: string }) => x.currency).sort()).toEqual(["coins", "pearls"]);
    const data = (await api("GET", "/api/market/lots?item=mat_reed", undefined, tb)).json;
    expect(data.ref).toEqual({ coins: 50, pearls: null });
    expect((await api("POST", "/api/market/buy", { lotId: r.json.result.lotId, qty: 3 }, tb)).json.state.player.pearls).toBe(100 - 15);
    const s = (await api("GET", "/api/me", undefined, ts)).json;
    expect(s.player.pearls).toBe(100 + 14);
    await pool.query("UPDATE players SET pearls = 2 WHERE id = $1", [B]);
    expect((await api("POST", "/api/market/buy", { lotId: r.json.result.lotId, qty: 1 }, tb)).json.error).toBe("not_enough_pearls");
  });
});

describe("pearl purchases for Stars", () => {
  const P = UID + 71;
  let tp = "";
  beforeAll(async () => {
    tp = (await api("POST", "/api/auth", { devUserId: P, devLang: "ru" }, "")).json.token as string;
    await pool.query("DELETE FROM star_payments WHERE player_id = $1", [P]);
    await pool.query("UPDATE players SET pearls = 0, pearls_bought = 0 WHERE id = $1", [P]);
  });

  it("an invoice needs a known pack and a running bot", async () => {
    expect((await api("POST", "/api/pearls/invoice", { packId: "nope" }, tp)).json.error).toBe("bad_pack");
    expect((await api("POST", "/api/pearls/invoice", { packId: "pp_250" }, tp)).json.error).toBe("payments_off");
    const seen: { payload: string; stars: number }[] = [];
    payments.setInvoiceMaker(async (o) => { seen.push(o); return "https://t.me/$invoice"; });
    expect((await api("POST", "/api/pearls/invoice", { packId: "pp_250" }, tp)).json.url).toBe("https://t.me/$invoice");
    expect(seen[0]).toMatchObject({ payload: invoicePayload("pp_250", P), stars: 250 });
    payments.setInvoiceMaker(null);
  });

  it("a custom amount is invoiced 1 to 1 within the limits", async () => {
    const seen: { payload: string; stars: number }[] = [];
    payments.setInvoiceMaker(async (o) => { seen.push(o); return "https://t.me/$custom"; });
    for (const bad of [0, -5, 10001, 1.5, "77"]) expect((await api("POST", "/api/pearls/invoice", { stars: bad }, tp)).json.error).toBe("bad_amount");
    expect((await api("POST", "/api/pearls/invoice", { stars: 77 }, tp)).json.url).toBe("https://t.me/$custom");
    expect(seen[0]).toMatchObject({ payload: invoicePayload("c77", P), stars: 77 });
    payments.setInvoiceMaker(null);
    const payload = invoicePayload("c77", P);
    expect(await tx((db) => payments.preCheckout(db, P, "XTR", 77, payload))).toBe(true);
    expect(await tx((db) => payments.preCheckout(db, P, "XTR", 78, payload))).toBe(false);
    const before = Number((await pool.query("SELECT pearls FROM players WHERE id = $1", [P])).rows[0].pearls);
    expect((await tx((db) => payments.creditPayment(db, P, "XTR", 77, payload, "charge-c77"))).credited).toBe(77);
    expect(Number((await pool.query("SELECT pearls FROM players WHERE id = $1", [P])).rows[0].pearls)).toBe(before + 77);
    await pool.query("UPDATE players SET pearls = 0, pearls_bought = 0 WHERE id = $1", [P]);
  });

  it("a paid invoice credits pearls once and tops up the fund", async () => {
    const payload = invoicePayload("pp_250", P);
    expect(await tx((db) => payments.preCheckout(db, P, "XTR", 250, payload))).toBe(true);
    expect(await tx((db) => payments.preCheckout(db, P, "XTR", 100, payload))).toBe(false);
    expect(await tx((db) => payments.preCheckout(db, P + 1000, "XTR", 250, invoicePayload("pp_250", P + 1000)))).toBe(false);
    const fund = async () => Number((await pool.query("SELECT balance FROM econ_fund WHERE id = 1")).rows[0].balance);
    const before = await fund();
    expect((await tx((db) => payments.creditPayment(db, P, "XTR", 250, payload, "charge-1"))).credited).toBe(265);
    expect((await tx((db) => payments.creditPayment(db, P, "XTR", 250, payload, "charge-1"))).credited).toBe(0);
    const s = (await api("GET", "/api/me", undefined, tp)).json;
    expect(s.player.pearls).toBe(265);
    expect(Number((await pool.query("SELECT pearls_bought FROM players WHERE id = $1", [P])).rows[0].pearls_bought)).toBe(265);
    expect(await fund()).toBe(before + 66);
    await expect(tx((db) => payments.creditPayment(db, P, "XTR", 1, payload, "charge-2"))).rejects.toThrow();
  });
});
