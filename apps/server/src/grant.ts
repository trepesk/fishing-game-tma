import { BOATS, MAX_LEVEL, xpForLevel } from "@bite/shared";
import { pool } from "./db";

/**
 * Выдать игроку уровень для проверки игры на своей машине.
 *   pnpm grant                 список игроков
 *   pnpm grant <id|username>   уровень 100, монеты, жемчуг и все лодки
 *   pnpm grant <id|username> <уровень>
 */
async function main(): Promise<void> {
  const [who, lvlArg] = process.argv.slice(2);
  if (!who) {
    const res = await pool.query("SELECT id, username, first_name, xp, coins, pearls FROM players ORDER BY created_at");
    if (!res.rows.length) console.log("Игроков пока нет: сначала откройте игру.");
    for (const p of res.rows) console.log(`${p.id}  @${p.username ?? "-"}  ${p.first_name}  xp ${p.xp}  монеты ${p.coins}  жемчуг ${p.pearls}`);
    console.log("\nВыдать уровень: pnpm grant <id или username> [уровень]");
    return;
  }
  const level = lvlArg === undefined ? MAX_LEVEL : Number(lvlArg);
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) throw new Error(`Уровень должен быть от 1 до ${MAX_LEVEL}`);
  const name = who.replace(/^@/, "");
  const found = /^\d+$/.test(name)
    ? await pool.query("SELECT id FROM players WHERE id = $1", [name])
    : await pool.query("SELECT id FROM players WHERE lower(username) = lower($1)", [name]);
  if (found.rows.length !== 1) throw new Error(`Игрок «${who}» не найден. Список: pnpm grant`);
  const id = found.rows[0].id as number;
  await pool.query("UPDATE players SET xp = $2, coins = GREATEST(coins, 50000000), pearls = GREATEST(pearls, 500) WHERE id = $1", [id, xpForLevel(level)]);
  for (const b of BOATS.filter((x) => x.minLevel <= level)) {
    await pool.query("INSERT INTO inventory (player_id, gear_id, qty) VALUES ($1, $2, 1) ON CONFLICT (player_id, gear_id) DO NOTHING", [id, b.id]);
  }
  console.log(`Готово: игрок ${id}, уровень ${level}, монеты и жемчуг пополнены, лодки выданы. Перезапустите игру.`);
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
