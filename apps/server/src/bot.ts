import { Bot, InlineKeyboard } from "grammy";
import { MESSAGES, pickLang } from "@bite/shared";
import { config } from "./config";

const TEXT = {
  ru: { hello: "Добро пожаловать в «Клёвое место»! Собирайте снасти, ловите трофеи и участвуйте в турнирах.", play: "На рыбалку", short: "Рыбалка в Telegram: водоёмы, снасти, трофеи и турниры." },
  en: { hello: "Welcome to Bite Spot! Pick your tackle, land trophies and compete in tournaments.", play: "Go fishing", short: "Fishing in Telegram: waters, tackle, trophies and tournaments." }
};

export async function startBot(log: { info: (m: string) => void; error: (m: unknown) => void }): Promise<Bot | null> {
  if (!config.botToken) { log.info("BOT_TOKEN is empty: bot is not started"); return null; }
  const bot = new Bot(config.botToken);
  const https = config.webappUrl.startsWith("https://");

  // Адрес игры берём с кнопки меню: `pnpm tunnel` меняет его без перезапуска сервера
  async function currentUrl(): Promise<string> {
    try {
      const btn = await bot.api.getChatMenuButton();
      if (btn.type === "web_app" && btn.web_app.url.startsWith("https://")) return btn.web_app.url;
    } catch { /* берём из .env */ }
    return https ? config.webappUrl : "";
  }

  bot.command("start", async (ctx) => {
    const tr = TEXT[pickLang(ctx.from?.language_code)];
    const url = await currentUrl();
    if (!url) return ctx.reply(`${tr.hello}\n\n(WEBAPP_URL is not an https address yet)`);
    return ctx.reply(tr.hello, { reply_markup: new InlineKeyboard().webApp(tr.play, url) });
  });
  bot.catch((e) => log.error(e.error));

  // Имя и описание бота для каждого языка: английское по умолчанию, русское для ru
  try {
    await bot.api.setMyName(MESSAGES.en.appName);
    await bot.api.setMyName(MESSAGES.ru.appName, { language_code: "ru" });
    await bot.api.setMyShortDescription(TEXT.en.short);
    await bot.api.setMyShortDescription(TEXT.ru.short, { language_code: "ru" });
    if (https) await bot.api.setChatMenuButton({ menu_button: { type: "web_app", text: "Play", web_app: { url: config.webappUrl } } });
  } catch (e) {
    log.error(e); // лимиты на смену имени не должны ронять сервер
  }
  void bot.start({ drop_pending_updates: true });
  log.info(`bot started, game url: ${config.webappUrl || "(empty)"}`);
  if (https) setTimeout(() => void checkReachable(config.webappUrl, log), 5000); // клиенту Vite нужно время на старт
  return bot;
}

/** Telegram показывает серую заглушку, если адрес игры не открывается. Предупреждаем об этом в логе сервера. */
async function checkReachable(url: string, log: { info: (m: string) => void; error: (m: unknown) => void }): Promise<void> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) log.error(`WEBAPP_URL ${url} answers HTTP ${res.status}: the mini app will not open in Telegram`);
  } catch {
    log.error(`WEBAPP_URL ${url} does not open: the mini app will show an empty screen in Telegram. A trycloudflare address changes on every tunnel start, run \`pnpm tunnel\` to refresh it`);
  }
}
