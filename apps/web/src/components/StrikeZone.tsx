/**
 * Зона на месте кнопки, пока удочка в воде. Сама не кнопка: подсекают тапом в любом месте экрана.
 * Ждём: спокойная зона с «дышащим» кольцом и маленькой кнопкой «Достать».
 * Поклёвка: зона вспыхивает, от мишени расходятся круги, по краям экрана мигает виньетка.
 */
export function StrikeZone({ state, text, pullOut, onPullOut }: {
  state: "wait" | "bite" | "hooking";
  text: string;
  /** Подпись маленькой кнопки «достать», только в ожидании */
  pullOut?: string;
  onPullOut?: () => void;
}) {
  return (
    <div className={`strike-zone ${state}`} aria-live="polite">
      <span className="strike-target" aria-hidden="true">
        <i /><i /><b />
      </span>
      <span className="strike-text">{text}</span>
      {state === "wait" && pullOut && (
        <button className="strike-out" onPointerDown={(e) => { e.stopPropagation(); onPullOut?.(); }}>{pullOut}</button>
      )}
    </div>
  );
}

/** Красная виньетка по краям экрана на поклёвке: видно краем глаза */
export function BiteVignette() {
  return <div className="bite-vignette" aria-hidden="true" />;
}
