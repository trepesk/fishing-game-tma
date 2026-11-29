export const config = {
  botToken: process.env.BOT_TOKEN ?? "",
  webappUrl: process.env.WEBAPP_URL ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "postgres://bite:bite@localhost:5432/bite",
  sessionSecret: process.env.SESSION_SECRET ?? "",
  devAuth: process.env.DEV_AUTH === "1",
  /** Telegram id администраторов: могут создавать турниры через /api/admin/tournaments. Пустой список: не может никто */
  adminIds: (process.env.ADMIN_IDS ?? "").split(",").map((x) => Number(x.trim())).filter((x) => Number.isSafeInteger(x) && x > 0),
  port: Number(process.env.PORT ?? 3000)
};

export function assertConfig(): void {
  if (config.sessionSecret.length < 16) throw new Error("SESSION_SECRET must be set (16+ chars)");
  if (!config.devAuth && !config.botToken) throw new Error("BOT_TOKEN is required when DEV_AUTH is off");
}
