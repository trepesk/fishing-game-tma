import { useMemo, useRef } from "react";
import { RodStrip } from "../components/GearArt";
import { Scene, type SceneView } from "../components/Scene";
import { renderRod } from "../rodArt";
import { DRAFT_RODS, KIND_TITLE, type DraftRod, type RodKind } from "../rodsDraft";

const KINDS: RodKind[] = ["float", "spin", "sea"];
const coins = (n: number) => (n === 0 ? "бесплатно" : `${n.toLocaleString("ru-RU")} монет`);

/** Черновик линейки удилищ, как они выглядят в магазине и в руках: открыть /?demo=rods */
export function RodsDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Удилища: {DRAFT_RODS.length} за монеты</h1>
        <p>Одна база, вид задаётся параметрами: бланк, рукоять, обмотки, кольца, толщина. Катушки отдельно.</p>
      </header>

      {KINDS.map((kind) => {
        const rods = DRAFT_RODS.filter((r) => r.kind === kind);
        // в руках показываем первое, среднее и последнее удилище вида
        const picks = [rods[0]!, rods[Math.floor(rods.length / 2)]!, rods[rods.length - 1]!];
        return (
          <section className="demo-kind" key={kind} data-kind={kind}>
            <h2>{KIND_TITLE[kind].title} · {rods.length}</h2>
            <p className="demo-note">{KIND_TITLE[kind].note}</p>
            <ul className="demo-rules">
              <li><b>Приманки:</b> {KIND_TITLE[kind].baits}.</li>
              <li><b>Где ловит:</b> {KIND_TITLE[kind].waters}.</li>
            </ul>
            <div className="list demo-list">
              <section>
                {rods.map((r) => (
                  <div className="row demo-row" key={r.id}>
                    <RodStrip look={r.look} />
                    <span className="grow"><b>{r.name.ru}</b><small className="demo-en">{r.name.en}</small><small>уровень {r.level} · до {r.maxKg} кг</small></span>
                    <span className="demo-price">{coins(r.price)}</span>
                  </div>
                ))}
              </section>
            </div>
            <div className="demo-grid demo-hands">
              {picks.map((r) => <InHand key={r.id} rod={r} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function InHand({ rod }: { rod: DraftRod }) {
  // с поплавком стоим в ожидании, без поплавка показываем проводку: леска уходит прямо в воду
  const view = useRef<SceneView>(rod.kind === "float" ? { mode: "float", far: 0, tension: 0, surging: false } : { mode: "fight", far: 0.7, tension: rod.kind === "sea" ? 0.6 : 0.35, surging: false });
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  return (
    <figure>
      <div className="demo-scene">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={10} rodSource={source} />
      </div>
      <figcaption>{rod.name.ru}<small>{rod.name.en} · уровень {rod.level}</small></figcaption>
    </figure>
  );
}
