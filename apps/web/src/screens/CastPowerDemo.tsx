import { useMemo, useRef } from "react";
import { RODS, LOCATION_BY_ID, castMeters } from "@bite/shared";
import { Scene, type SceneView } from "../components/Scene";
import { StrikeZone } from "../components/StrikeZone";
import { RetrieveMeter } from "../components/RetrieveMeter";
import { CastPower } from "../components/CastPower";
import { renderRod } from "../rodArt";

/** Заброс с выбором силы на спиннинге и морском удилище. Открыть /?demo=castpower */
export function CastPowerDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Сила заброса</h1>
        <p>Зажали кнопку заброса: метка сверху идёт до максимума, потом вниз и снова вверх, пока не отпустите. Где отпустили, на столько и заброс. Дальше обычная проводка с этой дистанции.</p>
      </header>
      <div className="demo-grid demo-hands strike-demo">
        <Phone step="charge" power={0.45} caption="Зажали: выбираем силу" note="Метка бежит по шкале, справа дальность, которая получится" />
        <Phone step="charge" power={0.97} caption="У максимума" note="Метка подсвечивается, дальше она пойдёт обратно вниз" />
        <Phone step="retrieve" power={0.7} caption="Отпустили: заброс на 76 м" note="Приманка летит, и сразу начинается проводка с этой дистанции" />
      </div>
    </div>
  );
}

function Phone({ step, power, caption, note }: { step: "charge" | "retrieve"; power: number; caption: string; note: string }) {
  const m = castMeters("spin", power);
  const view = useRef<SceneView>(step === "charge"
    ? { mode: "idle", far: 0, bare: true, tension: 0, surging: false }
    : { mode: "float", far: 0.9, bare: true, retrieve: 0.45, tension: 0, surging: false });
  const rod = RODS.find((r) => r.kind === "spin" && !r.premium && r.minLevel > 10)!;
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  const l = LOCATION_BY_ID.alder_creek!;
  return (
    <figure>
      <div className="demo-scene fishing">
        <Scene view={view} palette={0} locationId={l.art ?? l.id} bgHorizon={l.bgHorizon} bgFocusX={l.bgFocusX} bottomInset={130} rodSource={source} />
        {step === "charge"
          ? <CastPower power={power} meters={`${m} м`} label={power > 0.92 ? "Максимум!" : "Сила заброса"} />
          : <RetrieveMeter speed={0.45} lo={0.28} hi={0.72} meters={`${m} м`} labels={{ slow: "Приманка тонет", good: "Приманка играет", fast: "Слишком быстро" }} />}
        <div className="overlay" style={{ paddingBottom: 8 }}>
          {step === "charge"
            ? <button className="big charging">Отпустите, чтобы забросить<span className="charge-fill" style={{ clipPath: `inset(0 ${100 - Math.round(power * 100)}% 0 0)` }}>Отпустите, чтобы забросить</span></button>
            : <StrikeZone state="wait" text="Зажмите экран: проводка" sub="Держите метку в салатовой зоне" pullOut="Достать" />}
        </div>
      </div>
      <figcaption>{caption}<small>{note}</small></figcaption>
    </figure>
  );
}
