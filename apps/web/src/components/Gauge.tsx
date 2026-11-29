import type { CSSProperties } from "react";

/**
 * Шкала натяжения: стеклянная плашка с тонкой линией. Зелёная середина, к краям плавно через
 * жёлтый в красный: на минимуме рыба сходит, на максимуме рвётся леска.
 */
const EDGE = 14; // % шкалы у каждого края, где уже опасно

/** Цвет зоны под бегунком: тот же ход, что у градиента шкалы */
const STOPS: [number, [number, number, number]][] = [
  [0, [255, 74, 58]], [12, [255, 138, 43]], [26, [255, 210, 58]], [42, [55, 214, 122]],
  [58, [55, 214, 122]], [74, [255, 210, 58]], [88, [255, 138, 43]], [100, [255, 74, 58]]
];
function zoneColor(pct: number): string {
  let i = 1;
  while (i < STOPS.length - 1 && STOPS[i]![0] < pct) i++;
  const [p0, c0] = STOPS[i - 1]!, [p1, c1] = STOPS[i]!;
  const k = (pct - p0) / (p1 - p0);
  return `rgb(${c0.map((v, j) => Math.round(v + (c1[j]! - v) * k)).join(",")})`;
}

export function Gauge({ tension, distance, unit, label, low, landAt, landLabel }: {
  tension: number; distance: number; unit: string; label: string; low?: boolean; landAt?: number; landLabel?: string;
}) {
  const pct = Math.min(100, Math.max(0, tension * 100));
  const state = pct >= 100 - EDGE || pct <= EDGE ? "hot" : pct >= 100 - EDGE * 2 || pct <= EDGE * 2 ? "warn" : "ok";
  const style = { "--g-pos": `${pct}%`, "--g-zone": zoneColor(pct) } as CSSProperties;
  return (
    <div className={`gauge ${state} ${low ? "low" : ""}`} style={style} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div className="g-track"><i className="g-knob" /></div>
      <b className="g-read">{distance.toFixed(1)} {unit}{landAt ? <small>{landLabel} {landAt} {unit}</small> : null}</b>
    </div>
  );
}
