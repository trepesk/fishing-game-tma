/**
 * Плашка на месте кнопки, пока удочка в воде. Сама не кнопка: подсекают тапом в любом месте экрана.
 * Ждём: стеклянная таблетка с пульсом, подсказкой и кнопкой «Достать».
 * Поклёвка: таблетка горит лаймом и светится, по краям экрана лаймовая подсветка.
 */
export function StrikeZone({ state, text, sub, pullOut, onPullOut }: {
  state: "wait" | "bite" | "hooking";
  text: string;
  /** Вторая строка под текстом в ожидании */
  sub?: string;
  /** Подпись маленькой кнопки «достать», только в ожидании */
  pullOut?: string;
  onPullOut?: () => void;
}) {
  if (state !== "wait") {
    return (
      <div className={`strike-zone ${state}`} aria-live="polite">
        <svg className="strike-hand" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5a2 2 0 0 1 4 0v5m0 0V8a2 2 0 0 1 4 0v4m0-1a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2" /></svg>
        <span className="strike-text">{text}</span>
      </div>
    );
  }
  return (
    <div className="strike-zone wait" aria-live="polite">
      <span className="strike-pulse" aria-hidden="true" />
      <span className="strike-text">{text}{sub ? <small>{sub}</small> : null}</span>
      {pullOut && (
        <button className="strike-out" onPointerDown={(e) => { e.stopPropagation(); onPullOut?.(); }}>{pullOut}</button>
      )}
    </div>
  );
}

/** Лаймовая подсветка по краям экрана на поклёвке: видно краем глаза */
export function BiteVignette() {
  return <div className="bite-vignette" aria-hidden="true" />;
}

/** Таблетка вываживания: подсказывает зажать экран. Цвет и текст не меняются, пока зажато крутится значок катушки */
export function HoldPill({ on, text }: { on: boolean; text: string }) {
  return (
    <div className={`hold-pill ${on ? "on" : ""}`} aria-live="polite">
      <span className="hold-reel" aria-hidden="true" />{text}
    </div>
  );
}
