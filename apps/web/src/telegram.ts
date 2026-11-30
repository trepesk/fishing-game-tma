// Скрипт Telegram Mini Apps входит в сборку: загрузка с telegram.org блокировала страницу, если тот не открывается
import "@twa-dev/sdk";

interface TgWebApp {
  initData: string;
  initDataUnsafe?: { user?: { language_code?: string } };
  ready(): void;
  expand(): void;
  disableVerticalSwipes?(): void;
  colorScheme?: "light" | "dark";
  onEvent?(event: "themeChanged", cb: () => void): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  /** Открывает счёт поверх игры. status: paid, cancelled, failed или pending */
  openInvoice?(url: string, cb?: (status: string) => void): void;
  HapticFeedback?: {
    impactOccurred(style: "light" | "medium" | "heavy"): void;
    notificationOccurred(type: "success" | "warning" | "error"): void;
  };
}

declare global {
  interface Window { Telegram?: { WebApp?: TgWebApp } }
}

export const tg: TgWebApp | undefined = window.Telegram?.WebApp;
export const inTelegram = Boolean(tg?.initData);

export function initTelegram(): void {
  if (!inTelegram) return;
  tg!.ready();
  tg!.expand();
  tg!.disableVerticalSwipes?.(); // иначе удержание кнопки сворачивает приложение
}

export const haptic = {
  tap: () => tg?.HapticFeedback?.impactOccurred("light"),
  bite: () => tg?.HapticFeedback?.impactOccurred("heavy"),
  ok: () => tg?.HapticFeedback?.notificationOccurred("success"),
  fail: () => tg?.HapticFeedback?.notificationOccurred("error")
};
