import { FISH_BY_ID } from "./data/fish";
import { GEAR_BY_ID } from "./data/gear";
import { LOCATION_BY_ID } from "./data/locations";
import { activeSlots, resolveLoadout, tackleProblem } from "./fishing";
import { SLOTS, type Loadout, type Text } from "./types";

/**
 * Правило снастей. У всех участников условия одинаковые:
 *  any       — любые свои снасти, включая купленные за жемчуг
 *  free_only — только снасти за монеты
 *  kit       — всем выдаётся один и тот же комплект, свои снасти не используются
 */
export type GearRule = "any" | "free_only" | "kit";
/** Что идёт в зачёт: общий вес, самая крупная рыба или число рыб */
export type Scoring = "total_weight" | "biggest_fish" | "count";
/** Валюта взноса и призов. TON добавится отдельным шагом. */
export type TournamentCurrency = "coins" | "pearls";

export interface TournamentRules {
  /** Турнир идёт на одной локации */
  locationId: string;
  gear: GearRule;
  /** Комплект для правила kit */
  kit?: Loadout;
  minLevel: number;
  maxLevel?: number;
  scoring: Scoring;
  /** Если задано, в зачёт идут только эти виды рыб */
  fishIds?: string[];
  /** Взнос; amount = 0 значит бесплатный турнир */
  entry: { currency: TournamentCurrency; amount: number };
  /** Гарантированные призы по местам (в валюте prizeCurrency) */
  prizes: number[];
  prizeCurrency: TournamentCurrency;
  /** Доли собранных взносов по местам, в процентах (сумма не больше 100). Выплата в валюте взноса. */
  poolShares?: number[];
  maxPlayers?: number;
  /**
   * Регистрация: турнир стартует, только когда вступят столько игроков.
   * Тогда startsAt/endsAt черновика задают окно регистрации, а сам турнир идёт durationMin минут с момента набора.
   * Не набрались к концу окна: турнир отменяется, взносы возвращаются.
   */
  minPlayers?: number;
  /** Длительность турнира после набора участников, минуты. Обязательна вместе с minPlayers */
  durationMin?: number;
}

export interface TournamentDraft {
  title: Text;
  rules: TournamentRules;
  /** ISO-время */
  startsAt: string;
  endsAt: string;
}

export const TOURNAMENT_LIMITS = { maxPlaces: 50, maxDurationMs: 30 * 24 * 3600_000, minDurationMs: 60_000, maxAmount: 1_000_000_000 };

const isInt = (x: unknown, min: number, max: number): x is number => Number.isSafeInteger(x) && (x as number) >= min && (x as number) <= max;
const isCurrency = (x: unknown): x is TournamentCurrency => x === "coins" || x === "pearls";

