import { useMemo, useRef } from "react";
import { RODS } from "@bite/shared";
import { Scene, type SceneView } from "../components/Scene";
import { BiteVignette, StrikeZone } from "../components/StrikeZone";
import { renderRod } from "../rodArt";
import { FLOAT_BY_ID } from "../floatArt";

/** Подсечка тапом по экрану: как выглядит ожидание и поклёвка. Открыть /?demo=strike */
export function StrikeDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Подсечка тапом по экрану</h1>
        <p>Кнопки нет: на её месте зона-подсказка. На поклёвке подсекает тап в любом месте экрана.</p>
      </header>
      <div className="demo-grid demo-hands strike-demo">
        <Phone state="wait" caption="Ждём поклёвку" note="Тап по воде ничего не делает, достать можно маленькой кнопкой" />
        <Phone state="bite" caption="Поклёвка" note="Зона вспыхивает, по краям мигает виньетка, тап где угодно подсекает" />
        <Phone state="spin" caption="Спиннинг, проводка" note="Зажатый экран ведёт приманку, на поклёвке так же тап" />
      </div>
    </div>
  );
}

function Phone({ state, caption, note }: { state: "wait" | "bite" | "spin"; caption: string; note: string }) {
  const spin = state === "spin";
  const view = useRef<SceneView>({ mode: state === "bite" ? "bite" : "float", far: spin ? 0.6 : 0, bare: spin, tension: 0, surging: false });
  const rod = RODS.find((r) => r.kind === (spin ? "spin" : "float") && !r.premium)!;
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  return (
    <figure>
      <div className="demo-scene fishing">
        <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={90} rodSource={source} floatStyle={FLOAT_BY_ID.classic} />
        {state === "bite" && <BiteVignette />}
        {state === "bite" && <span className="tap-ripple demo-ripple" style={{ left: "38%", top: "40%" }} />}
        <div className="overlay" style={{ paddingBottom: 8 }}>
          <StrikeZone state={state === "bite" ? "bite" : "wait"} text={state === "bite" ? "Подсекай! Тап по экрану" : spin ? "Зажмите экран: проводка" : "Ждём поклёвку"} pullOut="Достать" />
        </div>
      </div>
      <figcaption>{caption}<small>{note}</small></figcaption>
    </figure>
  );
}
