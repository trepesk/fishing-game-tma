/**
 * Настройки игрока на устройстве (как и тема): анимации локаций и звук.
 * По умолчанию всё включено; в localStorage хранится только выключенное.
 */
export type SettingKey = "animations" | "sound";
const KEY: Record<SettingKey, string> = { animations: "set.animations", sound: "set.sound" };

type Listener = (key: SettingKey, on: boolean) => void;
const listeners = new Set<Listener>();

export function getSetting(k: SettingKey): boolean {
  try { return localStorage.getItem(KEY[k]) !== "off"; } catch { return true; }
}

export function setSetting(k: SettingKey, on: boolean): void {
  try { if (on) localStorage.removeItem(KEY[k]); else localStorage.setItem(KEY[k], "off"); } catch { /* приватный режим */ }
  listeners.forEach((f) => f(k, on));
}

/** Подписка на смену настройки (для звуков локаций и живого фона). Возвращает отписку. */
export function onSettingChange(f: Listener): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** Живой фон локаций включён в настройках */
export const animationsOn = () => getSetting("animations");
/** Звук включён в настройках. Звуков пока нет: сюда будут смотреть звуки локаций. */
export const soundOn = () => getSetting("sound");
