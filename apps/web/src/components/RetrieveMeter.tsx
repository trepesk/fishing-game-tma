/**
 * Шкала проводки приманки над зоной подсечки. Зажатый экран разгоняет катушку, отпущенный тормозит.
 * Рыба идёт только за приманкой, которая «играет»: скорость в зелёной зоне. Медленно: приманка тонет, быстро: рыба не успевает.
 * Зона у каждой приманки своя (lo..hi), внизу полоска, сколько осталось до берега.
 */
export function RetrieveMeter({ speed, lo, hi, left, meters, labels }: {
  speed: number; lo: number; hi: number; left: number;
  /** Сколько метров осталось до берега: с этого расстояния начнётся бой, если клюнет */
  meters: string;
  labels: { slow: string; good: string; fast: string };
}) {
  const state = speed < lo ? "slow" : speed > hi ? "fast" : "good";
  return (
    <div className={`retrieve ${state}`}>
      <div className="retrieve-track">
        <span className="retrieve-zone" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
        <span className="retrieve-mark" style={{ left: `${speed * 100}%` }} />
      </div>
      <div className="retrieve-row">
        <b>{labels[state]}</b>
        <span className="retrieve-m">{meters}</span>
        <span className="retrieve-left"><i style={{ width: `${left * 100}%` }} /></span>
      </div>
    </div>
  );
}
