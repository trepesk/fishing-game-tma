import { FISH_BY_ID, REGIONS, type Location, type Lang, type MsgKey } from "@bite/shared";
import { useState, type CSSProperties } from "react";

/** Серая плашка-скелетон с бегущим бликом */
export const Sk = ({ w, h, r, style }: { w?: number | string; h: number; r?: number; style?: CSSProperties }) =>
  <span className="sk" style={{ width: w ?? "100%", height: h, borderRadius: r, ...style }} />;

/** Экран запуска: поплавок качается на воде, под ним полоска загрузки и совет */
export function Splash({ title, progress, step, tipLabel, tip }: { title: string; progress: number; step: string; tipLabel: string; tip: string }) {
  return (
    <div className="splash2">
      <div className="splash2-scene" aria-hidden="true">
        <div className="splash2-float">
          <svg viewBox="0 0 40 120" width="48" height="144">
            <line x1="20" y1="0" x2="20" y2="22" stroke="currentColor" strokeWidth="1.2" opacity=".5" />
            <path d="M20 22c6 10 9 22 9 32 0 8-4 13-9 13s-9-5-9-13c0-10 3-22 9-32Z" fill="#ff5a4d" />
            <path d="M11 54c0 8 4 13 9 13s9-5 9-13Z" fill="#fff" />
            <rect x="19" y="67" width="2" height="16" rx="1" fill="#2b2b2b" />
          </svg>
        </div>
        <i className="splash2-ring" /><i className="splash2-ring r2" /><i className="splash2-ring r3" />
        <svg className="splash2-water" viewBox="0 0 800 60" preserveAspectRatio="none"><path d="M0 20 Q50 8 100 20 T200 20 T300 20 T400 20 T500 20 T600 20 T700 20 T800 20 V60 H0Z" /></svg>
      </div>
      <h1>{title}</h1>
      <div className="splash2-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>
      <p className="splash2-step">{step} · {progress}%</p>
      <p className="splash2-tip"><b>{tipLabel}</b>{tip}</p>
    </div>
  );
}

/** Загрузка локации на рыбалке: стеклянная карточка с регионом, названием, рыбой и полоской поверх размытой миниатюры */
export function LocationLoading({ loc, lang, progress, t, bg = false, known = {} }: { loc: Location; lang: Lang; progress: number; t: (k: MsgKey) => string; bg?: boolean; known?: Record<string, { locations: string[] }> }) {
  const region = REGIONS.find((r) => r.id === loc.regionId);
  const fish = [...loc.spawns].filter((s) => known[s.fishId]?.locations.includes(loc.id)).sort((a, b) => b.weight - a.weight).slice(0, 4).map((s) => FISH_BY_ID[s.fishId]?.name[lang]).filter(Boolean);
  return <>
    {bg && <div className="locload-bg" style={{ backgroundImage: `url(/locations/${loc.art ?? loc.id}.thumb.jpg)`, backgroundPositionY: `${Math.round((loc.bgHorizon ?? 0.4) * 100)}%` }} />}
    <div className="locload-card">
      {region && <small>{region.name[lang]}</small>}
      <h2>{loc.name[lang]}</h2>
      {fish.length > 0 && <p>{t("bitesHere")}: {fish.join(", ")}</p>}
      <div className="locload-bar"><i style={{ width: `${progress}%` }} /></div>
      <span>{t("loadLocation")} · {progress}%</span>
    </div>
  </>;
}

/** Скелетон турниров, пока список грузится */
export function TournamentsSkeleton() {
  return (
    <div className="list sk-wrap">
      {[0, 1].map((i) => (
        <section key={i} className="tcard sk-card">
          <Sk w={120} h={20} r={999} style={{ marginTop: 8 }} />
          <Sk w="60%" h={18} />
          <div className="sk-lines"><Sk w="80%" h={12} /><Sk w="70%" h={12} /><Sk w="55%" h={12} /></div>
          <Sk w={150} h={34} r={999} style={{ marginBottom: 8 }} />
        </section>
      ))}
    </div>
  );
}

/**
 * Картинка с нашим лоадером: пока файл грузится, на её месте бегущий блик, потом плавно проявляется.
 * Если файла нет, вызывает onError (обычно рисуем запасной вариант кодом).
 */
export function Pic({ src, className = "", style, imgStyle, ph, onError }: {
  src: string; className?: string; style?: CSSProperties; imgStyle?: CSSProperties;
  /** Размер заглушки, пока картинка не пришла */
  ph?: { w: number; h: number; shape?: "fish" | "ticket" }; onError?: () => void;
}) {
  const [ok, setOk] = useState(false);
  const [seen, setSeen] = useState(src);
  if (seen !== src) { setSeen(src); setOk(false); }
  return (
    <span className={`pic ${ok ? "" : "loading"} ${ph?.shape ?? ""} ${className}`}
      style={{ ...(ok || !ph ? null : { minWidth: ph.w, minHeight: ph.h }), ...style }}>
      <img src={src} alt="" draggable={false} style={imgStyle} onLoad={() => setOk(true)} onError={onError}
        ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !ok) setOk(true); }} />
    </span>
  );
}