/** Проверяет черновик турнира. Возвращает код ошибки или null. */
export function validateTournament(d: unknown): string | null {
  if (!d || typeof d !== "object") return "bad_tournament";
  const { title, rules, startsAt, endsAt } = d as Partial<TournamentDraft>;
  for (const l of ["ru", "en"] as const) {
    const s = title?.[l];
    if (typeof s !== "string" || !s.trim() || s.length > 60) return "bad_title";
  }
  const a = typeof startsAt === "string" ? Date.parse(startsAt) : NaN;
  const b = typeof endsAt === "string" ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return "bad_time";
  if (b - a < TOURNAMENT_LIMITS.minDurationMs || b - a > TOURNAMENT_LIMITS.maxDurationMs) return "bad_time";

  const r = rules;
  if (!r || typeof r !== "object") return "bad_rules";
  if (typeof r.locationId !== "string" || !LOCATION_BY_ID[r.locationId]) return "bad_location";
  if (r.gear !== "any" && r.gear !== "free_only" && r.gear !== "kit") return "bad_gear_rule";
  if (r.gear === "kit") {
    if (!r.kit || typeof r.kit !== "object") return "bad_kit";
    for (const s of SLOTS) if (GEAR_BY_ID[r.kit[s]]?.slot !== s) return "bad_kit";
    const kit = resolveLoadout(r.kit);
    if (tackleProblem(kit.rod, kit.bait, LOCATION_BY_ID[r.locationId]!, kit.reel)) return "bad_kit";
  } else if (r.kit !== undefined) return "bad_kit";
  if (!isInt(r.minLevel, 1, 100)) return "bad_level";
  if (r.maxLevel !== undefined && (!isInt(r.maxLevel, 1, 100) || r.maxLevel < r.minLevel)) return "bad_level";
  if (r.scoring !== "total_weight" && r.scoring !== "biggest_fish" && r.scoring !== "count") return "bad_scoring";
  if (r.fishIds !== undefined) {
    if (!Array.isArray(r.fishIds) || !r.fishIds.length || r.fishIds.some((f) => typeof f !== "string" || !FISH_BY_ID[f])) return "bad_fish";
    const here = new Set(LOCATION_BY_ID[r.locationId]!.spawns.map((s) => s.fishId));
    if (!r.fishIds.some((f) => here.has(f))) return "bad_fish";
  }
  if (!r.entry || !isCurrency(r.entry.currency) || !isInt(r.entry.amount, 0, TOURNAMENT_LIMITS.maxAmount)) return "bad_entry";
  if (!isCurrency(r.prizeCurrency)) return "bad_prizes";
  if (!Array.isArray(r.prizes) || r.prizes.length > TOURNAMENT_LIMITS.maxPlaces || r.prizes.some((x) => !isInt(x, 0, TOURNAMENT_LIMITS.maxAmount))) return "bad_prizes";
  if (r.poolShares !== undefined) {
    if (!Array.isArray(r.poolShares) || r.poolShares.length > TOURNAMENT_LIMITS.maxPlaces || r.poolShares.some((x) => !isInt(x, 0, 100))) return "bad_prizes";
    if (r.poolShares.reduce((s, x) => s + x, 0) > 100) return "bad_prizes";
  }
  if (r.maxPlayers !== undefined && !isInt(r.maxPlayers, 2, 1_000_000)) return "bad_max_players";
  if (r.minPlayers !== undefined) {
    if (!isInt(r.minPlayers, 2, 1_000_000)) return "bad_min_players";
    if (r.maxPlayers !== undefined && r.maxPlayers < r.minPlayers) return "bad_min_players";
    if (!isInt(r.durationMin, 1, TOURNAMENT_LIMITS.maxDurationMs / 60_000)) return "bad_duration";
  } else if (r.durationMin !== undefined) return "bad_duration";
  return null;
}

/** Можно ли выйти на турнир с такой снастью. Для kit свои снасти не важны. */
export function gearAllowed(rules: TournamentRules, loadout: Loadout): boolean {
  if (rules.gear !== "free_only") return true;
  return activeSlots(loadout).every((s) => GEAR_BY_ID[loadout[s]]?.premium === false);
}

/** Идёт ли рыба в зачёт */
export function countsForScore(rules: TournamentRules, fishId: string): boolean {
  return !rules.fishIds || rules.fishIds.includes(fishId);
}

/** Новый счёт участника после зачётной рыбы */
export function nextScore(scoring: Scoring, score: number, weightKg: number): number {
  if (scoring === "count") return score + 1;
  if (scoring === "biggest_fish") return Math.max(score, weightKg);
  return Math.round((score + weightKg) * 1000) / 1000;
}

export interface Payout { coins: number; pearls: number }

/** Приз за место (с 1). Доли взносов округляются вниз, остаток остаётся у организатора. */
export function payoutFor(rules: TournamentRules, place: number, entrants: number): Payout {
  const out: Payout = { coins: 0, pearls: 0 };
  out[rules.prizeCurrency] += rules.prizes[place - 1] ?? 0;
  const share = rules.poolShares?.[place - 1] ?? 0;
  if (share > 0) out[rules.entry.currency] += Math.floor((rules.entry.amount * entrants * share) / 100);
  return out;
}

/** registration: ждём минимум участников; cancelled: не набрались, взносы вернули */
export type TournamentPhase = "registration" | "upcoming" | "live" | "finished" | "cancelled";
export function tournamentPhase(startsAt: number, endsAt: number, now: number, flags?: { registration?: boolean; cancelled?: boolean }): TournamentPhase {
  if (flags?.cancelled) return "cancelled";
  // Окно регистрации закончилось без набора: до подведения итогов показываем как отменённый
  if (flags?.registration) return now < endsAt ? "registration" : "cancelled";
  return now < startsAt ? "upcoming" : now < endsAt ? "live" : "finished";
}
