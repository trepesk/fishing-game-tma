import { FISH } from "./data/fish";
import { rng } from "./rng";

/**
 * «Дороже всего сегодня»: каждые сутки (по UTC) три случайные рыбы продаются дороже на 10–30%.
 * Легендарные и эпические (редкость 4 и 5) в розыгрыш не попадают.
 * Выбор зависит только от даты, поэтому клиент и сервер получают один и тот же список без базы.
 */
export const HOT_FISH = { count: 3, minPct: 10, maxPct: 30, maxRarity: 3 } as const;

export interface HotFish { fishId: string; pct: number }

const DAY_MS = 86_400_000;
const cache = new Map<number, HotFish[]>();

/** Номер суток UTC от 1970-01-01 */
export const utcDay = (now: number): number => Math.floor(now / DAY_MS);

export function hotFishOfDay(now: number = Date.now()): HotFish[] {
  const day = utcDay(now);
  const hit = cache.get(day);
  if (hit) return hit;
  const r = rng(day * 2654435761);
  const pool = FISH.filter((f) => f.rarity <= HOT_FISH.maxRarity).map((f) => f.id);
  const out: HotFish[] = [];
  for (let i = 0; i < HOT_FISH.count && pool.length; i++) {
    const fishId = pool.splice(Math.floor(r() * pool.length), 1)[0]!;
    out.push({ fishId, pct: HOT_FISH.minPct + Math.floor(r() * (HOT_FISH.maxPct - HOT_FISH.minPct + 1)) });
  }
  cache.clear();
  cache.set(day, out);
  return out;
}

/** Множитель цены для рыбы сегодня: 1.1–1.3 для трёх рыб дня, иначе 1 */
export function hotMultiplier(fishId: string, now: number = Date.now()): number {
  const h = hotFishOfDay(now).find((x) => x.fishId === fishId);
  return h ? 1 + h.pct / 100 : 1;
}

/** Когда сменится список: начало следующих суток UTC */
export const hotFishUntil = (now: number = Date.now()): number => (utcDay(now) + 1) * DAY_MS;
