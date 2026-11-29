import { useEffect, useRef } from "react";
import type { RodKind } from "@bite/shared";
import { DEMO_REELS, type DemoReel } from "../demo/reels";
import { renderReel, type ReelLook } from "../reelArt";
import { PearlCard, PearlShelf } from "../components/PearlCard";

const KINDS: { kind: RodKind; title: string; note: string }[] = [
  { kind: "float", title: "Поплавочные", note: "Проводочные (инерционные) и лёгкие безынерционные. Ставятся на поплавочные удилища." },
  { kind: "spin", title: "Спиннинговые", note: "Безынерционные и кастинговые мультипликаторы. Ставятся на спиннинги." },
  { kind: "sea", title: "Морские", note: "Крупные безынерционные для пирса и сёрфа, мультипликаторы со звездой и с рычажным фрикционом." }
];
const price = (r: DemoReel) => (r.price === 0 ? "бесплатно" : `${r.price.toLocaleString("ru-RU")} ${r.premium ? "жемчуга" : "монет"}`);

function ReelCanvas({ look, size, stub = true }: { look: ReelLook; size: number; stub?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const px = Math.round(size * Math.min(3, window.devicePixelRatio || 1));
    const src = renderReel(look, px, stub);
    const cv = ref.current!;
    cv.width = px; cv.height = px;
    cv.getContext("2d")!.drawImage(src, 0, 0);
  }, [look, size, stub]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

/** Все катушки, как они выглядят в магазине и крупно: открыть /?demo=reels */
export function ReelsDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Катушки: {DEMO_REELS.length}</h1>
        <p>Нарисованы кодом, как удилища: тип катушки и цвета заданы параметрами в данных. Пока только демо, в игру не встроены.</p>
      </header>
      {KINDS.map(({ kind, title, note }) => {
        const reels = DEMO_REELS.filter((r) => r.kind === kind && !r.premium);
        const pearls = DEMO_REELS.filter((r) => r.kind === kind && r.premium);
        return (
          <section className="demo-kind" key={kind} data-kind={kind}>
            <h2>{title} · {reels.length} + {pearls.length} за жемчуг</h2>
            <p className="demo-note">{note}</p>
            <PearlShelf>
              {pearls.map((r) => (
                <PearlCard key={r.id} role={r.role!} name={r.name.ru} en={r.name.en} level={r.minLevel} price={r.price}
                  stats={`до ${r.maxKg} кг · ×${r.reelSpeed} · ${Math.round(r.drag * 100)}%`}
                  art={<ReelCanvas look={r.look} size={96} stub={false} />} />
              ))}
            </PearlShelf>
            <div className="list demo-list">
              <section>
                {reels.map((r) => (
                  <div className="row demo-row reel-row" key={r.id}>
                    <span className={`gearart reel-icon ${r.premium ? "premium" : ""}`}><ReelCanvas look={r.look} size={64} stub={false} /></span>
                    <span className="grow">
                      <b>{r.name.ru}</b>{r.premium && <small className="demo-en"> жемчуг</small>}
                      <small className="demo-en">{r.name.en}</small>
                      <small>уровень {r.minLevel} · до {r.maxKg} кг · подмотка ×{r.reelSpeed} · фрикцион {Math.round(r.drag * 100)}%</small>
                    </span>
                    <span className="demo-price">{price(r)}</span>
                  </div>
                ))}
              </section>
            </div>
            <div className="reel-grid">
              {[...pearls, ...reels].map((r) => (
                <figure key={r.id} className={r.premium ? "pearl-fig" : ""}>
                  <ReelCanvas look={r.look} size={150} />
                  <figcaption>{r.name.ru}<small>уровень {r.minLevel} · класс {r.look.tier}</small></figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
