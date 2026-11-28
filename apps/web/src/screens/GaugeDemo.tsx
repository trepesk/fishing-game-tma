import { useEffect, useRef, useState } from "react";
import { Gauge, type GaugeVariant } from "../components/Gauge";
import { Scene, type SceneView } from "../components/Scene";

const VARIANTS: { id: GaugeVariant; title: string; note: string }[] = [
  { id: "h-glass", title: "1. Стеклянная плашка", note: "Одна матовая плашка: тонкая линия, риска, дистанция справа." },
  { id: "h-hair", title: "2. Волосяная линия", note: "Без подложки. Точка светится цветом зоны, в которой стоит." },
  { id: "h-glow", title: "3. Проявление", note: "Стеклянная дорожка, цвет виден только вокруг бегунка. Края помечены красным." }
];

/** Демо шкалы натяжения: открыть /?demo=gauge. Бегунок ходит сам, чтобы были видны все зоны. */
export function GaugeDemo() {
  const [t, setT] = useState(0.5);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const s = (now - start) / 1000;
      setT(0.5 + 0.47 * Math.sin(s * 0.9) * Math.cos(s * 0.23));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const fixed = Number(new URLSearchParams(location.search).get("t"));
  const tension = fixed > 0 ? fixed : t;
  return (
    <div className="rodsdemo">
      <header>
        <h1>Шкала натяжения</h1>
        <p>Зелёная середина, к краям через жёлтый в красный. На самом краю рыба сходит или леска рвётся сразу.</p>
      </header>
      <div className="demo-grid gauge-grid">
        {VARIANTS.map((v) => <Card key={v.id} variant={v.id} title={v.title} note={v.note} tension={tension} />)}
      </div>
    </div>
  );
}

function Card({ variant, title, note, tension }: { variant: GaugeVariant; title: string; note: string; tension: number }) {
  const view = useRef<SceneView>({ mode: "fight", far: 0.6, tension, surging: false });
  view.current.tension = tension;
  return (
    <figure>
      <div className="demo-scene gauge-scene">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={90} rodId="rod_glass" />
        <Gauge variant={variant} tension={tension} distance={12.4} unit="м" label="Натяжение" />
        <button className="big reel">Тянуть</button>
      </div>
      <figcaption>{title}<small>{note}</small></figcaption>
    </figure>
  );
}
