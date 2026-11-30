import type { FightParams, Lang, Loadout, Order, QuestReward, Text, Treasure, TournamentRules } from "@bite/shared";
import { inTelegram, tg } from "./telegram";

export type Cur = "coins" | "pearls";
export interface MarketItem { itemId: string; currency: Cur; minPrice: number; qty: number; lots: number; ref: number | null }
export interface MarketLot { id: number; left: number; price: number; currency: Cur; mine: boolean }
export type MarketRefs = Record<Cur, number | null>;
export interface CatchItem { id: number; fishId: string; weightKg: number; locationId: string }
export interface Trophy { kg: number; locationId: string; count: number; baits: string[]; locations: string[] }
export interface GameState {
  player: {
    id: number; firstName: string; lang: Lang; coins: number; pearls: number;
    xp: number; level: number; xpLevelStart: number; xpNextLevel: number;
    loadout: Loadout; locationId: string;
    /** Тонус на момент ответа сервера и ёмкость шкалы на уровне; дальше сам растёт на 10% шкалы в час */
    tonus: number; tonusMax: number;
    /** Карма на момент ответа сервера и размер шкалы; дальше сама тает */
    karma: number; karmaMax: number;
  };
  inventory: Record<string, number>;
  /** Свои лоты на рынке */
  lots: { id: number; itemId: string; qty: number; left: number; price: number; currency: Cur; expiresAt: string }[];
  /** Постройки игрока, его активность сегодня (для смен) и состояние фонда */
  buildings: {
    list: { id: number; buildingId: string; level: number; pending: number }[];
    today: { casts: number; fish: number; kg: number; sea: number };
    k: number;
    open: { pearls: boolean; coins: boolean };
  };
  keepnet: CatchItem[];
  permits: string[];
  /** Действующие пропуски на платные локации: до какого времени (ISO) */
  passes: Record<string, string>;
  soldToday: Record<string, number>;
  /** Трофеи: рекорд по каждому пойманному виду, на что и где он уже попадался */
  trophies: Record<string, Trophy>;
  /** Прикормка, которая действует сейчас: что, где и до какого времени */
  chum: { id: string; locationId: string; until: string } | null;
  /** Сломанные удилища, которые можно починить */
  broken: string[];
  /** Лодки, взятые напрокат на сегодня */
  rentedBoats: string[];
  /** Доска заказов на сегодня */
  orders: (Order & { done: boolean })[];
  /** Задания: прогресс видимых и ещё не закрытых, и за какие награда уже получена */
  quests: { progress: Record<string, number>; claimed: string[] };
}

export interface TournamentEntry { playerId: number; name: string; score: number; fishCount: number; rank: number; prizeCoins: number; prizePearls: number; bestFishId: string | null }
export interface TournamentInfo {
  id: number; title: Text; rules: TournamentRules; startsAt: string; endsAt: string;
  entrants: number; top: TournamentEntry[]; me: TournamentEntry | null;
  /** Ждём минимум участников (rules.minPlayers); cancelled: не набрались, взносы вернули */
  registration: boolean; cancelled: boolean;
}
export interface TournamentList { now: string; tournaments: TournamentInfo[] }

export class ApiError extends Error {
  constructor(public code: string) { super(code); }
}

let token = "";

async function call<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {})
  });
  const json = await res.json().catch(() => ({ error: "network" }));
  if (!res.ok) throw new ApiError(json.error ?? "internal");
  return json as T;
}

type R<T> = { result: T; state: GameState };

/** В браузере вне Telegram входим тестовым игроком (работает только при DEV_AUTH=1 на сервере) */
function devUserId(): number {
  const q = Number(new URLSearchParams(location.search).get("dev"));
  return Number.isSafeInteger(q) && q > 0 ? q : 1;
}

