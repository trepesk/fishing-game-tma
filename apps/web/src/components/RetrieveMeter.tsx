/**
 * Шкала проводки приманки, сверху экрана на месте шкалы натяжения. Зажатый экран разгоняет катушку,
 * отпущенный тормозит. Рыба охотнее идёт за приманкой, которая «играет» (метка в салатовой зоне lo..hi), вне зоны вчетверо реже.
 * Справа сколько метров до берега: если клюнет, бой начнётся с этой дистанции.
 */
export function RetrieveMeter({ speed, lo, hi, meters, labels, low }: {
  speed: number; lo: number; hi: number; meters: string;
  labels: { slow: string; good: string; fast: string };
  /** Ниже обычного: сверху плашка турнира */
  low?: boolean;
}) {
  const state = speed < lo ? "slow" : speed > hi ? "fast" : "good";
  return (
    <div className={`meter2 retrieve2 ${state} ${low ? "low" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(speed * 100)}>
      <div className="m2-hd"><span>{labels[state]}</span><b>{meters}</b></div>
      <div className="m2-track">
        <span className="m2-zone" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
        <i className="m2-knob" style={{ left: `${Math.min(100, Math.max(0, speed * 100))}%` }} />
      </div>
    </div>
  );
}
