/** Шкала натяжения: прямая, полупрозрачная, поверх воды. Зоны: слабина, рабочая, опасная. */
const SLACK = 15, DANGER = 85; // границы зон, % от шкалы

export function Gauge({ tension, distance, unit, label, low }: { tension: number; distance: number; unit: string; label: string; low?: boolean }) {
  const pct = Math.min(100, Math.max(0, tension * 100));
  const state = pct >= DANGER ? "hot" : pct < SLACK ? "cold" : "ok";
  return (
    <div className={`gauge ${state} ${low ? "low" : ""}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="g-read"><span>{label}</span><b>{distance.toFixed(1)} {unit}</b></div>
      <div className="g-track">
        <i className="g-zone g-cold" style={{ left: 0, width: `${SLACK}%` }} />
        <i className="g-zone g-hot" style={{ left: `${DANGER}%`, right: 0 }} />
        <i className="g-fill" style={{ width: `${pct}%` }} />
        <i className="g-knob" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}
