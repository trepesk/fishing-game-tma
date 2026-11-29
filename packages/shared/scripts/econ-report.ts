// Отчёт по экономике: доход и цена улова на локациях, цена катушек и удилищ в минутах дохода и в уловах. pnpm --filter @bite/shared econ-report
import { bestReference, playLikeHuman } from "../src/balance";
import { LOCATIONS } from "../src/data/locations";
import { GEAR } from "../src/data/gear";
import { FISH_BY_ID } from "../src/data/fish";
import { ECON, incomePerHour, sellPrice } from "../src/economy";
import { Fight, fightParams, rollCast } from "../src/fishing";
const locStats: any[] = [];
for (const loc of LOCATIONS) {
  const ref = bestReference(loc, 1); if (!ref) continue;
  const prices: number[] = [];
  for (let i = 0; i < 3000; i++) { const roll = rollCast(7 * 100003 + i * 7919, loc, ref.gear); if (roll.noBite) continue;
    const f = new Fight(fightParams(roll, loc, ref.gear)); playLikeHuman(f); if (f.state.done !== "landed") continue;
    prices.push(sellPrice(FISH_BY_ID[roll.fishId]!, roll.weightKg, loc.id)); }
  prices.sort((a, b) => a - b);
  const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
  const cph = ref.stats.catchesPerHour * ECON.humanEfficiency;
  locStats.push({ id: loc.id, lvl: loc.econLevel, water: loc.water, kind: ref.gear.rod.kind, cph: Math.round(cph), avg: Math.round(avg), p50: prices[prices.length>>1], p90: prices[Math.floor(prices.length*0.9)], max: prices[prices.length-1], inc: Math.round(incomePerHour(loc.econLevel)) });
}
console.table(locStats);
const gear = GEAR.filter((g: any) => (g.slot === "rod" || g.slot === "reel") && !g.premium && g.price > 0).sort((a: any, b: any) => a.minLevel - b.minLevel);
const rows = gear.map((g: any) => {
  const inc = incomePerHour(g.minLevel);
  const water = g.kind === "sea" ? "sea" : "fresh";
  const locs = locStats.filter((l) => l.water === water && l.lvl <= g.minLevel + 3).sort((a, b) => b.lvl - a.lvl);
  const l = locs[0] ?? locStats.filter((l) => l.water === water).sort((a, b) => a.lvl - b.lvl)[0];
  return { id: g.id, slot: g.slot, kind: g.kind, lvl: g.minLevel, price: g.price, minutes: Math.round(g.price / inc * 60), loc: l.id, catches: +(g.price / l.avg).toFixed(1) };
});
console.table(rows);
