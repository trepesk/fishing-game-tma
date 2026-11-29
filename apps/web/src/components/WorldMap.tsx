import { useState } from "react";
import { FISH_BY_ID, GEAR_BY_ID, LOCATIONS, LOCATION_BY_ID, REGIONS, boatClass, boatForClass, type Lang, type MsgKey } from "@bite/shared";
import type { GameState } from "../api";

interface Props {
  state: GameState;
  lang: Lang;
  t: (k: MsgKey) => string;
  onGo: (locationId: string) => void;
  onClose: () => void;
}

/**
 * Карта мира: регионы листаются стрелками, на карте региона стоят споты.
 * Пока нет нарисованной карты (public/maps/<regionId>.jpg), показывается простая схема.
 */
export function WorldMap({ state, lang, t, onGo, onClose }: Props) {
  const current = LOCATION_BY_ID[state.player.locationId]!;
  const [regionIdx, setRegionIdx] = useState(Math.max(0, REGIONS.findIndex((r) => r.id === current.regionId)));
  const [selId, setSelId] = useState<string | null>(null);
  const region = REGIONS[regionIdx]!;
  const spots = LOCATIONS.filter((l) => l.regionId === region.id);
  const sel = selId ? LOCATION_BY_ID[selId] : undefined;
  // Лодка игрока: своя или взятая сегодня напрокат
  const myBoat = boatClass([...Object.keys(state.inventory).filter((id) => state.inventory[id]! > 0), ...state.rentedBoats]);
  const turn = (d: number) => { setSelId(null); setRegionIdx((i) => (i + d + REGIONS.length) % REGIONS.length); };

  return (
    <div className="worldmap">
      <div className="maphead">
        {REGIONS.length > 1 && <button className="maparrow" aria-label="‹" onClick={() => turn(-1)}>‹</button>}
        <h2>{region.name[lang]}</h2>
        {REGIONS.length > 1 && <button className="maparrow" aria-label="›" onClick={() => turn(1)}>›</button>}
        <button className="mini ghost" onClick={onClose}>{t("close")}</button>
      </div>

      <div className="mapview" onClick={() => setSelId(null)}>
        <div className="mapcanvas">
          <PlaceholderMap />
          <img className="mapart" src={`/maps/${region.id}.jpg`} alt="" draggable={false} onLoad={(e) => { e.currentTarget.style.opacity = "1"; }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
          {spots.map((l) => {
            const locked = state.player.level < l.minLevel;
            const here = l.id === current.id;
            return (
              <button key={l.id} className={`spot ${locked ? "locked" : ""} ${here ? "here" : ""} ${selId === l.id ? "sel" : ""} ${l.pearlFee ? "pearl" : ""}`}
                style={{ left: `${l.mapX * 100}%`, top: `${l.mapY * 100}%` }}
                onClick={(e) => { e.stopPropagation(); setSelId(l.id); }}>
                <LocImg id={l.art ?? l.id} className="spotimg" />
                <span>{l.name[lang]}{locked ? ` · ${l.minLevel}` : ""}</span>
              </button>
            );
          })}
        </div>
      </div>

      {sel && (() => {
        const locked = state.player.level < sel.minLevel;
        const paid = (sel.dailyFee === 0 && !sel.pearlFee) || state.permits.includes(sel.id);
        const here = sel.id === current.id;
        return (
          <article className="spotcard" key={sel.id}>
            <LocImg key={sel.id} id={sel.art ?? sel.id} className="locimg" posY={Math.round((sel.bgHorizon ?? 0.4) * 100)}>
              {sel.reserve && <em>{t("reserve")}</em>}
              {sel.pearlFee && <em className="pearl">{t("pearlSpot")}</em>}
            </LocImg>
            <div className="locbody">
              <h3>{sel.name[lang]}</h3>
              <p>{sel.description[lang]}</p>
              {(() => {
                const rod = GEAR_BY_ID[state.player.loadout.rod];
                const sea = rod?.slot === "rod" && rod.kind === "sea";
                return sea !== (sel.water === "sea") ? <p className="lock">{t(sel.water === "sea" ? "needSeaRod" : "needFreshRod")}</p> : null;
              })()}
              <p className="locfish">{t("fishHere")}: {sel.spawns.map((sp) => FISH_BY_ID[sp.fishId]!.name[lang]).join(", ")}</p>
              {here ? (
                <span className="tagon">{t("youAreHere")}</span>
              ) : locked ? (
                <span className="lock">{t("needLevel")} {sel.minLevel}</span>
              ) : sel.boat && myBoat < sel.boat ? (
                <span className="lock">{t("needBoat")}: {boatForClass(sel.boat)?.name[lang]}</span>
              ) : (
                !paid && sel.pearlFee && state.player.pearls < sel.pearlFee ? (
                  <span className="lock">{t("dailyFee")}: {sel.pearlFee} {t("pearlUnit")}. {t("notEnough")} {sel.pearlFee - state.player.pearls}</span>
                ) : (
                  <button className={`mini ${sel.pearlFee && !paid ? "pearl" : ""}`} onClick={() => onGo(sel.id)}>
                    {t("go")}{paid ? "" : sel.pearlFee ? ` · ${t("dailyFee").toLowerCase()} ${sel.pearlFee} ${t("pearlUnit")}` : ` · ${t("dailyFee").toLowerCase()} ${sel.dailyFee}`}
                  </button>
                )
              )}
            </div>
          </article>
        );
      })()}
    </div>
  );
}

/** Картинка локации: сразу размытая миниатюра, полная плавно проявляется, когда загрузится */
function LocImg({ id, className, posY = 60, children }: { id: string; className: string; posY?: number; children?: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  return (
    <div className={`fadeimg ${className} ${ready ? "ready" : ""}`} style={{ backgroundImage: `url(/locations/${id}.thumb.jpg)`, backgroundPositionY: `${posY}%` }}>
      <img src={`/locations/${id}.jpg`} alt="" draggable={false} style={{ objectPosition: `center ${posY}%` }}
        ref={(el) => { if (el?.complete && el.naturalWidth > 0) setReady(true); }} onLoad={() => setReady(true)} />
      {!ready && <span className="spin" />}
      {children}
    </div>
  );
}

/** Временная схема местности: река, пруд, лес и тропа. Заменится картинкой региона. */
function PlaceholderMap() {
  const trees: [number, number][] = [
    [10, 14], [18, 22], [8, 30], [22, 10], [30, 26], [14, 40], [86, 60], [92, 72], [80, 76], [88, 88], [94, 100],
    [12, 96], [20, 108], [8, 118], [26, 122], [84, 118], [90, 128], [44, 18], [38, 8], [92, 44], [84, 50]
  ];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="mland" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9c08f" /><stop offset=".5" stopColor="#b3b47c" /><stop offset="1" stopColor="#98a56d" />
        </linearGradient>
        <radialGradient id="mvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c34" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#mland)" />
      <path d="M0 78 Q20 66 34 84 T70 96 T100 84 V140 H0Z" fill="#8c9c63" opacity=".55" />
      {/* тропа */}
      <path d="M4 132 Q30 112 52 112 T74 60 T96 20" fill="none" stroke="#e6d7b3" strokeWidth="1.1" strokeDasharray="2.4 1.8" opacity=".8" />
      {/* река: берег и вода */}
      <path id="mriver" d="M82 -2 Q74 16 66 32 Q56 50 32 68 Q20 80 30 98 Q38 114 18 142" fill="none" stroke="#e9dfbd" strokeWidth="8.5" strokeLinecap="round" />
      <path d="M82 -2 Q74 16 66 32 Q56 50 32 68 Q20 80 30 98 Q38 114 18 142" fill="none" stroke="#5f9fb5" strokeWidth="6" strokeLinecap="round" />
      <path d="M82 -2 Q74 16 66 32 Q56 50 32 68 Q20 80 30 98 Q38 114 18 142" fill="none" stroke="#8cc3d2" strokeWidth="1.2" strokeDasharray="5 7" opacity=".7" />
      {/* омут у мельницы и пруд */}
      <ellipse cx="67" cy="33" rx="9" ry="7" fill="#e9dfbd" /><ellipse cx="67" cy="33" rx="7.6" ry="5.7" fill="#4f8fa6" />
      <ellipse cx="60" cy="103" rx="14" ry="9" fill="#e9dfbd" /><ellipse cx="60" cy="103" rx="12.5" ry="7.6" fill="#5f9fb5" />
      <path d="M38 99 Q46 104 48 103" fill="none" stroke="#5f9fb5" strokeWidth="2" />
      {trees.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cx="0" cy="2.6" rx="2.6" ry="1" fill="#000" opacity=".15" />
          <path d="M0 -4.5 L3 2 H-3Z" fill="#4c6f4a" /><path d="M0 -4.5 L0 2 H-3Z" fill="#5f8458" />
        </g>
      ))}
      <rect width="100" height="140" fill="url(#mvig)" />
    </svg>
  );
}
