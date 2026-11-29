import { useEffect, useRef, useState } from "react";
import type { Gear, LineLook, ReelLook, RodLook } from "@bite/shared";
import { renderLine } from "../lineArt";
import { renderReel } from "../reelArt";
import { renderRod } from "../rodArt";

/**
 * Картинка снасти. Удилище рисуется кодом по его параметрам (look) и идёт полосой на всю строку.
 * Для остальных: если есть нарисованная (public/gear/<id>.png), показывается она,
 * иначе рисунок строится кодом по типу снасти и её цветам (поле tint в данных).
 */
export function RodStrip({ look, className = "" }: { look: RodLook; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const src = renderRod(look);
    const cv = ref.current!;
    cv.width = src.width; cv.height = src.height;
    cv.getContext("2d")!.drawImage(src, 0, 0);
  }, [look]);
  return <span className={`gearart wide ${className}`}><canvas ref={ref} /></span>;
}

/** Катушка, нарисованная кодом по её параметрам (look). stub: показать кусок удилища, на котором она стоит. */
export function ReelCanvas({ look, size, stub = false }: { look: ReelLook; size: number; stub?: boolean }) {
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

export function LineCanvas({ look, size }: { look: LineLook; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const px = Math.round(size * Math.min(3, window.devicePixelRatio || 1));
    const src = renderLine(look, px);
    const cv = ref.current!;
    cv.width = px; cv.height = px;
    cv.getContext("2d")!.drawImage(src, 0, 0);
  }, [look, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

export function GearArt({ gear, size = 52 }: { gear: Gear; size?: number }) {
  const [noImg, setNoImg] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (gear.slot === "rod") return <RodStrip look={gear.look} />;
  if (gear.slot === "reel") {
    return <span className={`gearart ${gear.premium ? "premium" : ""}`} style={{ width: size, height: size }}><ReelCanvas look={gear.look} size={Math.round(size * 0.92)} /></span>;
  }
  if (gear.slot === "line") {
    return <span className={`gearart ${gear.premium ? "premium" : ""}`} style={{ width: size, height: size }}><LineCanvas look={gear.look} size={Math.round(size * 0.92)} /></span>;
  }
  return (
    <span className={`gearart ${gear.premium ? "premium" : ""} ${!noImg && !loaded ? "loading" : ""}`} style={{ width: size, height: size }}>
      {noImg
        ? <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">{draw(gear)}</svg>
        : <img src={`/gear/${gear.id}.png`} alt="" draggable={false} onError={() => setNoImg(true)} onLoad={() => setLoaded(true)}
            ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true); }} />}
    </span>
  );
}

const DEFAULT_TINT: Record<Gear["slot"], [string, string]> = {
  rod: ["#8a6a3f", "#c9a36a"], reel: ["#8c8f94", "#5a3d22"], line: ["#dfe9ee", "#9fb3bd"], hook: ["#c9ced6", "#8a9099"], bait: ["#e7b0a0", "#b5715f"], landing: ["#9aa7b4", "#8a6a3f"], chum: ["#b98a55", "#7a5a34"]
};

