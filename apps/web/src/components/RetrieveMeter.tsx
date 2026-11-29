/**
 * Шкала проводки приманки, сверху экрана на месте шкалы натяжения. Зажатый экран разгоняет катушку,
 * отпущенный тормозит. Рыба идёт только за приманкой, которая «играет»: метка в зелёной зоне lo..hi.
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
    <div className={`retrieve ${state} ${low ? "low" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(speed * 100)}>
      <div className="gauge retrieve-plate">
        <div className="retrieve-track">
          <span className="retrieve-zone" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
          <span className="retrieve-mark" style={{ left: `${speed * 100}%` }} />
        </div>
        <b className="g-read">{meters}</b>
      </div>
      <small className="retrieve-state">{labels[state]}</small>
    </div>
  );
}
