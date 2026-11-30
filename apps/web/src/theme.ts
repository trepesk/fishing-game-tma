import { tg } from "./telegram";

/** Тема меню: тёмная по умолчанию (стиль игры), светлая или как в Telegram. Хранится на устройстве. */
export type ThemePref = "auto" | "light" | "dark";
export const THEMES: ThemePref[] = ["auto", "light", "dark"];
const KEY = "theme";
/** Цвет шапки и фона Telegram под тему, чтобы не было полосы другого цвета */
const CHROME = { light: "#f5f8fb", dark: "#000000" } as const;

export function themePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "auto" ? v : "dark";
  } catch { return "dark"; }
}

function resolve(p: ThemePref): "light" | "dark" {
  if (p !== "auto") return p;
  if (tg?.colorScheme) return tg.colorScheme;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(p: ThemePref = themePref()): void {
  const mode = resolve(p);
  document.documentElement.dataset.ui = mode;
  try { tg?.setHeaderColor?.(CHROME[mode]); tg?.setBackgroundColor?.(CHROME[mode]); tg?.setBottomBarColor?.(CHROME[mode]); } catch { /* старый клиент Telegram */ }
}

export function setThemePref(p: ThemePref): void {
  try { localStorage.setItem(KEY, p); } catch { /* приватный режим */ }
  applyTheme(p);
}

export function initTheme(): void {
  // ?theme=light|dark|auto для проверки в браузере
  const q = new URLSearchParams(location.search).get("theme");
  if (q === "light" || q === "dark" || q === "auto") setThemePref(q);
  else applyTheme();
  // В режиме «как в Telegram» следим за сменой темы в Telegram и в системе
  const follow = () => { if (themePref() === "auto") applyTheme("auto"); };
  tg?.onEvent?.("themeChanged", follow);
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", follow);
}
