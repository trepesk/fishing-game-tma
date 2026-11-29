// Открывает игру в Telegram с локального компьютера.
//
//   pnpm tunnel          туннель к клиенту Vite (:5173), рядом должен работать pnpm dev
//   pnpm tunnel 3000     туннель к серверу (:3000), если игра собрана через pnpm build
//
// Что делает: запускает быстрый туннель cloudflared, ждёт, пока новый адрес
// действительно начнёт открываться (первые секунды он ещё не виден в DNS,
// и Telegram показывает серую заглушку), записывает адрес в .env как WEBAPP_URL
// и ставит его на кнопку меню бота. Адрес меняется при каждом запуске туннеля,
// поэтому скрипт нужно запускать заново после каждого перезапуска.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");
const port = Number(process.argv[2] ?? 5173);

function readEnv() {
  if (!existsSync(envPath)) return {};
  const env = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

function writeWebappUrl(url) {
  if (!existsSync(envPath)) { console.log("! Файла .env нет, WEBAPP_URL не записан"); return; }
  const text = readFileSync(envPath, "utf8");
  const next = /^\s*WEBAPP_URL\s*=.*$/m.test(text)
    ? text.replace(/^\s*WEBAPP_URL\s*=.*$/m, `WEBAPP_URL=${url}`)
    : `${text.replace(/\n?$/, "\n")}WEBAPP_URL=${url}\n`;
  writeFileSync(envPath, next);
}

async function localIsUp() {
  try { await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(3000) }); return true; } catch { return false; }
}

async function waitPublic(url) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (res.ok) return true;
    } catch { /* адрес ещё не появился в DNS */ }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

async function setMenuButton(token, url) {
  const res = await fetch(`https://api.telegram.org/bot${token}/setChatMenuButton`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ menu_button: { type: "web_app", text: "Play", web_app: { url } } })
  });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(json.description ?? `HTTP ${res.status}`);
}

if (!(await localIsUp())) {
  console.log(`! На http://localhost:${port} сейчас ничего не отвечает. Сначала запустите pnpm dev в другом окне.`);
}

const child = spawn("npx", ["--yes", "cloudflared", "tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`], {
  stdio: ["ignore", "pipe", "pipe"],
  shell: process.platform === "win32"
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { child.kill(sig); process.exit(0); });
child.on("exit", (code) => { console.log(`cloudflared завершился (код ${code})`); process.exit(code ?? 1); });

let found = false;
const onData = async (buf) => {
  const text = buf.toString();
  if (process.env.TUNNEL_VERBOSE) process.stderr.write(text);
  const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (!m || found) return;
  found = true;
  const url = m[0];
  console.log(`Туннель: ${url}\nЖду, пока адрес откроется из интернета...`);
  if (!(await waitPublic(url))) {
    console.log("! Адрес так и не открылся за 90 секунд. Проверьте, что pnpm dev работает, и перезапустите pnpm tunnel.");
    return;
  }
  writeWebappUrl(url);
  console.log("✓ Адрес открывается, записан в .env как WEBAPP_URL");
  const token = readEnv().BOT_TOKEN;
  if (!token) { console.log("! BOT_TOKEN в .env пустой, кнопку бота поставить не могу"); return; }
  try {
    await setMenuButton(token, url);
    console.log("✓ Кнопка меню бота ведёт на новый адрес");
  } catch (e) {
    console.log(`! Не удалось поставить кнопку: ${e.message}`);
    if (e.message === "fetch failed") console.log("  api.telegram.org не открывается с этого компьютера. Включите VPN для всей системы и запустите pnpm tunnel снова.");
    return;
  }
  console.log("\nГотово. В Telegram закройте мини-приложение, если оно открыто, и нажмите кнопку Play слева от поля ввода");
  console.log("(или напишите боту /start заново: кнопки в старых сообщениях ведут на старый адрес).");
  console.log("Не закрывайте это окно, пока играете.\n");
};
child.stdout.on("data", onData);
child.stderr.on("data", onData);
