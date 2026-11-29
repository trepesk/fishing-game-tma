/**
 * Калибровка локаций: подбирает, сколько монет и опыта стоит единица ценности улова,
 * чтобы игрок со снастью уровня локации выходил на целевой доход и опыт в час.
 * Запуск: pnpm calibrate (из корня или из packages/shared).
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bestReference, locationTargets } from "../src/balance";
import { LOCATIONS } from "../src/data/locations";
import { ECON } from "../src/economy";

const sig3 = (x: number) => Number(x.toPrecision(3));
const lines: string[] = [];
for (const loc of LOCATIONS) {
  const ref = bestReference(loc, 1);
  if (!ref) throw new Error(`Нет расчётной снасти для локации ${loc.id}`);
  const target = locationTargets(loc);
  const human = ref.stats.valuePerHour * ECON.humanEfficiency;
  const coin = sig3(target.coins / human), xp = sig3(target.xp / human);
  lines.push(`  ${loc.id}: { coin: ${coin}, xp: ${xp} }`);
  console.log(`${loc.id}: наживка ${ref.gear.bait.id}, уловов в час ${ref.stats.catchesPerHour.toFixed(0)}, вытащено ${(ref.stats.landRate * 100).toFixed(0)}%, монета ${coin}, опыт ${xp}`);
}
const out = `/**
 * Сгенерировано: pnpm calibrate. Руками не править.
 * coin и xp: сколько монет и опыта даёт улов с ценностью 1 на этой локации.
 */
export const LOCATION_UNITS: Record<string, { coin: number; xp: number }> = {
${lines.join(",\n")}
};
`;
writeFileSync(fileURLToPath(new URL("../src/data/calibration.ts", import.meta.url)), out);
