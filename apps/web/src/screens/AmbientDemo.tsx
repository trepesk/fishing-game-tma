import { useMemo, useRef } from "react";
import { RODS, LOCATION_BY_ID } from "@bite/shared";
import { Scene, type SceneView } from "../components/Scene";
import { renderRod } from "../rodArt";
import { FLOATS } from "../floatArt";
import { AMBIENT } from "../ambient";

/** Живой фон локаций. Открыть /?demo=ambient (все с эффектами) или /?demo=ambient&loc=reed_pond (одна на весь экран) */
export function AmbientDemo() {
  const one = new URLSearchParams(location.search).get("loc");
  const ids = one ? [one] : Object.keys(AMBIENT);
  if (one) return <div style={{ position: "fixed", inset: 0 }}><Phone id={one} /></div>;
  return (
    <div className="rodsdemo">
      <header>
        <h1>Живые локации</h1>
        <p>Эффекты рисуются кодом поверх той же картинки: рябь, блики, огни, птицы, снег. Ноль лишних мегабайт.</p>
      </header>
      <div className="demo-grid">
        {ids.map((id) => <figure key={id}><div className="demo-scene"><Phone id={id} /></div><figcaption>{LOCATION_BY_ID[id]?.name.ru ?? id}</figcaption></figure>)}
      </div>
    </div>
  );
}

function Phone({ id }: { id: string }) {
  const l = LOCATION_BY_ID[id];
  const view = useRef<SceneView>({ mode: "float", far: 0, tension: 0, surging: false });
  const rod = RODS.filter((r) => r.kind === "float" && !r.premium).at(-1)!;
  const source = useMemo(() => renderRod(rod.look, true), [rod]);
  return <Scene view={view} palette={0} locationId={l?.art ?? id} bgHorizon={l?.bgHorizon} bgFocusX={l?.bgFocusX} bottomInset={150} rodSource={source} floatStyle={FLOATS[0]} />;
}
