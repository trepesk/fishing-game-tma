import { useMemo, useRef } from "react";
import { RODS, LOCATION_BY_ID } from "@bite/shared";
import { Scene, type SceneView } from "../components/Scene";
import { StrikeZone } from "../components/StrikeZone";
import { RetrieveMeter } from "../components/RetrieveMeter";
import { renderRod } from "../rodArt";

const LABELS = { slow: "Приманка тонет", good: "Приманка играет", fast: "Слишком быстро" };

/** Активная проводка приманкой на спиннинге и морском удилище. Открыть /?demo=retrieve */
export function RetrieveDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Проводка приманки</h1>
        <p>Заброс на 80–100 м, приманку ведём до берега. Зажатый экран крутит катушку, отпущенный тормозит. Рыба берёт только играющую приманку (метка в зелёной зоне) и может клюнуть на любой дистанции: бой начинается с того расстояния, где клюнула, у берега вытащить легко.</p>
      </header>
      <div className="demo-grid demo-hands strike-demo">
        <Phone kind="spin" loc="alder_creek" speed={0.5} lo={0.3} hi={0.72} left={0.62} caption="Спиннинг: приманка играет" note="Ровная проводка в зелёной зоне, копится шанс поклёвки" />
        <Phone kind="spin" loc="alder_creek" speed={0.9} lo={0.3} hi={0.72} left={0.35} caption="Спиннинг: слишком быстро" note="Рыба не успевает за приманкой, шанс не копится, приманка быстрее подходит к берегу" />
        <Phone kind="sea" loc="stone_cape" speed={0.3} lo={0.18} hi={0.46} left={0.8} caption="Море: пилькер" note="У тяжёлой морской приманки зона ниже и уже: работать короткими подтяжками" />
      </div>
    </div>
  );
}

function Phone({ kind, loc, speed, lo, hi, left, caption, note }: { kind: "spin" | "sea"; loc: string; speed: number; lo: number; hi: number; left: number; caption: string; note: string }) {
  const view = useRef<SceneView>({ mode: "float", far: left, bare: true, retrieve: speed, tension: 0, surging: false });
  const rod = RODS.find((r) => r.kind === kind && !r.premium && r.minLevel > 10) ?? RODS.find((r) => r.kind === kind)!;
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  const l = LOCATION_BY_ID[loc]!;
  return (
    <figure>
      <div className="demo-scene fishing">
        <Scene view={view} palette={0} locationId={l.art ?? l.id} bgHorizon={l.bgHorizon} bgFocusX={l.bgFocusX} bottomInset={130} rodSource={source} />
        <RetrieveMeter speed={speed} lo={lo} hi={hi} meters={`${Math.round(left * (kind === "sea" ? 100 : 90))} м`} labels={LABELS} />
        <div className="overlay" style={{ paddingBottom: 8 }}>
          <StrikeZone state="wait" text="Зажмите экран: проводка" sub="Держите метку в салатовой зоне" pullOut="Достать" />
        </div>
      </div>
      <figcaption>{caption}<small>{note}</small></figcaption>
    </figure>
  );
}
