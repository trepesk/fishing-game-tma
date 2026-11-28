/**
 * Шкала натяжения. Зелёная середина, к краям плавно через жёлтый в красный:
 * на минимуме рыба сходит, на максимуме рвётся леска.
 * Варианты вида: h-bar (горизонтальная полоса сверху), v-line (тонкая вертикальная слева),
 * v-capsule (вертикальная капсула с делениями слева).
 */
export type GaugeVariant = "h-bar" | "v-line" | "v-capsule";

const EDGE = 14; // % шкалы у каждого края, где уже опасно

export function Gauge({ tension, distance, unit, label, low, variant = "h-bar" }: {
  tension: number; distance: number; unit: string; label: string; low?: boolean; variant?: GaugeVariant;
}) {
  const pct = Math.min(100, Math.max(0, tension * 100));
  const state = pct >= 100 - EDGE || pct <= EDGE ? "hot" : pct >= 100 - EDGE * 2 || pct <= EDGE * 2 ? "warn" : "ok";
  const vertical = variant !== "h-bar";
  return (
    <div className={`gauge ${variant} ${state} ${low ? "low" : ""}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="g-read"><span>{label}</span><b>{distance.toFixed(1)} {unit}</b></div>
      <div className="g-track">
        {variant === "v-capsule" && <i className="g-ticks" />}
        <i className="g-knob" style={vertical ? { bottom: `${pct}%` } : { left: `${pct}%` }} />
      </div>
    </div>
  );
}
