/**
 * Сила заброса для спиннинга и морского удилища: пока кнопка зажата, метка бегает по шкале сверху
 * до максимума и обратно. Отпустил: заброс на дальность, где стояла метка. Справа сколько метров получится.
 * Та же стеклянная плашка, что у шкалы проводки.
 */
export function CastPower({ power, meters, label, low }: { power: number; meters: string; label: string; low?: boolean }) {
  const pct = Math.min(100, Math.max(0, power * 100));
  return (
    <div className={`retrieve castpower ${pct > 92 ? "max" : ""} ${low ? "low" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="gauge retrieve-plate">
        <div className="retrieve-track">
          <span className="castpower-fill" style={{ width: `${pct}%` }} />
          <span className="retrieve-mark" style={{ left: `${pct}%` }} />
        </div>
        <b className="g-read">{meters}</b>
      </div>
      <small className="retrieve-state">{label}</small>
    </div>
  );
}
