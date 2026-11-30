/**
 * Сила заброса для спиннинга и морского удилища: пока кнопка зажата, метка бегает по шкале сверху
 * до максимума и обратно. Отпустил: заброс на дальность, где стояла метка. Справа сколько метров получится.
 * Та же стеклянная карточка, что у шкалы проводки; сама кнопка заливается лаймом по силе.
 */
export function CastPower({ power, meters, label, low }: { power: number; meters: string; label: string; low?: boolean }) {
  const pct = Math.min(100, Math.max(0, power * 100));
  return (
    <div className={`meter2 castpower2 ${pct > 92 ? "max" : ""} ${low ? "low" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="m2-hd"><span>{label}</span><b>{meters}</b></div>
      <div className="m2-track">
        <span className="m2-fill" style={{ width: `${pct}%` }} />
        <i className="m2-knob" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}
