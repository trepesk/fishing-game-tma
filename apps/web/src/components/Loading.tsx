import { FISH_BY_ID, REGIONS, type Location, type Lang, type MsgKey } from "@bite/shared";
import { useState, type CSSProperties } from "react";

/** Серая плашка-скелетон с бегущим бликом */
export const Sk = ({ w, h, r, style }: { w?: number | string; h: number; r?: number; style?: CSSProperties }) =>
  <span className="sk" style={{ width: w ?? "100%", height: h, borderRadius: r, ...style }} />;

/** Экран запуска: лаймовый логотип с крючком, название, слоган, полоса загрузки с процентом и карточка совета */
export function Splash({ title, tagline, progress, step, tipLabel, tip, tipIndex }: { title: string; tagline?: string; progress: number; step: string; tipLabel: string; tip: string; tipIndex?: number }) {
  return (
    <div className="splash3">
      <div className="splash3-mid">
        <div className="splash3-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M14 3v10a4 4 0 0 1-8 0v-2l3 2" /><circle cx="14" cy="3" r="1.2" /></svg>
        </div>
        <h1>{title}</h1>
        {tagline && <p className="splash3-tag">{tagline}</p>}
      </div>
      <div className="splash3-load">
        <div className="splash3-row"><span>{step}</span><b>{progress}%</b></div>
        <div className="cbar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>
      </div>
      <div className="splash3-tip">
        <span className="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" /></svg></span>
        <div>
          <small>{tipLabel}</small>
          <p>{tip}</p>
          {tipIndex != null && <div className="splash3-dots">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i === tipIndex ? "on" : ""} />)}</div>}
        </div>
      </div>
    </div>
  );
}

/** Загрузка локации на рыбалке: карточка с регионом, названием, описанием, плитками рыб и полоской. Непойманные рыбы показаны силуэтом */
export function LocationLoading({ loc, lang, progress, t, bg = false, known = {} }: { loc: Location; lang: Lang; progress: number; t: (k: MsgKey) => string; bg?: boolean; known?: Record<string, { locations: string[] }> }) {
  const region = REGIONS.find((r) => r.id === loc.regionId);
  const fish = [...loc.spawns].sort((a, b) => b.weight - a.weight).slice(0, 4).map((s) => ({ id: s.fishId, seen: Boolean(known[s.fishId]) }));
  return <>
    {bg && <div className="locload-bg" style={{ backgroundImage: `url(/locations/${loc.art ?? loc.id}.thumb.jpg)`, backgroundPositionY: `${Math.round((loc.bgHorizon ?? 0.4) * 100)}%` }} />}
    <div className="locload-card">
      {region && <span className="locload-chip">{region.name[lang]}</span>}
      <h2>{loc.name[lang]}</h2>
      <p>{loc.description[lang]}</p>
      {fish.length > 0 && <>
        <b className="locload-ttl">{t("bitesHere")}</b>
        <div className="locload-fish">
          {fish.map((f) => (
            <span key={f.id} className={f.seen ? "" : "q"}>
              <img src={`/fish/${f.id}.png`} alt="" draggable={false} />
              <em>{f.seen ? FISH_BY_ID[f.id]?.name[lang] : "???"}</em>
            </span>
          ))}
        </div>
      </>}
      <div className="splash3-row sm"><span>{t("loadLocation")}</span><b>{progress}%</b></div>
      <div className="cbar"><i style={{ width: `${progress}%` }} /></div>
    </div>
  </>;
}

/** Скелетон турниров: вкладки и карточки той же формы, что настоящие (фото, название, три плитки, кнопка) */
export function TournamentsSkeleton() {
  return (
    <>
      <div className="segs sk-segs"><Sk w={78} h={34} r={999} /><Sk w={78} h={34} r={999} /><Sk w={70} h={34} r={999} /></div>
      {[0, 1].map((i) => (
        <section key={i} className="tcard sk-tcard">
          <Sk h={140} r={0} />
          <div className="sk-tbody">
            <Sk w="62%" h={24} r={8} />
            <Sk w="78%" h={13} />
            <div className="sk-kv"><Sk h={52} r={14} /><Sk h={52} r={14} /><Sk h={52} r={14} /></div>
            <Sk h={48} r={999} />
          </div>
        </section>
      ))}
    </>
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
