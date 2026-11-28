import { useState } from "react";
import type { Gear } from "@bite/shared";

/**
 * Картинка снасти. Если есть нарисованная (public/gear/<id>.png), показывается она;
 * иначе рисунок строится кодом по типу снасти и её цветам (поле tint в данных).
 */
export function GearArt({ gear, size = 52 }: { gear: Gear; size?: number }) {
  // Удилище длинное и тонкое: для него ищем сначала широкую картинку <id>.wide.png на всю строку
  const [wide, setWide] = useState(gear.slot === "rod");
  const [noImg, setNoImg] = useState(false);
  if (wide) {
    return (
      <span className="gearart wide">
        <img src={`/gear/${gear.id}.wide.png`} alt="" draggable={false} onError={() => setWide(false)} />
      </span>
    );
  }
  return (
    <span className={`gearart ${gear.premium ? "premium" : ""}`} style={{ width: size, height: size }}>
      {noImg
        ? <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">{draw(gear)}</svg>
        : <img src={`/gear/${gear.id}.png`} alt="" draggable={false} onError={() => setNoImg(true)} />}
    </span>
  );
}

const DEFAULT_TINT: Record<Gear["slot"], [string, string]> = {
  rod: ["#8a6a3f", "#c9a36a"], reel: ["#8c8f94", "#5a3d22"], line: ["#dfe9ee", "#9fb3bd"], hook: ["#c9ced6", "#8a9099"], bait: ["#e7b0a0", "#b5715f"]
};

function draw(g: Gear) {
  const [c, a] = g.tint ?? DEFAULT_TINT[g.slot];
  switch (g.slot) {
    case "rod":
      return (
        <g>
          {/* бланк сужается к кончику */}
          <path d="M7 43.5 L9.5 46 L44.6 5.2 L44 4.6Z" fill={c} />
          <path d="M7 43.5 L8 44.5 L44.3 4.9 L44 4.6Z" fill="#fff" opacity=".25" />
          {/* рукоять и катушкодержатель */}
          <path d="M4.5 41.5 L10 47 L18 38.5 L13.2 33.7Z" fill={a} />
          <path d="M11.5 35.6 L16.2 40.4" stroke="#0008" strokeWidth="1" />
          <path d="M4.5 41.5 L7 44 L15.4 35.9 L13.2 33.7Z" fill="#fff" opacity=".18" />
          {/* кольца */}
          {[[22, 30], [29, 22], [35.5, 14.6], [40.5, 9]].map(([x, y], i) => (
            <circle key={i} cx={x! + 1.6} cy={y! + 1.4} r={2 - i * 0.3} fill="none" stroke="#e8edf2" strokeWidth=".9" />
          ))}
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
