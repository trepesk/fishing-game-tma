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

  bot.command("start", async (ctx) => {
    const tr = TEXT[pickLang(ctx.from?.language_code)];
    if (!https) return ctx.reply(`${tr.hello}\n\n(WEBAPP_URL is not an https address yet)`);
    return ctx.reply(tr.hello, { reply_markup: new InlineKeyboard().webApp(tr.play, config.webappUrl) });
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
  log.info("bot started");
  return bot;
}
