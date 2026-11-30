import type { CSSProperties } from "react";

/**
 * Шкала натяжения: стеклянная карточка сверху. Края красные (на минимуме рыба сходит, на максимуме
 * рвётся леска), ближе к центру жёлтые, середина салатовая. Справа метры до берега,
 * под шкалой полоска до подхвата.
 */
const EDGE = 12; // % шкалы у каждого края, где уже опасно

export function Gauge({ tension, distance, unit, label, low, landAt, landLabel, start, hotLabel, slackLabel }: {
  tension: number; distance: number; unit: string; label: string; low?: boolean; landAt?: number; landLabel?: string;
  /** Дистанция в начале боя: от неё считается полоска до подхвата */
  start?: number;
  hotLabel?: string; slackLabel?: string;
}) {
  const pct = Math.min(100, Math.max(0, tension * 100));
  const state = pct >= 100 - EDGE || pct <= EDGE ? "hot" : pct >= 100 - EDGE * 2 || pct <= EDGE * 2 ? "warn" : "ok";
  const title = state === "hot" ? (pct > 50 ? hotLabel : slackLabel) ?? label : label;
  const land = start && landAt != null && start > landAt ? Math.min(1, Math.max(0, (start - distance) / (start - landAt))) : null;
  return (
    <div className={`meter2 ${state} ${low ? "low" : ""}`} style={{ "--g-pos": `${pct}%` } as CSSProperties}
      role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="m2-hd"><span>{title}</span><b>{distance.toFixed(1)} {unit}</b></div>
      <div className="m2-track tension"><i className="m2-knob" style={{ left: `${pct}%` }} /></div>
      {land != null && (
        <div className="m2-land">
          <span>{landLabel} {landAt} {unit}</span>
          <i><b style={{ width: `${land * 100}%` }} /></i>
        </div>
      )}
    </div>
  );
}
