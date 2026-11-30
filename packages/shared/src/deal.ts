import { GEAR } from "./data/gear";
import { rng } from "./rng";
import { utcDay } from "./hotfish";
import type { Gear } from "./types";

/**
 * Акция дня в магазине: одна снасть за жемчуг со скидкой 20–40%.
 * Для каждого игрока своя: выбирается из снастей за жемчуг, доступных ему по уровню, и меняется раз в сутки (UTC).
 * Считается только от даты, id игрока и уровня, поэтому клиент и сервер видят одно и то же без базы.
 */
export const DEAL = { minPct: 20, maxPct: 40, stepPct: 5 } as const;

export interface Deal { gear: Gear; pct: number; price: number; until: number }

export function dailyDeal(playerId: number, level: number, now: number = Date.now()): Deal | null {
  const pool = GEAR.filter((g) => g.premium && g.price > 0 && g.minLevel <= level && !(g.slot === "chum" && g.craftOnly))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return null;
  const day = utcDay(now);
  const r = rng((day * 2654435761) ^ (playerId * 40503) ^ 0x5eed);
  const gear = pool[Math.floor(r() * pool.length)]!;
  const steps = (DEAL.maxPct - DEAL.minPct) / DEAL.stepPct + 1;
  const pct = DEAL.minPct + Math.floor(r() * steps) * DEAL.stepPct;
  return { gear, pct, price: Math.max(1, Math.round(gear.price * (1 - pct / 100))), until: (day + 1) * 86_400_000 };
}

/** Цена снасти для игрока сегодня: со скидкой, если это его акция дня */
export function gearPriceFor(g: Gear, playerId: number, level: number, now: number = Date.now()): number {
  const d = g.premium ? dailyDeal(playerId, level, now) : null;
  return d && d.gear.id === g.id ? d.price : g.price;
}
