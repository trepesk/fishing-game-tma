import { useMemo, useRef } from "react";
import { GEAR, type Rod } from "@bite/shared";
import { RodStrip } from "../components/GearArt";
import { Scene, type SceneView } from "../components/Scene";
import { renderRod } from "../rodArt";

const RODS = GEAR.filter((g): g is Rod => g.slot === "rod");

/** Все удилища игры, как они выглядят в магазине и в руках: открыть /?demo=rods */
export function RodsDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Удилища</h1>
        <p>Одна база, вид задаётся параметрами в данных: бланк, рукоять, обмотки, кольца, толщина.</p>
      </header>

      <h2>В магазине</h2>
      <div className="list demo-list">
        <section>
          {RODS.map((r) => (
            <div className="row demo-row" key={r.id}>
              <RodStrip look={r.look} />
              <span className="grow"><b>{r.name.ru}</b><small>уровень {r.minLevel}, до {r.maxKg} кг</small></span>
            </div>
          ))}
        </section>
      </div>

      <h2>На рыбалке</h2>
      <div className="demo-grid">
        {RODS.map((r, i) => <InHand key={r.id} rod={r} pull={i % 2 === 1} />)}
      </div>
    </div>
  );
}

function InHand({ rod, pull }: { rod: Rod; pull: boolean }) {
  const view = useRef<SceneView>(pull ? { mode: "fight", far: 0.6, tension: 0.6, surging: false } : { mode: "float", far: 0, tension: 0, surging: false });
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  return (
    <figure>
      <div className="demo-scene">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={10} rodSource={source} />
      </div>
      <figcaption>{rod.name.ru}</figcaption>
    </figure>
  );
}
