import { useEffect, useMemo, useRef } from "react";
import { RODS } from "@bite/shared";
import { Scene, type SceneView } from "../components/Scene";
import { renderRod } from "../rodArt";
import { drawFloat, FLOATS, type FloatStyle } from "../floatArt";

/** Варианты поплавка: крупно и в сцене (покой и поклёвка). Открыть /?demo=floats */
export function FloatsDemo() {
  return (
    <div className="rodsdemo floatsdemo">
      <header>
        <h1>Поплавки: {FLOATS.length} варианта</h1>
        <p>Нарисованы кодом, как удилища и катушки. Под водой корпус виден бледно и колышется, на воде мениск и отражение.</p>
      </header>
      {FLOATS.map((f) => (
        <section className="demo-kind" key={f.id} data-float={f.id}>
          <h2>{f.name}</h2>
          <div className="demo-grid demo-hands">
            <figure><CloseUp st={f} /><figcaption>Крупно</figcaption></figure>
            <figure><InScene st={f} mode="float" /><figcaption>В покое</figcaption></figure>
            <figure><InScene st={f} mode="bite" /><figcaption>Поклёвка</figcaption></figure>
          </div>
        </section>
      ))}
    </div>
  );
}

function CloseUp({ st }: { st: FloatStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext("2d")!;
    let raf = 0;
    const draw = (now: number) => {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wy = H * 0.62;
      const sky = ctx.createLinearGradient(0, 0, 0, wy);
      sky.addColorStop(0, "#f6c98a"); sky.addColorStop(1, "#e9d8b8");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, wy);
      const water = ctx.createLinearGradient(0, wy, 0, H);
      water.addColorStop(0, "#6f9aa0"); water.addColorStop(1, "#2f5560");
      ctx.fillStyle = water; ctx.fillRect(0, wy, W, H - wy);
      const t = now / 1000;
      const s = H / 62;
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5;
      const r = 9 * s + Math.sin(t * 2) * s;
      ctx.beginPath(); ctx.ellipse(W / 2, wy + s, r, r * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
      const at = drawFloat(ctx, st, W / 2, wy + Math.sin(t * 2) * 0.6 * s, s, 0, t, Math.sin(t * 1.3) * 0.03);
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(at.x, at.y); ctx.quadraticCurveTo(at.x + W * 0.25, at.y + (st.attach === "top" ? -10 : 2), W, at.y - H * 0.45); ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [st]);
  return <div className="demo-scene"><canvas ref={ref} className="scene" /></div>;
}

function InScene({ st, mode }: { st: FloatStyle; mode: "float" | "bite" }) {
  const view = useRef<SceneView>({ mode, far: 0, tension: 0, surging: false });
  const rod = RODS.filter((r) => r.kind === "float" && !r.premium).at(-1)!;
  const source = useMemo(() => renderRod((st.pearl ? RODS.find((r) => r.kind === "float" && r.premium) ?? rod : rod).look, true), [st, rod]);
  return (
    <div className="demo-scene">
      <Scene view={view} palette={0} locationId="reed_pond" bgHorizon={0.48} bottomInset={10} rodSource={source} floatStyle={st} />
    </div>
  );
}