export const api = {
  async auth(): Promise<GameState> {
    const body = inTelegram ? { initData: tg!.initData } : { devUserId: devUserId(), devLang: navigator.language };
    const res = await call<{ token: string; state: GameState }>("/auth", body);
    token = res.token;
    return res.state;
  },
  lang: (lang: Lang) => call<R<null>>("/lang", { lang }),
  location: (locationId: string, pass?: string) => call<R<null>>("/location", { locationId, pass }),
  buyPass: (locationId: string, pass: string) => call<R<null>>("/pass", { locationId, pass }),
  equip: (gearId: string) => call<R<null>>("/equip", { gearId }),
  buy: (gearId: string) => call<R<null>>("/shop/buy", { gearId }),
  eat: (snackId: string) => call<R<{ tonus: number }>>("/eat", { snackId }),
  repair: (gearId: string) => call<R<null>>("/shop/repair", { gearId }),
  rentBoat: (boatId: string) => call<R<null>>("/boats/rent", { boatId }),
  sell: (catchIds: number[] | "all") => call<R<{ sold: number; coins: number }>>("/sell", { catchIds }),
  claimQuest: (questId: string) => call<R<{ reward: QuestReward }>>("/quests/claim", { questId }),
  useChum: (gearId: string) => call<R<null>>("/chum", { gearId }),
  release: (catchId: number) => call<R<{ released: number; karmaGain: number; karma: number }>>("/release", { catchId }),
  butcher: (catchId: number) => call<R<{ materials: Record<string, number> }>>("/butcher", { catchId }),
  craft: (recipeId: string) => call<R<{ out: string; qty: number }>>("/craft", { recipeId }),
  sellArtifact: (itemId: string) => call<R<{ coins: number }>>("/artifact/sell", { itemId }),
  useTicket: (itemId: string) => call<R<{ locationId: string }>>("/ticket", { itemId }),
  build: (buildingId: string) => call<R<{ id: number }>>("/build", { buildingId }),
  upgradeBuilding: (id: number) => call<R<{ level: number }>>("/build/upgrade", { id }),
  collect: () => call<R<{ pearls: number }>>("/build/collect", {}),
  me: () => call<GameState>("/me", undefined, "GET"),
  pearlInvoice: (buy: { packId: string } | { stars: number }) => call<{ url: string }>("/pearls/invoice", buy),
  market: () => call<MarketItem[]>("/market", undefined, "GET"),
  marketLots: (itemId: string) => call<{ itemId: string; lots: MarketLot[]; ref: MarketRefs }>(`/market/lots?item=${encodeURIComponent(itemId)}`, undefined, "GET"),
  marketList: (itemId: string, qty: number, price: number, currency: Cur) => call<R<{ lotId: number }>>("/market/list", { itemId, qty, price, currency }),
  marketCancel: (lotId: number) => call<R<{ returned: number }>>("/market/cancel", { lotId }),
  marketBuy: (lotId: number, qty: number) => call<R<{ itemId: string; qty: number; paid: number; currency: Cur }>>("/market/buy", { lotId, qty }),
  deliver: (idx: number, catchIds: number[]) => call<R<{ coins: number; material: string }>>("/order", { idx, catchIds }),
  cast: (tournamentId?: number, power?: number) => call<R<{ castId: string; biteDelayMs: number; noBite: boolean; hookWindowMs: number; castM?: number }>>("/cast", { tournamentId, power }),
  tournaments: () => call<TournamentList>("/tournaments", undefined, "GET"),
  joinTournament: (tournamentId: number) => call<R<null>>("/tournaments/join", { tournamentId }),
  hook: (castId: string, retrieve?: number[]) => call<R<{ ok: true; fight: FightParams } | { ok: false; reason: "too_early" | "missed" }>>("/hook", { castId, retrieve }),
  finish: (castId: string, toggles: number[]) =>
    call<R<{ outcome: "landed"; fishId: string; weightKg: number; xp: number; levelUp: boolean; released: boolean; catchId: number; price: number; found: string | null; treasure: Treasure | null; tournament?: { counted: boolean; score: number } } | { outcome: "line_broke" | "escaped" | "timeout" | "rejected" | "reel_broke" | "rod_broke"; lost?: string[] }>>(
      "/fight/finish", { castId, toggles })
};
