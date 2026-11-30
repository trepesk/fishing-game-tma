import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { signSession, verifyInitData, verifySession, type TgUser } from "./auth";
import { config } from "./config";
import { pool, tx } from "./db";
import * as game from "./game";
import * as tournaments from "./tournaments";
import * as buildings from "./buildings";
import * as market from "./market";
import * as quests from "./quests";
import * as payments from "./payments";

function userId(req: FastifyRequest): number {
  const h = req.headers.authorization ?? "";
  const id = h.startsWith("Bearer ") ? verifySession(h.slice(7), config.sessionSecret) : null;
  if (id === null) throw new game.GameError("unauthorized", 401);
  return id;
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? "info" }, bodyLimit: 64 * 1024 });
  await app.register(cors, { origin: true });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof game.GameError) return reply.status(err.status).send({ error: err.code });
    if ((err as { validation?: unknown }).validation || (err as { statusCode?: number }).statusCode === 400) return reply.status(400).send({ error: "bad_request" });
    app.log.error(err);
    return reply.status(500).send({ error: "internal" });
  });

  app.get("/api/health", async () => ({ ok: true }));

  app.post("/api/auth", async (req) => {
    const body = (req.body ?? {}) as { initData?: unknown; devUserId?: unknown; devLang?: unknown };
    let user: TgUser | null = null;
    if (typeof body.initData === "string" && body.initData && config.botToken) {
      user = verifyInitData(body.initData, config.botToken);
    } else if (config.devAuth && Number.isSafeInteger(body.devUserId)) {
      user = { id: body.devUserId as number, first_name: "Dev", language_code: typeof body.devLang === "string" ? body.devLang : "ru" };
    }
    if (!user) throw new game.GameError("unauthorized", 401);
    const u = user;
    await tx((db) => game.upsertPlayer(db, u));
    return { token: signSession(u.id, config.sessionSecret), state: await tx((db) => game.getState(db, u.id)) };
  });

  app.get("/api/me", async (req) => { const id = userId(req); return tx((db) => game.getState(db, id)); });
  app.post("/api/pearls/invoice", async (req) => {
    const id = userId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    return tx((db) => payments.createInvoice(db, id, body.packId, body.stars));
  });
  app.get("/api/market", async (req) => { userId(req); return tx((db) => market.overview(db)); });
  app.get("/api/market/lots", async (req) => {
    const id = userId(req);
    return tx((db) => market.lotsOf(db, id, (req.query as Record<string, unknown>).item));
  });

  const withState = <T>(fn: (db: Parameters<Parameters<typeof tx>[0]>[0], id: number, body: Record<string, unknown>) => Promise<T>) =>
    async (req: FastifyRequest) => {
      const id = userId(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      return tx(async (db) => {
        const result = await fn(db, id, body);
        return { result, state: await game.getState(db, id) };
      });
    };

  app.post("/api/lang", withState((db, id, b) => game.setLang(db, id, b.lang)));
  app.post("/api/location", withState((db, id, b) => game.setLocation(db, id, b.locationId, b.pass)));
  app.post("/api/pass", withState((db, id, b) => game.buyPass(db, id, b.locationId, b.pass)));
  app.post("/api/chum", withState((db, id, b) => game.useChum(db, id, b.gearId)));
  app.post("/api/equip", withState((db, id, b) => game.equip(db, id, b.gearId)));
  app.post("/api/shop/buy", withState((db, id, b) => game.buy(db, id, b.gearId)));
  app.post("/api/eat", withState((db, id, b) => game.eat(db, id, b.snackId)));
  app.post("/api/shop/repair", withState((db, id, b) => game.repair(db, id, b.gearId)));
  app.post("/api/boats/rent", withState((db, id, b) => game.rentBoat(db, id, b.boatId)));
  app.post("/api/sell", withState((db, id, b) => game.sell(db, id, b.catchIds)));
  app.post("/api/release", withState((db, id, b) => game.release(db, id, b.catchId)));
  app.post("/api/butcher", withState((db, id, b) => game.butcher(db, id, b.catchId)));
  app.post("/api/craft", withState((db, id, b) => game.craft(db, id, b.recipeId)));
  app.post("/api/artifact/sell", withState((db, id, b) => game.sellArtifact(db, id, b.itemId)));
  app.post("/api/ticket", withState((db, id, b) => game.useTicket(db, id, b.itemId)));
  app.post("/api/build", withState((db, id, b) => buildings.build(db, id, b.buildingId)));
  app.post("/api/build/upgrade", withState((db, id, b) => buildings.upgrade(db, id, b.id)));
  app.post("/api/build/collect", withState((db, id) => buildings.collect(db, id)));
  app.post("/api/market/list", withState((db, id, b) => market.list(db, id, b.itemId, b.qty, b.price, b.currency)));
  app.post("/api/market/cancel", withState((db, id, b) => market.cancel(db, id, b.lotId)));
  app.post("/api/market/buy", withState((db, id, b) => market.buy(db, id, b.lotId, b.qty)));
  app.post("/api/order", withState((db, id, b) => game.deliverOrder(db, id, b.idx, b.catchIds)));
  app.post("/api/quests/claim", withState((db, id, b) => quests.claimQuest(db, id, b.questId, game.trophiesOf)));
  app.post("/api/cast", withState((db, id, b) => game.cast(db, id, b.tournamentId, b.power)));
  app.post("/api/hook", withState((db, id, b) => game.hook(db, id, b.castId, b.retrieve)));
  app.post("/api/fight/finish", withState((db, id, b) => game.finishFight(db, id, b.castId, b.toggles)));

  app.get("/api/tournaments", async (req) => { const id = userId(req); return tx((db) => tournaments.listTournaments(db, id)); });
  app.post("/api/tournaments/join", withState((db, id, b) => tournaments.joinTournament(db, id, b.tournamentId)));
  app.post("/api/admin/fund", withState((db, id, b) => buildings.adminFund(db, id, b)));
  app.post("/api/admin/tournaments", withState((db, id, b) => tournaments.createTournament(db, id, b)));

  // В продакшене сервер сам раздаёт собранный клиент
  const webDist = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "dist");
  if (existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) return reply.status(404).send({ error: "not_found" });
      return reply.sendFile("index.html");
    });
  }

  app.addHook("onClose", async () => { await pool.end(); });
  return app;
}
