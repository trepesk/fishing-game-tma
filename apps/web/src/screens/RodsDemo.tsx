import { useMemo, useRef } from "react";
import { RODS, type Rod, type RodKind } from "@bite/shared";
import { RodStrip } from "../components/GearArt";
import { Scene, type SceneView } from "../components/Scene";
import { renderRod } from "../rodArt";
import { FLOAT_BY_ID } from "../floatArt";
import { PearlCard, PearlShelf } from "../components/PearlCard";

const KINDS: { kind: RodKind; title: string }[] = [
  { kind: "float", title: "Поплавочные" }, { kind: "spin", title: "Спиннинги" }, { kind: "sea", title: "Морские" }
];
const price = (r: Rod) => (r.price === 0 ? "бесплатно" : `${r.price.toLocaleString("ru-RU")} ${r.premium ? "жемчуга" : "монет"}`);

/** Все удилища игры, как они выглядят в магазине и в руках: открыть /?demo=rods */
export function RodsDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Удилища: {RODS.length}</h1>
        <p>Одна база, вид задаётся параметрами в данных: бланк, рукоять, обмотки, кольца, толщина. Катушки отдельно.</p>
      </header>

      {KINDS.map(({ kind, title }) => {
        const rods = RODS.filter((r) => r.kind === kind && !r.premium);
        const pearls = RODS.filter((r) => r.kind === kind && r.premium);
        // в руках: последнее монетное и оба жемчужных
        const picks: Rod[] = [rods[rods.length - 1]!, ...pearls];
        return (
          <section className="demo-kind" key={kind} data-kind={kind}>
            <h2>{title} · {rods.length} + {pearls.length} за жемчуг</h2>
            <PearlShelf>
              {pearls.map((r) => (
                <PearlCard key={r.id} wide role={r.role!} name={r.name.ru} en={r.name.en} level={r.minLevel} price={r.price}
                  stats={`до ${r.maxKg} кг`} art={<RodStrip look={r.look} />} />
              ))}
            </PearlShelf>
            <div className="list demo-list">
              <section>
                {rods.map((r) => (
                  <div className="row demo-row" key={r.id}>
                    <RodStrip look={r.look} />
                    <span className="grow"><b>{r.name.ru}</b><small className="demo-en">{r.name.en}</small><small>уровень {r.minLevel} · до {r.maxKg} кг</small></span>
                    <span className="demo-price">{price(r)}</span>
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

function InHand({ rod }: { rod: Rod }) {
  const view = useRef<SceneView>({ mode: "float", far: rod.kind === "spin" ? 0.7 : 0, bare: rod.kind !== "float", tension: 0, surging: false });
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  return (
    <figure>
      <div className="demo-scene">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={10} rodSource={source} floatStyle={rod.premium ? FLOAT_BY_ID.pearl : FLOAT_BY_ID.classic} />
      </div>
      <figcaption>{rod.name.ru}<small>{rod.name.en} · уровень {rod.minLevel}</small></figcaption>
    </figure>
  );
}
