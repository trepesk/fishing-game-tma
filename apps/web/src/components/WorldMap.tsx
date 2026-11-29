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
 * Карта: сначала общий мир с регионами и меткой «Вы здесь», по нажатию открывается регион со спотами.
 * Пока нет нарисованной карты (public/maps/<id>.jpg), показывается схема.
 */
export function WorldMap({ state, lang, t, onGo, onClose }: Props) {
  const current = LOCATION_BY_ID[state.player.locationId]!;
  const [regionId, setRegionId] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const region = regionId ? REGIONS.find((r) => r.id === regionId) : undefined;
  const spots = region ? LOCATIONS.filter((l) => l.regionId === region.id) : [];
  const sel = selId ? LOCATION_BY_ID[selId] : undefined;
  // Лодка игрока: своя или взятая сегодня напрокат
  const myBoat = boatClass([...Object.keys(state.inventory).filter((id) => state.inventory[id]! > 0), ...state.rentedBoats]);
  const open = (id: string | null) => { setSelId(null); setRegionId(id); };

  return (
    <div className="worldmap">
      <div className="maphead">
        {region && <button className="mapback" onClick={() => open(null)}>‹ {t("worldMap")}</button>}
        <h2>{region ? region.name[lang] : t("worldMap")}</h2>
        <button className="mini ghost" onClick={onClose}>{t("close")}</button>
      </div>

      {!region && (
        <div className="mapview">
          <div className="mapcanvas">
            <GlobalMap />
            <img className="mapart" src="/maps/world.jpg" alt="" draggable={false} onLoad={(e) => { e.currentTarget.style.opacity = "1"; }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            {REGIONS.map((r) => {
              const locs = LOCATIONS.filter((l) => l.regionId === r.id);
              const from = Math.min(...locs.map((l) => l.minLevel));
              const to = Math.max(...locs.map((l) => l.minLevel));
              const locked = state.player.level < from;
              const here = r.id === current.regionId;
              const face = here ? current : locs[0]!;
              return (
                <button key={r.id} className={`spot region ${locked ? "locked" : ""} ${here ? "here" : ""}`}
                  style={{ left: `${r.worldX * 100}%`, top: `${r.worldY * 100}%` }} onClick={() => open(r.id)}>
                  {here && <i className="herepin">{t("youAreHere")}</i>}
                  <LocImg id={face.art ?? face.id} className="spotimg" />
                  <span>{r.name[lang]}</span>
                  <small>{t("levelShort")} {from}–{to} · {locs.length} {t("spotsShort")}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {region && (
        <div className="mapview" key={region.id} onClick={() => setSelId(null)}>
          <div className="mapcanvas zoomin">
            {region.id === "lakeland" ? <LakelandMap /> : region.id === "bigriver" ? <BigRiverMap /> : <PlaceholderMap />}
            <img className="mapart" src={`/maps/${region.id}.jpg`} alt="" draggable={false} onLoad={(e) => { e.currentTarget.style.opacity = "1"; }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            {spots.map((l) => {
              const locked = state.player.level < l.minLevel;
              const here = l.id === current.id;
              return (
                <button key={l.id} className={`spot ${locked ? "locked" : ""} ${here ? "here" : ""} ${selId === l.id ? "sel" : ""} ${l.pearlFee ? "pearl" : ""}`}
                  style={{ left: `${l.mapX * 100}%`, top: `${l.mapY * 100}%` }}
                  onClick={(e) => { e.stopPropagation(); setSelId(l.id); }}>
                  {here && <i className="herepin">{t("youAreHere")}</i>}
                  <LocImg id={l.art ?? l.id} className="spotimg" />
                  <span>{l.name[lang]}{locked ? ` · ${l.minLevel}` : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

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

/**
 * Карта Озёрного края: у каждой локации свой водоём, тропа ведёт снизу вверх по росту уровня.
 * Координаты совпадают с mapX/mapY локаций (x*100, y*140).
 */
function LakelandMap() {
  const W = "#5f9fb5", SHORE = "#e9dfbd";
  const water = { fill: W, stroke: SHORE, strokeWidth: 1.5, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const stream = (d: string, w: number) => (
    <>
      <path d={d} fill="none" stroke={SHORE} strokeWidth={w + 1.6} strokeLinecap="round" />
      <path d={d} fill="none" stroke={W} strokeWidth={w} strokeLinecap="round" />
    </>
  );
  // Ельник вокруг Лесного озера и редкие деревья по краям
  const spruces: [number, number, number][] = [
    [14, 12, 1.1], [22, 8, 1.2], [31, 6, 1.1], [40, 8, 1.2], [49, 11, 1.1], [55, 18, 1.2], [57, 28, 1.1], [54, 37, 1.2],
    [13, 22, 1.2], [11, 32, 1.1], [15, 41, 1.2], [24, 45, 1.1], [44, 43, 1.1], [19, 16, 1], [47, 17, 1], [27, 11, 1], [38, 11, 1],
    [19, 27, 1], [50, 27, 1], [17, 36, 1], [51, 34, 0.9], [5, 8, 1.1], [4, 20, 1], [3, 32, 1.1], [62, 9, 1], [64, 21, 0.9], [7, 44, 1],
    [93, 40, 1], [95, 56, 1.1], [94, 98, 1], [90, 126, 1.1], [86, 135, 1], [5, 62, 1], [4, 80, 1.1], [34, 136, 1], [70, 135, 1.1],
    [93, 16, 1], [84, 44, 0.9], [96, 112, 1]
  ];
  const bushes: [number, number][] = [[26, 94], [31, 93], [40, 95], [16, 105], [28, 107], [16, 118], [27, 120], [20, 131], [32, 132]];
  const reeds: [number, number][] = [[38, 117], [39, 122], [43, 126], [50, 128], [57, 127], [61, 123], [62, 117], [59, 112], [41, 113]];
  const houses: [number, number, string][] = [[70, 112, "#b5654a"], [77, 116, "#8f5a3c"], [72, 121, "#a8704a"], [81, 110, "#9a5540"]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="lland" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bfc089" /><stop offset=".5" stopColor="#b3b87e" /><stop offset="1" stopColor="#9aa86f" />
        </linearGradient>
        <radialGradient id="lvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c34" stopOpacity=".55" />
        </radialGradient>
        <radialGradient id="ldeep" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#2a607c" /><stop offset="1" stopColor="#2a607c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#lland)" />
      {/* лес на севере, луга и поля */}
      <path d="M-2 -2 H72 Q68 20 62 36 Q50 48 28 46 Q10 44 -2 40Z" fill="#6f8f5c" opacity=".7" />
      <path d="M-2 2 H64 Q62 20 56 32 Q46 42 28 41 Q10 40 -2 34Z" fill="#5d8052" opacity=".6" />
      <path d="M60 104 Q78 100 90 108 Q92 122 80 128 Q66 128 60 118Z" fill="#d6cf8e" opacity=".55" />
      <path d="M56 60 Q74 56 90 62 Q94 76 88 86 Q72 90 58 85Z" fill="#a9bf7c" opacity=".65" />
      <path d="M28 124 Q60 138 102 120 V142 H20Z" fill="#8c9c63" opacity=".45" />
      <path d="M62 116 Q66 114 69 113" fill="none" stroke="#e6d7b3" strokeWidth=".9" strokeDasharray="2 1.6" opacity=".8" />
      {/* речка: с севера в омут, от мельницы к запруде, дальше протокой на юг */}
      {stream("M90 -3 Q80 14 68 30 Q62 40 58 47", 2.6)}
      {stream("M33 69 Q38 74 42 78", 2.2)}
      {stream("M46 91 Q42 98 33 99 Q24 100 22 112 Q21 124 28 143", 2.3)}
      {/* Мельничный омут: у мельницы мелко, на востоке глубокая яма */}
      <path d="M22 60 Q24 54 34 54 Q42 52 47 46 Q55 42 61 47 Q64 55 56 59 Q46 61 41 66 Q33 72 26 69 Q20 65 22 60Z" {...water} fill="#4f8fa6" />
      <ellipse cx="55" cy="51" rx="8" ry="6.5" fill="url(#ldeep)" />
      {/* мельница с колесом */}
      <g transform="translate(22 54)">
        <ellipse cx="0" cy="3.4" rx="3.6" ry="1" fill="#000" opacity=".16" />
        <path d="M-3 3 V-1 L0 -4 L3 -1 V3Z" fill="#7b5236" /><path d="M-3.6 -0.6 L0 -4.4 L3.6 -0.6Z" fill="#4c3626" />
        <circle cx="3.4" cy="1.6" r="1.9" fill="none" stroke="#3b2a1e" strokeWidth=".7" /><path d="M1.5 1.6 H5.3 M3.4 -0.3 V3.5" stroke="#3b2a1e" strokeWidth=".4" />
      </g>
      {/* Лесное озеро: тёмная вода в ельнике */}
      <path d="M24 26 Q28 19 37 21 Q45 22 45 30 Q44 37 36 37 Q29 39 25 34 Q22 30 24 26Z" {...water} fill="#3f7f8f" stroke="#7d9a6a" />
      {/* Запруда: пруд, подпёртый плотиной */}
      <path d="M36 79 Q44 73 54 78 Q59 84 54 90 H38 Q32 85 36 79Z" {...water} />
      <path d="M37 90.6 H55" stroke="#7d5a3a" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M44 89.4 V91.8 M48 89.4 V91.8" stroke="#3b2a1e" strokeWidth=".5" />
      {/* Камышовый пруд */}
      <ellipse cx="50" cy="119" rx="12" ry="8" {...water} />
      {reeds.map(([x, y], i) => (
        <g key={i} stroke="#55733f" strokeWidth=".45" strokeLinecap="round">
          <path d={`M${x} ${y} v-2.6 M${x + 0.8} ${y} v-2 M${x - 0.8} ${y} v-1.8`} /><path d={`M${x} ${y - 2.9} v-0.9`} stroke="#6b4a2a" strokeWidth=".8" />
        </g>
      ))}
      {/* Зеркальные пруды: рыбхоз в стороне от тропы, за оградой */}
      <rect x="58.5" y="62.5" width="23" height="19" rx="2.4" fill="none" stroke="#b9c7ff" strokeWidth=".7" strokeDasharray="1.2 1" opacity=".9" />
      <rect x="60" y="64" width="20" height="16" rx="2" fill="#cfd9a0" stroke="#e9dfbd" strokeWidth=".8" />
      {[[61.5, 65.5], [71, 65.5], [61.5, 73], [71, 73]].map(([x, y], i) => <rect key={i} x={x} y={y} width="7.5" height="5.5" rx="1.2" fill="#63b2c4" />)}
      {/* главная тропа поверх воды: снизу вверх от первого пруда к Лесному озеру, по омуту на лодке */}
      <g fill="none" strokeLinecap="round">
        {["M47 112 Q46 104 39 100", "M31 94 Q25 86 33 82", "M49 78 Q52 70 44 66", "M50 44 Q53 34 45 29"].map((d) => (
          <g key={d}><path d={d} stroke="#5b4a2c" strokeWidth="2.1" opacity=".25" /><path d={d} stroke="#f6ecc9" strokeWidth="1.4" strokeDasharray="2.6 1.9" /></g>
        ))}
        <path d="M35 62 Q44 56 51 52" stroke="#e8f6fb" strokeWidth=".8" strokeDasharray=".4 1.8" opacity=".9" />
      </g>
      {/* деревня у первого пруда */}
      {houses.map(([x, y, c], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cx="0" cy="2.2" rx="2.6" ry=".8" fill="#000" opacity=".15" />
          <path d="M-2 2 V-0.4 L0 -2.4 L2 -0.4 V2Z" fill="#e7d9b8" /><path d="M-2.6 -0.2 L0 -2.8 L2.6 -0.2Z" fill={c} />
        </g>
      ))}
      {/* ольха вдоль протоки */}
      {bushes.map(([x, y], i) => (
        <g key={i}><ellipse cx={x} cy={y + 1.6} rx="2" ry=".7" fill="#000" opacity=".14" /><circle cx={x} cy={y} r="1.9" fill="#5f8a4e" /><circle cx={x - 0.6} cy={y - 0.6} r="1.1" fill="#79a35e" /></g>
      ))}
      {spruces.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="2.6" rx="2.6" ry="1" fill="#000" opacity=".15" />
          <path d="M0 -4.5 L3 2 H-3Z" fill="#3f6245" /><path d="M0 -4.5 L0 2 H-3Z" fill="#547a53" />
        </g>
      ))}
      <rect width="100" height="140" fill="url(#lvig)" />
    </svg>
  );
}

/**
 * Большая река: течёт снизу вверх и расходится дельтой. Пешая тропа идёт от косы к старице и плотине,
 * выше плотины маршрут только на моторной лодке: фарватер, затопленный лес, дельта.
 */
function BigRiverMap() {
  const W = "#5a9db8", SHORE = "#ead9a8";
  const water = { fill: W, stroke: SHORE, strokeWidth: 1.5, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const trees: [number, number, number][] = [
    [8, 132, 1.1], [16, 126, 1], [10, 116, 1], [84, 128, 1.1], [92, 118, 1], [86, 108, 1], [93, 96, 1.1], [8, 86, 1], [14, 78, 1.1],
    [6, 66, 1], [90, 70, 1], [94, 58, 1.1], [12, 52, 1], [6, 40, 1.1], [16, 36, 1], [92, 30, 1], [20, 118, .9], [80, 96, .9], [18, 64, .9]
  ];
  const snags: [number, number][] = [[62, 40], [66, 38], [71, 41], [74, 46], [69, 49], [63, 47], [77, 42], [72, 36], [60, 44], [67, 43]];
  const reeds: [number, number][] = [[30, 22], [36, 14], [44, 12], [52, 14], [60, 12], [66, 20], [38, 26], [56, 26], [47, 20], [26, 14], [72, 13], [41, 18], [58, 19]];
  const lilies: [number, number][] = [[27, 98], [30, 104], [34, 100], [25, 105], [33, 107]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="rland" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c4bf86" /><stop offset=".55" stopColor="#aebb7c" /><stop offset="1" stopColor="#93ab72" />
        </linearGradient>
        <radialGradient id="rvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c34" stopOpacity=".55" />
        </radialGradient>
        <linearGradient id="rdeep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2f6f8f" stopOpacity="0" /><stop offset=".5" stopColor="#2f6f8f" /><stop offset="1" stopColor="#2f6f8f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="140" fill="url(#rland)" />
      {/* луга, поля и взморье на севере */}
      <path d="M-2 92 Q16 86 22 100 Q22 116 -2 120Z" fill="#8fae6a" opacity=".6" />
      <path d="M70 100 Q88 92 102 100 V124 Q84 126 72 116Z" fill="#d6cf8e" opacity=".5" />
      <path d="M-2 -2 H102 V7 Q76 11 50 9 Q24 11 -2 7Z" fill="#4f93b0" />
      {/* дельта: плавни и протоки */}
      <path d="M22 8 Q50 4 78 8 Q76 22 66 30 Q50 36 34 30 Q24 22 22 8Z" fill="#86a862" opacity=".85" />
      <g fill="none" strokeLinecap="round">
        {["M48 36 Q40 26 28 8", "M48 36 Q47 22 44 8", "M49 36 Q56 22 60 8", "M50 36 Q64 26 74 8", "M38 22 Q46 19 55 22"].map((d) => (
          <g key={d}><path d={d} stroke={SHORE} strokeWidth="4.6" opacity=".7" /><path d={d} stroke={W} strokeWidth="3.4" /></g>
        ))}
      </g>
      {/* русло: снизу вверх, выше плотины широкий плёс */}
      <path d="M44 143 Q40 130 44 120 Q50 108 52 98 Q52 90 54 86 H70 Q72 92 68 102 Q62 114 62 126 Q62 134 66 143Z" {...water} />
      <path d="M54 86 Q44 76 30 68 Q24 58 32 50 Q40 40 44 34 H54 Q60 38 58 46 Q56 54 60 62 Q68 72 70 86Z" {...water} fill="#4f93b0" />
      <path d="M36 70 Q34 58 42 48 Q46 42 48 36" fill="none" stroke="url(#rdeep)" strokeWidth="7" strokeLinecap="round" opacity=".8" />
      {/* Затопленный лес: залив с сухими стволами */}
      <path d="M57 48 Q60 36 70 33 Q80 34 81 43 Q80 52 70 54 Q62 55 58 52Z" {...water} fill="#467f8f" stroke="#7d9a6a" />
      {snags.map(([x, y], i) => <path key={i} d={`M${x} ${y} v-3.2 M${x} ${y - 1.8} l1 -1.1 M${x} ${y - 1.2} l-.9 -.9`} stroke="#4a3a2a" strokeWidth=".55" strokeLinecap="round" fill="none" />)}
      {/* Песчаная коса */}
      <path d="M43 127 Q48 121 56 119 Q59 121 54 124 Q49 127 46 131Z" fill="#f1dfa6" stroke="#fff3c9" strokeWidth=".5" />
      {/* Старица: старое русло серпом */}
      <path d="M22 94 Q30 90 38 96 Q41 104 36 110 Q30 113 24 109 Q30 106 31 101 Q29 96 22 94Z" {...water} fill="#4c8f8a" />
      {lilies.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill="#7fb36a" />)}
      {/* Плотина со сливами */}
      <path d="M52.5 86 H71.5" stroke="#b9b4a8" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M57 85 V87.6 M62 85 V87.6 M67 85 V87.6" stroke="#5a5750" strokeWidth=".6" />
      <path d="M56 89 Q58 92 56.5 95 M62 89 Q63.5 93 62 96 M67 89 Q68.5 92 67 95" fill="none" stroke="#e8f6fb" strokeWidth=".7" strokeLinecap="round" opacity=".85" />
      {/* бакены на фарватере */}
      {[[36, 60, "#d94a3a"], [45, 68, "#f2f2ea"], [42, 52, "#d94a3a"]].map(([x, y, c], i) => (
        <g key={i}><ellipse cx={x as number} cy={(y as number) + .9} rx="1.2" ry=".4" fill="#000" opacity=".2" /><path d={`M${(x as number) - .8} ${(y as number) + .8} L${x} ${(y as number) - 1.4} L${(x as number) + .8} ${(y as number) + .8}Z`} fill={c as string} /></g>
      ))}
      {reeds.map(([x, y], i) => (
        <g key={i} stroke="#55733f" strokeWidth=".45" strokeLinecap="round">
          <path d={`M${x} ${y} v-2.6 M${x + 0.8} ${y} v-2 M${x - 0.8} ${y} v-1.8`} /><path d={`M${x} ${y - 2.9} v-0.9`} stroke="#6b4a2a" strokeWidth=".8" />
        </g>
      ))}
      {/* тропа: пешком до плотины, выше только на лодке */}
      <g fill="none" strokeLinecap="round">
        {["M45 121 Q38 116 35 110", "M38 98 Q46 92 52 88"].map((d) => (
          <g key={d}><path d={d} stroke="#5b4a2c" strokeWidth="2.1" opacity=".25" /><path d={d} stroke="#f6ecc9" strokeWidth="1.4" strokeDasharray="2.6 1.9" /></g>
        ))}
        <path d="M58 82 Q50 74 43 67 M43 60 Q52 52 62 47 M63 41 Q54 36 49 28" stroke="#e8f6fb" strokeWidth=".9" strokeDasharray=".4 1.9" opacity=".95" />
      </g>
      {/* пристань у плотины */}
      <path d="M71 82 h4 M73 82 v-2.2" stroke="#7d5a3a" strokeWidth=".9" strokeLinecap="round" />
      {trees.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="2" rx="2.4" ry=".8" fill="#000" opacity=".14" /><circle cx="0" cy="0" r="2.2" fill="#5f8a4e" /><circle cx="-.7" cy="-.7" r="1.3" fill="#79a35e" />
        </g>
      ))}
      <rect width="100" height="140" fill="url(#rvig)" />
    </svg>
  );
}

/** Общая карта мира: суша с озёрами на юге, большая река через середину и море на севере */
function GlobalMap() {
  const trees: [number, number][] = [
    [14, 96], [20, 88], [12, 110], [22, 118], [46, 122], [56, 112], [70, 104], [80, 92], [84, 76], [78, 60], [24, 62], [16, 72],
    [30, 54], [74, 118], [62, 126], [36, 128], [86, 108], [20, 50], [70, 48]
  ];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gsea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f6f95" /><stop offset="1" stopColor="#4f97b6" />
        </linearGradient>
        <linearGradient id="gland" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c7c58c" /><stop offset=".5" stopColor="#aebb7c" /><stop offset="1" stopColor="#8fa86c" />
        </linearGradient>
        <radialGradient id="gvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c34" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#gsea)" />
      {[[12, 16], [70, 12], [84, 26], [20, 30]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q2 -1.4 4 0 t4 0`} fill="none" stroke="#bfe3ef" strokeWidth=".5" opacity=".6" />)}
      {/* суша: отмель, пляж и берег */}
      <path d="M-4 52 Q10 40 24 44 Q34 34 48 40 Q58 46 66 38 Q80 30 104 40 V144 H-4Z" fill="#7fb9c9" opacity=".55" />
      <path d="M-4 55 Q10 44 24 48 Q34 39 48 44 Q58 50 66 43 Q80 35 104 44 V144 H-4Z" fill="#ecdcab" />
      <path d="M-4 58 Q10 48 24 52 Q34 43 48 48 Q58 54 66 47 Q80 39 104 48 V144 H-4Z" fill="url(#gland)" />
      {/* леса и поля */}
      <path d="M-4 80 Q14 70 26 82 Q30 100 14 112 Q4 116 -4 112Z" fill="#6f8f5c" opacity=".7" />
      <path d="M68 96 Q86 88 104 96 V128 Q84 132 70 120Z" fill="#6f8f5c" opacity=".6" />
      <path d="M40 116 Q58 110 72 120 Q70 136 50 138 Q38 132 40 116Z" fill="#d6cf8e" opacity=".5" />
      {/* горы на востоке: место будущих регионов */}
      {[[84, 62, 1.2], [91, 66, 1], [78, 67, .9]].map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M-6 4 L0 -6 L6 4Z" fill="#8d8f86" /><path d="M0 -6 L6 4 H1Z" fill="#74776f" /><path d="M-1.6 -3.3 L0 -6 L1.7 -3.2 L0 -2.2Z" fill="#f2f4f2" />
        </g>
      ))}
      {/* большая река: из озёр на юге к морю на севере, в устье дельта */}
      <g fill="none" strokeLinecap="round">
        <path d="M40 100 Q52 92 58 82 Q66 70 62 60 Q59 52 61 40" stroke="#ecdcab" strokeWidth="5.4" />
        <path d="M40 100 Q52 92 58 82 Q66 70 62 60 Q59 52 61 40" stroke="#4f97b6" strokeWidth="3.8" />
      </g>
      {/* озёра */}
      <path d="M26 98 Q32 92 40 95 Q46 100 42 107 Q34 112 28 108 Q23 103 26 98Z" fill="#5a9db8" stroke="#ecdcab" strokeWidth="1" />
      <ellipse cx="24" cy="116" rx="6" ry="3.6" fill="#5a9db8" stroke="#ecdcab" strokeWidth=".9" />
      <ellipse cx="46" cy="114" rx="4.4" ry="2.8" fill="#5a9db8" stroke="#ecdcab" strokeWidth=".9" />
      {/* мыс и маяк на побережье */}
      <path d="M30 47 Q36 36 44 38 Q42 44 46 46 Q38 50 30 47Z" fill="#b9b4a8" stroke="#ecdcab" strokeWidth=".8" />
      <path d="M43 38 v-6 M41.8 32 h2.4" stroke="#f6f1e4" strokeWidth="1.2" strokeLinecap="round" /><circle cx="43" cy="31" r=".9" fill="#f0b429" />
      {/* дорога между регионами */}
      <path d="M36 104 Q50 96 60 76 Q66 58 44 42" fill="none" stroke="#5b4a2c" strokeWidth="1.5" strokeLinecap="round" opacity=".22" />
      <path d="M36 104 Q50 96 60 76 Q66 58 44 42" fill="none" stroke="#f6ecc9" strokeWidth="1" strokeLinecap="round" strokeDasharray="2.2 1.8" />
      {trees.map(([x, y], i) => (
        <g key={i}><ellipse cx={x} cy={y + 1.6} rx="2" ry=".7" fill="#000" opacity=".14" /><circle cx={x} cy={y} r="1.8" fill="#5f8a4e" /><circle cx={x - 0.5} cy={y - 0.5} r="1" fill="#79a35e" /></g>
      ))}
      <rect width="100" height="140" fill="url(#gvig)" />
    </svg>
  );
}
