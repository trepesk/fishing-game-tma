import { Bot, InlineKeyboard } from "grammy";
import { MESSAGES, PEARL_SHOP, pickLang } from "@bite/shared";
import { config } from "./config";
import { tx } from "./db";
import { creditPayment, preCheckout, setInvoiceMaker } from "./payments";

const TEXT = {
  ru: { hello: "Добро пожаловать в «Клёвое место»! Собирайте снасти, ловите трофеи и участвуйте в турнирах.", play: "На рыбалку", short: "Рыбалка в Telegram: водоёмы, снасти, трофеи и турниры.",
    paid: (n: number) => `Жемчуг начислен: ${n}. Хорошего клёва!`, support: "Вопрос по оплате? Напишите сюда, что случилось и когда платили, мы разберёмся." },
  en: { hello: "Welcome to Bite Spot! Pick your tackle, land trophies and compete in tournaments.", play: "Go fishing", short: "Fishing in Telegram: waters, tackle, trophies and tournaments.",
    paid: (n: number) => `Pearls added: ${n}. Tight lines!`, support: "A payment question? Tell us here what happened and when you paid, and we will sort it out." }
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
  // Telegram требует команду поддержки по платежам у ботов, которые принимают Stars
  bot.command("paysupport", (ctx) => ctx.reply(TEXT[pickLang(ctx.from?.language_code)].support));

  // Покупка жемчуга за Stars: проверка перед оплатой и начисление после неё
  bot.on("pre_checkout_query", async (ctx) => {
    const q = ctx.preCheckoutQuery;
    const ok = await tx((db) => preCheckout(db, q.from.id, q.currency, q.total_amount, q.invoice_payload)).catch(() => false);
    await ctx.answerPreCheckoutQuery(ok, ok ? undefined : { error_message: "Payment is not available right now" });
  });
  bot.on("message:successful_payment", async (ctx) => {
    const pay = ctx.message.successful_payment;
    const r = await tx((db) => creditPayment(db, ctx.from.id, pay.currency, pay.total_amount, pay.invoice_payload, pay.telegram_payment_charge_id));
    if (r.credited) await ctx.reply(TEXT[pickLang(ctx.from.language_code)].paid(r.credited));
  });
  setInvoiceMaker((o) => bot.api.createInvoiceLink(o.title, o.description, o.payload, "", PEARL_SHOP.currency, [{ label: o.title, amount: o.stars }]));
  bot.catch((e) => log.error(redact(e.error)));

  // Кнопка меню важнее всего: ставим её первой и отдельно, чтобы сбой с именем бота её не отменял
  if (https) await tryApi(log, "setChatMenuButton", () => bot.api.setChatMenuButton({ menu_button: { type: "web_app", text: "Play", web_app: { url: config.webappUrl } } }));
  // Имя и описание бота для каждого языка: английское по умолчанию, русское для ru. Лимиты на смену имени не должны ронять сервер
  await tryApi(log, "setMyName", () => bot.api.setMyName(MESSAGES.en.appName));
  await tryApi(log, "setMyName ru", () => bot.api.setMyName(MESSAGES.ru.appName, { language_code: "ru" }));
  await tryApi(log, "setMyShortDescription", () => bot.api.setMyShortDescription(TEXT.en.short));
  await tryApi(log, "setMyShortDescription ru", () => bot.api.setMyShortDescription(TEXT.ru.short, { language_code: "ru" }));

  bot.start({ drop_pending_updates: true }).catch((e) => log.error(`bot stopped: ${redact(e)}`));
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

/** Ошибки сети grammY содержат адрес запроса вместе с токеном бота: вырезаем его перед записью в лог */
function redact(e: unknown): string {
  const inner = (e as { error?: unknown } | null)?.error;
  const text = e instanceof Error ? (inner instanceof Error ? `${e.message}: ${inner.message}` : e.message) : String(e);
  return text.replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot<token>");
}

async function tryApi(log: { error: (m: unknown) => void }, what: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (e) {
    const net = /ECONNRESET|ETIMEDOUT|ENOTFOUND|ECONNREFUSED|Network request/.test(redact(e));
    log.error(`Telegram ${what} failed: ${redact(e)}${net ? ". api.telegram.org is not reachable from this computer: turn on a VPN for the whole system and restart pnpm dev" : ""}`);
  }
}
