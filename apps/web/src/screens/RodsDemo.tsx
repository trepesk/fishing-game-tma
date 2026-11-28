import { useEffect, useMemo, useRef, useState } from "react";
import { Scene, type SceneView } from "../components/Scene";
import { DEMO_RODS, renderRod, type ReelSpec, type RodSpec } from "../rodArt";

/** Демо удилищ, нарисованных кодом: открыть /?demo=rods */
export function RodsDemo() {
  const [withReel, setWithReel] = useState(true);
  return (
    <div className="rodsdemo">
      <header>
        <h1>Удилища, нарисованные кодом</h1>
        <p>Одна база, вид задаётся параметрами: бланк, рукоять, обмотки, кольца, толщина, катушка.</p>
        <div className="seg">
          <button className={withReel ? "on" : ""} onClick={() => setWithReel(true)}>С катушкой</button>
          <button className={!withReel ? "on" : ""} onClick={() => setWithReel(false)}>Без катушки</button>
        </div>
      </header>

      <h2>В магазине</h2>
      <div className="list demo-list">
        <section>
          {DEMO_RODS.map((r) => (
            <div className="row demo-row" key={r.name}>
              <Strip spec={r.spec} reel={withReel ? r.reel : null} />
              <span className="grow"><b>{r.name}</b><small>уровень {r.level}</small></span>
            </div>
          ))}
        </section>
      </div>

      <h2>На рыбалке</h2>
      <div className="demo-grid">
        {DEMO_RODS.map((r, i) => <InHand key={r.name} name={r.name} spec={r.spec} reel={withReel ? r.reel : null} pull={i % 2 === 1} />)}
      </div>
    </div>
  );
}

function Strip({ spec, reel }: { spec: RodSpec; reel: ReelSpec | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const src = renderRod(spec, reel);
    const cv = ref.current!;
    cv.width = src.width; cv.height = src.height;
    cv.getContext("2d")!.drawImage(src, 0, 0);
  }, [spec, reel]);
  return <span className="gearart wide demo-strip"><canvas ref={ref} /></span>;
}

function InHand({ name, spec, reel, pull }: { name: string; spec: RodSpec; reel: ReelSpec | null; pull: boolean }) {
  const view = useRef<SceneView>(pull ? { mode: "fight", far: 0.6, tension: 0.6, surging: false } : { mode: "float", far: 0, tension: 0, surging: false });
  const rod = useMemo(() => renderRod(spec, reel, true), [spec, reel]);
  return (
    <figure>
      <div className="demo-scene">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={10} rodSource={rod} lineTint={reel?.line} />
      </div>
      <figcaption>{name}</figcaption>
    </figure>
  );
}
