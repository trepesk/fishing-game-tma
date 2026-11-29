import { pearlPassPrice, type PearlPassId } from "./economy";
import { LOCATIONS, LOCATION_BY_ID } from "./data/locations";
import type { Location } from "./types";

/**
 * Пропуски на места за жемчуг.
 * Если в регионе два и больше таких мест, пропуск общий: он открывает сразу все платные места региона.
 * Иначе пропуск на одно место, как раньше.
 */
export function passGroup(loc: Location): Location[] {
  if (!loc.pearlFee) return [];
  const same = LOCATIONS.filter((l) => l.pearlFee && l.regionId === loc.regionId);
  return same.length >= 2 ? same : [loc];
}

/** Ключ группы: регион для общего пропуска, id места для одиночного */
export function passGroupKey(loc: Location): string {
  const g = passGroup(loc);
  return g.length >= 2 ? `region:${loc.regionId}` : loc.id;
}

/** Все группы пропусков по порядку уровней: для витрины магазина */
export function passGroups(): Location[][] {
  const seen = new Set<string>();
  const out: Location[][] = [];
  for (const l of [...LOCATIONS].filter((x) => x.pearlFee).sort((a, b) => a.minLevel - b.minLevel)) {
    const key = passGroupKey(l);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(passGroup(l));
  }
  return out;
}

/**
 * Цена пропуска на группу: по самому дорогому месту группы, куда игрок уже проходит по уровню.
 * Если по уровню пока не открыто ни одно, по самому дешёвому месту.
 */
export function groupPassPrice(locationId: string, level: number, passId: PearlPassId): number {
  const loc = LOCATION_BY_ID[locationId];
  if (!loc?.pearlFee) return 0;
  const group = passGroup(loc);
  const open = group.filter((l) => level >= l.minLevel);
  const fee = open.length ? Math.max(...open.map((l) => l.pearlFee!)) : Math.min(...group.map((l) => l.pearlFee!));
  return pearlPassPrice(fee, passId);
}