function draw(g: Gear) {
  const [c, a] = g.tint ?? DEFAULT_TINT[g.slot];
  switch (g.slot) {
    case "rod":
      return null;
    case "chum":
      return (
        <g>
          <path d="M12 18 Q9 40 16 43 H32 Q39 40 36 18 Z" fill={c} stroke="#0006" strokeWidth=".8" />
          <path d="M15 18 Q24 12 33 18 Q24 22 15 18Z" fill={a} />
          <path d="M19 12 Q24 16 29 12" fill="none" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
          {[[19, 28], [27, 26], [23, 34], [30, 35], [17, 37]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill={g.premium ? "#e9e4ff" : "#f3dfb8"} />)}
        </g>
      );
    case "landing":
      if (g.kind === "net") return (
        <g>
          <path d="M8 42 L24 26" stroke={a} strokeWidth="3.4" strokeLinecap="round" />
          <ellipse cx="31" cy="17" rx="12" ry="11" fill="#ffffff22" stroke={c} strokeWidth="2.6" />
          {[-6, 0, 6].map((d) => <path key={d} d={`M${31 + d} 7 V27`} stroke={c} strokeWidth=".8" opacity=".7" />)}
          {[11, 17, 23].map((y) => <path key={y} d={`M20 ${y} H42`} stroke={c} strokeWidth=".8" opacity=".7" />)}
        </g>
      );
      if (g.kind === "gaff") return (
        <g>
          <path d="M8 42 L34 12" stroke={a} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M34 12 Q42 4 42 16 Q41 24 33 23" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
      return (
        <g>
          <path d="M7 43 L36 12" stroke={a} strokeWidth="3" strokeLinecap="round" />
          <path d="M42 5 L40 18 L36 12 L29 9 Z" fill={c} stroke="#0006" strokeWidth=".6" />
          <path d="M30 18 L26 15 M33 21 L29 19" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case "reel": {
      const spinning = g.reelSpeed >= 1.4;
      return spinning ? (
        <g>
          <path d="M20 6h8v9h-8z" fill={a} />
          <rect x="12" y="14" width="24" height="18" rx="6" fill={c} />
          <rect x="12" y="14" width="24" height="7" rx="3.5" fill="#fff" opacity=".14" />
          <ellipse cx="24" cy="37" rx="11" ry="5" fill={a} />
          <ellipse cx="24" cy="35.5" rx="11" ry="5" fill={c} stroke="#0006" strokeWidth=".6" />
          <ellipse cx="24" cy="35.5" rx="6.5" ry="2.6" fill="#e9f2f7" opacity=".85" />
          <path d="M36 23h6v8" fill="none" stroke={a} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="42" cy="32.5" r="2.6" fill={a} stroke="#0006" strokeWidth=".6" />
        </g>
      ) : (
        <g>
          <path d="M21 4h6v8h-6z" fill={a} />
          <circle cx="24" cy="27" r="15" fill={c} stroke="#0006" strokeWidth=".8" />
          <circle cx="24" cy="27" r="10.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" />
          {[0, 60, 120, 180, 240, 300].map((d) => <circle key={d} cx={24 + 7 * Math.cos((d * Math.PI) / 180)} cy={27 + 7 * Math.sin((d * Math.PI) / 180)} r="1.7" fill="#0005" />)}
          <circle cx="24" cy="27" r="2.6" fill={a} />
          <circle cx="33" cy="19" r="2.4" fill={a} stroke="#0006" strokeWidth=".6" />
        </g>
      );
    }
    case "line":
      return (
        <g>
          <ellipse cx="24" cy="36" rx="16" ry="6" fill="#39424d" />
          <rect x="12" y="13" width="24" height="23" fill={c} />
          {[16, 20, 24, 28, 32].map((y) => <path key={y} d={`M12 ${y} Q24 ${y + 4} 36 ${y}`} fill="none" stroke={a} strokeWidth=".9" />)}
          <ellipse cx="24" cy="13" rx="16" ry="6" fill="#4b5663" stroke="#0006" strokeWidth=".6" />
          <ellipse cx="24" cy="13" rx="5" ry="1.9" fill="#1c232b" />
          <path d="M36 30 Q44 32 42 42" fill="none" stroke={c} strokeWidth="1.1" strokeLinecap="round" />
        </g>
      );
    case "hook": {
      // Размер крючка растёт с весом рыбы, на которую он рассчитан
      const k = g.maxKg <= 2 ? 0.72 : g.maxKg <= 6 ? 0.88 : 1.05;
      return (
        <g transform={`translate(24 24) scale(${k}) translate(-24 -24)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 9v19a8.5 8.5 0 0 1-17 0v-3" stroke={a} strokeWidth="4.2" />
          <path d="M27 9v19a8.5 8.5 0 0 1-17 0v-3" stroke={c} strokeWidth="2.6" />
          <path d="M10 25.5l5 3.2" stroke={c} strokeWidth="2" />
          <circle cx="27" cy="7" r="2.6" stroke={c} strokeWidth="2" />
        </g>
      );
    }
    case "bait":
      return BAIT_ART[g.id] ?? (
        <g>
          <rect x="13" y="16" width="22" height="24" rx="5" fill={c} stroke="#0005" strokeWidth=".8" />
          <rect x="11" y="10" width="26" height="8" rx="3" fill={a} />
        </g>
      );
  }
}

const BAIT_ART: Record<string, JSX.Element> = {
  bait_worm: (
    <g fill="none" strokeLinecap="round">
      <path d="M8 30c4-10 8 6 13-3s7-12 11-6 3 10 8 6" stroke="#b5604f" strokeWidth="6.4" />
      <path d="M8 30c4-10 8 6 13-3s7-12 11-6 3 10 8 6" stroke="#e79a86" strokeWidth="4.6" />
      <path d="M17 26.5l1.5 3M20 23.5l2 2.6M25 18.6l2.4 2M35 23l-2.6 1.8" stroke="#b5604f" strokeWidth="1" />
    </g>
  ),
  bait_bread: (
    <g>
      <path d="M9 22c-3-9 6-13 15-13s18 4 15 13v15a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z" fill="#c98f4a" />
      <path d="M12.5 23c-2-6.5 4.5-10 11.5-10s13.5 3.5 11.5 10v12.5a1.5 1.5 0 0 1-1.5 1.5H14a1.5 1.5 0 0 1-1.5-1.5Z" fill="#f5e3bd" />
      {[[19, 22], [27, 19], [24, 28], [31, 27], [18, 31]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill="#e2c891" />)}
    </g>
  ),
  bait_maggot: (
    <g stroke="#b9a777" strokeWidth=".8">
      {[[14, 18, 20], [28, 14, -30], [22, 28, 60], [34, 27, 10], [14, 34, -15], [30, 37, 35]].map(([x, y, r], i) => (
        <g key={i} transform={`rotate(${r} ${x} ${y})`}>
          <rect x={x! - 6} y={y! - 2.8} width="12" height="5.6" rx="2.8" fill="#f3ead0" />
          <path d={`M${x! - 2} ${y! - 2.8}v5.6M${x! + 2} ${y! - 2.8}v5.6`} strokeWidth=".6" />
        </g>
      ))}
    </g>
  ),
  bait_corn: (
    <g stroke="#b98a12" strokeWidth=".8">
      {[[16, 16], [27, 13], [36, 21], [13, 28], [24, 25], [33, 33], [20, 37]].map(([x, y], i) => (
        <g key={i}>
          <path d={`M${x! - 4.5} ${y! - 3}q4.5-4 9 0v5q-4.5 5-9 0Z`} fill="#f6c530" />
          <path d={`M${x! - 2} ${y! - 2}q2-1.5 4 0`} fill="none" stroke="#fff" strokeOpacity=".7" />
        </g>
      ))}
    </g>
  ),
  bait_livebait: (
    <g>
      <path d="M6 24c6-9 18-10 27-3l7-6v18l-7-6c-9 7-21 6-27-3Z" fill="#9fb7c4" stroke="#0005" strokeWidth=".8" />
      <path d="M8 24.5c6 5 16 6 24 1.5" fill="none" stroke="#e9f2f7" strokeWidth="2" opacity=".8" />
      <path d="M19 17.5l5-4 3 4.5Z" fill="#7d97a5" />
      <circle cx="13" cy="22.5" r="1.9" fill="#10161c" /><circle cx="13.5" cy="22" r=".6" fill="#fff" />
    </g>
  )
};
