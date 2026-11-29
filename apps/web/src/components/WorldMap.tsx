import { useEffect, useRef, useState } from "react";
import { FISH_BY_ID, GEAR_BY_ID, LOCATIONS, LOCATION_BY_ID, PEARL_PASSES, REGIONS, boatClass, boatForClass, groupPassPrice, passGroup, type Lang, type MsgKey } from "@bite/shared";
import type { GameState } from "../api";
import { ConfirmBuy, type BuyAsk } from "./ConfirmBuy";
import { Pic } from "./Loading";

interface Props {
  state: GameState;
  lang: Lang;
  t: (k: MsgKey) => string;
  onGo: (locationId: string, pass?: string) => void;
  onClose: () => void;
  /** Открыть сразу край и выбрать на нём водоём (кнопка «Перейти» в задании) */
  start?: { region: string; loc?: string };
}

/**
 * Карта: сначала общий мир с регионами и меткой «Вы здесь», по нажатию открывается регион со спотами.
 * Пока нет нарисованной карты (public/maps/<id>.jpg), показывается схема.
 */
export function WorldMap({ state, lang, t, onGo, onClose, start }: Props) {
  const current = LOCATION_BY_ID[state.player.locationId]!;
  const [regionId, setRegionId] = useState<string | null>(start?.region ?? null);
  const [selId, setSelId] = useState<string | null>(start?.loc ?? null);
  const region = regionId ? REGIONS.find((r) => r.id === regionId) : undefined;
  const spots = region ? LOCATIONS.filter((l) => l.regionId === region.id) : [];
  const sel = selId ? LOCATION_BY_ID[selId] : undefined;
  const [ask, setAsk] = useState<BuyAsk | null>(null);
  // Лодка игрока: своя или взятая сегодня напрокат
  const myBoat = boatClass([...Object.keys(state.inventory).filter((id) => state.inventory[id]! > 0), ...state.rentedBoats]);
  const open = (id: string | null) => { setSelId(null); setRegionId(id); };
  // Карта мира шире экрана: при открытии ставим текущий регион по центру
  const worldRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = worldRef.current;
    const pin = view?.querySelector<HTMLElement>(`[data-region="${current.regionId}"]`);
    if (view && pin) view.scrollLeft = pin.offsetLeft - view.clientWidth / 2;
  }, [regionId, current.regionId]);

  return (
    <div className="worldmap">
      <div className="maphead">
        {region && <button className="mapback" onClick={() => open(null)}>‹ {t("worldMap")}</button>}
        <h2>{region ? region.name[lang] : t("worldMap")}</h2>
        <button className="mini ghost" onClick={onClose}>{t("close")}</button>
      </div>

      {!region && (
        <div className="mapview world" ref={worldRef}>
          <div className="worldcanvas">
            <GlobalMap />
            <img className="mapart" src="/maps/world.jpg" alt="" draggable={false} onLoad={(e) => { e.currentTarget.style.opacity = "1"; }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            {REGIONS.map((r) => {
              const locs = LOCATIONS.filter((l) => l.regionId === r.id);
              const from = r.soon ? r.soon[0] : Math.min(...locs.map((l) => l.minLevel));
              const to = r.soon ? r.soon[1] : Math.max(...locs.map((l) => l.minLevel));
              const locked = !!r.soon || state.player.level < from;
              const here = r.id === current.regionId;
              const face = here ? current : locs.find((l) => !l.boat) ?? locs[0];
              return (
                <button key={r.id} data-region={r.id} disabled={!!r.soon} className={`spot region ${locked ? "locked" : ""} ${here ? "here" : ""} ${r.soon ? "soon" : ""}`}
                  style={{ left: `${r.worldX * 100}%`, top: `${r.worldY * 100}%` }} onClick={() => open(r.id)}>
                  {here && <i className="herepin">{t("youAreHere")}</i>}
                  {face ? <LocImg id={face.art ?? face.id} className="spotimg" tint={r.tint} /> : <div className="spotimg blank" style={{ background: r.tint }} />}
                  <span>{r.name[lang]}</span>
                  <small>{r.soon ? `${t("comingSoon")} · ` : ""}{t("levelShort")} {from}–{to}{r.soon ? "" : ` · ${locs.length} ${t("spotsShort")}`}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {region && (
        <div className="mapview" key={region.id} onClick={() => setSelId(null)}>
          <div className="mapcanvas zoomin">
            {region.id === "lakeland" ? <LakelandMap /> : region.id === "bigriver" ? <BigRiverMap /> : region.id === "highlands" ? <HighlandsMap /> : region.id === "seaside" ? <SeasideMap /> : region.id === "deepsea" ? <DeepseaMap /> : region.id === "jungle" ? <JungleMap /> : region.id === "tropics" ? <TropicsMap /> : region.id === "winter" ? <WinterMap /> : region.id === "zone" ? <ZoneMap /> : region.id === "worldsend" ? <WorldsendMap /> : <PlaceholderMap />}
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

      {ask && <ConfirmBuy ask={ask} wallet={ask.currency === "pearls" ? state.player.pearls : state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
      {sel && (() => {
        const locked = state.player.level < sel.minLevel;
        const paid = sel.pearlFee ? !!state.passes?.[sel.id] : sel.dailyFee === 0 || state.permits.includes(sel.id);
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
              {(() => {
                const got = sel.spawns.filter((sp) => state.trophies[sp.fishId]?.locations.includes(sel.id));
                return <p className="locfish">{t("fishKnown")}: {got.length} {t("of")} {sel.spawns.length}{got.length ? `. ${got.map((sp) => FISH_BY_ID[sp.fishId]!.name[lang]).join(", ")}` : ""}</p>;
              })()}
              {here ? (
                <span className="tagon">{t("youAreHere")}</span>
              ) : locked ? (
                <span className="lock">{t("needLevel")} {sel.minLevel}</span>
              ) : sel.boat && myBoat < sel.boat ? (
                <span className="lock">{t("needBoat")}: {boatForClass(sel.boat)?.name[lang]}</span>
              ) : (
                sel.pearlFee ? (
                  <>
                    {paid && (() => {
                      const min = Math.max(1, Math.round((Date.parse(state.passes[sel.id] ?? "") - Date.now()) / 60000));
                      const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
                      return <span className="tagon">{t("passLeft")} {d ? `${d} ${t("dShort")} ` : ""}{h ? `${h} ${t("hShort")} ` : ""}{d ? "" : `${m} ${t("mShort")}`}</span>;
                    })()}
                    {paid && <button className="mini" onClick={() => onGo(sel.id)}>{t("go")}</button>}
                    {!paid && (
                      <div className="passrow">
                        {PEARL_PASSES.map((ps) => {
                          const price = groupPassPrice(sel.id, state.player.level, ps.id);
                          return (
                            <button key={ps.id} className="mini pearl pass" disabled={state.player.pearls < price} onClick={() => setAsk({
                              title: "passQ", name: passGroup(sel).length > 1 ? `${t("passRegion")} · ${REGIONS.find((r) => r.id === sel.regionId)?.name[lang] ?? ""}` : sel.name[lang],
                              art: <Pic className="pass-art confirm" src={`/gear/pass_${passGroup(sel)[0]?.id ?? sel.id}.png`} ph={{ w: 84, h: 84, shape: "ticket" }} />,
                              lines: [[t("f_term"), t(`pass_${ps.id}`)], ...(passGroup(sel).length > 1 ? [[t("f_spots"), passGroup(sel).map((l) => l.name[lang]).join(", ")] as [string, string]] : [])],
                              price, currency: "pearls", ok: "confirmPay", onOk: () => onGo(sel.id, ps.id)
                            })}>
                              <b>{t(`pass_${ps.id}`)}</b><small>{price} {t("pearlUnit")}</small>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!paid && state.player.pearls < groupPassPrice(sel.id, state.player.level, "h4") && (
                      <span className="lock">{t("notEnough")} {groupPassPrice(sel.id, state.player.level, "h4") - state.player.pearls} {t("pearlUnit")}</span>
                    )}
                    {passGroup(sel).length > 1 && <p className="pass-note">{t("passGroupNote")}: {passGroup(sel).map((l) => l.name[lang]).join(", ")}</p>}
                  </>
                ) : (
                  <button className="mini" onClick={() => (paid ? onGo(sel.id) : setAsk({ title: "permitQ", name: sel.name[lang], lines: [[t("f_term"), t("pass_day")]], price: sel.dailyFee, currency: "coins", ok: "confirmPay", onOk: () => onGo(sel.id) }))}>
                    {t("go")}{paid ? "" : ` · ${t("dailyFee").toLowerCase()} ${sel.dailyFee}`}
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

/**
 * Картинка локации: сразу размытая миниатюра с бегущим бликом, картинка проявляется с лёгким приближением.
 * Кружкам на карте хватает маленького квадрата .spot.jpg (около 8 КБ) вместо полного фона.
 */
export function LocImg({ id, className, posY = 60, tint, small, children }: { id: string; className: string; posY?: number; tint?: string; small?: boolean; children?: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const spot = className === "spotimg" || !!small;
  return (
    <div className={`fadeimg shimmer ${className} ${ready ? "ready" : ""}`} style={{ backgroundImage: `url(/locations/${id}.thumb.jpg)`, backgroundPositionY: `${posY}%`, backgroundColor: tint }}>
      <img src={`/locations/${id}${spot ? ".spot" : ""}.jpg`} alt="" draggable={false} style={spot ? undefined : { objectPosition: `center ${posY}%` }}
        ref={(el) => { if (el?.complete && el.naturalWidth > 0) setReady(true); }} onLoad={() => setReady(true)}
        // Новая локация без квадрата для карты: берём полный фон
        onError={(e) => { if (spot && !e.currentTarget.src.endsWith(`/${id}.jpg`)) e.currentTarget.src = `/locations/${id}.jpg`; }} />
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
      {/* Купеческая пристань: терем и мостки на правом берегу */}
      <path d="M66 108 L58 108" stroke="#5b4a2c" strokeWidth="2.4" strokeLinecap="round" /><path d="M66 108 L58 108" stroke="#c9a56a" strokeWidth="1.4" strokeLinecap="round" />
      <g transform="translate(73 104)"><rect x="-3" y="-1" width="6" height="4" fill="#d9b77a" /><path d="M-3.8 -1 L0 -4.6 L3.8 -1Z" fill="#a8452f" /><rect x="-.8" y=".6" width="1.6" height="2.4" fill="#6b4a32" /></g>
      <rect width="100" height="140" fill="url(#rvig)" />
    </svg>
  );
}

/**
 * Общая карта мира, вдвое шире своей высоты: большой материк на западе (зона, горы, озёра, река, побережье),
 * ледяной остров на севере, материк джунглей на юго-востоке, тропический архипелаг и вулкан на краю света.
 * Координаты совпадают с worldX/worldY регионов (x*280, y*140).
 */
function GlobalMap() {
  const SAND = "#ecdcab";
  const land = (d: string, fill: string, shelf = true) => (
    <>
      {shelf && <path d={d} fill="#7fc0cf" opacity=".35" stroke="#7fc0cf" strokeWidth="6" strokeLinejoin="round" />}
      <path d={d} fill={fill} stroke={SAND} strokeWidth="1.6" strokeLinejoin="round" paintOrder="stroke" />
    </>
  );
  const tree = (x: number, y: number, c = "#5f8a4e", c2 = "#79a35e", i = 0) => (
    <g key={`${x}-${y}-${i}`}><ellipse cx={x} cy={y + 1.5} rx="1.8" ry=".6" fill="#000" opacity=".14" /><circle cx={x} cy={y} r="1.6" fill={c} /><circle cx={x - 0.5} cy={y - 0.5} r=".9" fill={c2} /></g>
  );
  const peak = (x: number, y: number, k: number, rock = "#8d8f86", shade = "#74776f", cap = "#f2f4f2", i = 0) => (
    <g key={`${x}-${y}-${i}`} transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-6 4 L0 -6 L6 4Z" fill={rock} /><path d="M0 -6 L6 4 H1Z" fill={shade} /><path d="M-1.6 -3.3 L0 -6 L1.7 -3.2 L0 -2.2Z" fill={cap} />
    </g>
  );
  const palm = (x: number, y: number, i = 0) => (
    <g key={`${x}-${y}-${i}`} transform={`translate(${x} ${y})`}>
      <path d="M0 2 Q.6 0 0 -2" stroke="#7a5a36" strokeWidth=".6" fill="none" /><path d="M0 -2 q-2.4 -1.4 -3.4 .4 M0 -2 q2.4 -1.4 3.4 .4 M0 -2 q-1 -2.6 -2.8 -2.2 M0 -2 q1 -2.6 2.8 -2.2" stroke="#3f8a4e" strokeWidth=".8" fill="none" strokeLinecap="round" />
    </g>
  );
  const forest: [number, number][] = [[30, 100], [36, 108], [44, 112], [70, 100], [78, 94], [84, 104], [64, 112], [52, 118], [92, 86], [98, 74], [24, 90], [40, 78], [74, 82], [104, 62], [88, 66]];
  const jungle: [number, number][] = [[176, 96], [184, 92], [190, 100], [202, 94], [208, 102], [182, 108], [196, 110], [212, 110], [172, 104], [200, 86], [188, 116], [206, 118]];
  const waves: [number, number][] = [[130, 22], [150, 108], [118, 108], [236, 86], [250, 40], [146, 60], [226, 122], [20, 22], [268, 62], [134, 126], [96, 126], [240, 20]];
  return (
    <svg className="mapbase" viewBox="0 0 280 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gsea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a6890" /><stop offset=".55" stopColor="#3f86ab" /><stop offset="1" stopColor="#2f7396" />
        </linearGradient>
        <linearGradient id="gland" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c2c389" /><stop offset=".5" stopColor="#aebb7c" /><stop offset="1" stopColor="#93ab72" />
        </linearGradient>
        <linearGradient id="gjung" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5f9a57" /><stop offset="1" stopColor="#3f7d4c" />
        </linearGradient>
        <radialGradient id="gdeep" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#1d4f78" /><stop offset="1" stopColor="#1d4f78" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gglow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#d7e86a" stopOpacity=".55" /><stop offset="1" stopColor="#d7e86a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="140" fill="url(#gsea)" />
      <ellipse cx="156" cy="88" rx="26" ry="20" fill="url(#gdeep)" />
      <ellipse cx="246" cy="60" rx="30" ry="22" fill="url(#gdeep)" opacity=".6" />
      {waves.map(([x, y], i) => <path key={i} d={`M${x} ${y} q2 -1.4 4 0 t4 0`} fill="none" stroke="#bfe3ef" strokeWidth=".5" opacity=".55" />)}

      {/* большой западный материк */}
      {land("M8 52 Q14 36 34 32 Q52 22 74 30 Q92 26 106 38 Q124 40 132 52 Q136 66 124 74 Q118 86 104 92 Q98 110 80 118 Q60 128 40 122 Q22 120 14 104 Q4 92 8 76 Q4 62 8 52Z", "url(#gland)")}
      <path d="M22 86 Q40 80 52 92 Q56 108 40 116 Q24 116 18 104Z" fill="#6f8f5c" opacity=".55" />
      <path d="M78 84 Q96 78 106 86 Q102 102 86 110 Q76 104 78 84Z" fill="#6f8f5c" opacity=".5" />
      {/* Запретная зона: выжженная земля, трубы и свечение */}
      <path d="M9 56 Q18 46 32 50 Q40 60 36 72 Q26 80 12 76 Q6 66 9 56Z" fill="#8a8b62" opacity=".9" />
      <ellipse cx="24" cy="64" rx="12" ry="9" fill="url(#gglow)" />
      <path d="M17 70 v-7 h2.4 v7 M21.5 70 v-9 h2.4 v9 M27 70 l1 -6 h3 l1 6Z" fill="#5c5f58" />
      <path d="M18.2 62 q-1.6 -2 0 -3.6 M22.7 60 q-1.6 -2 0 -3.6" fill="none" stroke="#c9ceb8" strokeWidth=".6" opacity=".7" />
      <path d="M11 55 Q22 49 34 53" fill="none" stroke="#3b3d36" strokeWidth=".5" strokeDasharray=".8 .8" />
      {/* Горный край */}
      {[[52, 42, 1.5], [62, 38, 1.9], [73, 43, 1.5], [82, 40, 1.2], [45, 47, 1.1], [68, 49, 1.1]].map(([x, y, k], i) => peak(x!, y!, k!, "#8d8f86", "#74776f", "#f2f4f2", i))}
      <path d="M62 50 Q66 56 72 58" fill="none" stroke="#5a9db8" strokeWidth="1.1" strokeLinecap="round" />
      {/* озёра и большая река до моря */}
      <g fill="none" strokeLinecap="round">
        <path d="M60 92 Q74 86 84 76 Q94 68 100 60 Q108 52 124 52" stroke={SAND} strokeWidth="4.6" />
        <path d="M60 92 Q74 86 84 76 Q94 68 100 60 Q108 52 124 52" stroke="#4f97b6" strokeWidth="3" />
        <path d="M72 58 Q84 62 92 68" stroke="#4f97b6" strokeWidth="1.4" />
      </g>
      <path d="M46 92 Q52 86 60 89 Q66 94 62 100 Q54 105 48 101 Q43 97 46 92Z" fill="#5a9db8" stroke={SAND} strokeWidth=".9" />
      <ellipse cx="44" cy="108" rx="5" ry="3" fill="#5a9db8" stroke={SAND} strokeWidth=".8" />
      <ellipse cx="66" cy="106" rx="3.8" ry="2.4" fill="#5a9db8" stroke={SAND} strokeWidth=".8" />
      {/* побережье: мыс с маяком */}
      <path d="M124 46 Q132 40 138 46 Q134 50 136 54 Q128 56 124 52Z" fill="#b9b4a8" stroke={SAND} strokeWidth=".8" />
      <path d="M134 45 v-6 M132.8 39 h2.4" stroke="#f6f1e4" strokeWidth="1.2" strokeLinecap="round" /><circle cx="134" cy="38" r=".9" fill="#f0b429" />
      {forest.map(([x, y], i) => tree(x, y, "#5f8a4e", "#79a35e", i))}
      {/* тропа между открытыми регионами */}
      <path d="M56 95 Q76 90 94 71 Q104 60 127 53" fill="none" stroke="#5b4a2c" strokeWidth="1.5" strokeLinecap="round" opacity=".22" />
      <path d="M56 95 Q76 90 94 71 Q104 60 127 53" fill="none" stroke="#f6ecc9" strokeWidth="1" strokeLinecap="round" strokeDasharray="2.2 1.8" />

      {/* Зимняя сказка: ледяной остров с северным сиянием */}
      <path d="M140 18 Q162 4 192 14" fill="none" stroke="#7af0c8" strokeWidth="2.4" opacity=".35" strokeLinecap="round" />
      <path d="M146 12 Q168 0 198 10" fill="none" stroke="#b79cff" strokeWidth="1.6" opacity=".3" strokeLinecap="round" />
      {land("M142 36 Q150 24 166 26 Q182 22 192 32 Q198 42 188 50 Q174 56 160 52 Q144 50 142 36Z", "#e9f3f8")}
      <path d="M150 38 Q162 32 176 36 Q184 42 176 46 Q162 48 152 44Z" fill="#cfe6f2" />
      {[[156, 34, 1], [180, 34, 1.1], [170, 30, .8]].map(([x, y, k], i) => peak(x!, y!, k!, "#b9d3e2", "#9fc0d4", "#ffffff", i))}
      {[[150, 46], [186, 44], [164, 49]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><path d="M0 -3.4 L2 1.6 H-2Z" fill="#6f9a8a" /><path d="M0 -3.4 L.9 -1.2 H-.9Z" fill="#fff" /></g>
      ))}
      <path d="M134 30 l3 -2 2 2.4 -3 1.6Z M198 54 l2.6 -1.4 1.4 2 -2.6 1Z M204 26 l2 -1.6 2 1.6 -2 1.6Z" fill="#e9f3f8" opacity=".9" />

      {/* материк джунглей с рекой */}
      {land("M166 92 Q176 82 194 84 Q210 80 220 92 Q226 106 216 118 Q202 128 184 124 Q168 122 164 108 Q162 98 166 92Z", "url(#gjung)")}
      <path d="M214 96 Q200 98 194 104 Q186 110 176 108 Q170 108 165 104" fill="none" stroke="#6fb7b0" strokeWidth="2" strokeLinecap="round" />
      {jungle.map(([x, y], i) => tree(x, y, "#2f6f44", "#4f9a5c", i))}
      {[[178, 88], [206, 90], [214, 112], [172, 116]].map(([x, y], i) => palm(x!, y!, i))}

      {/* Тропики: архипелаг с лагуной */}
      <ellipse cx="228" cy="60" rx="22" ry="15" fill="#6fd0d6" opacity=".28" />
      {land("M214 60 Q218 52 228 54 Q236 56 234 64 Q228 70 220 68 Q213 66 214 60Z", "#e9d9a4", false)}
      <ellipse cx="225" cy="61" rx="5" ry="3.4" fill="#7fb36a" />
      {land("M240 50 Q246 46 250 52 Q248 58 242 56Z", "#e9d9a4", false)}
      {land("M238 70 Q244 68 246 73 Q242 77 238 74Z", "#e9d9a4", false)}
      {land("M206 46 Q210 43 213 47 Q210 50 206 49Z", "#e9d9a4", false)}
      {[[222, 59], [228, 62], [245, 52], [242, 72], [209, 46]].map(([x, y], i) => palm(x!, y!, i))}

      {/* Край света: вулкан среди тумана и скал */}
      <ellipse cx="256" cy="98" rx="24" ry="16" fill="#1a2c44" opacity=".45" />
      {land("M244 100 Q248 90 258 90 Q268 90 270 100 Q268 108 256 109 Q246 108 244 100Z", "#5d5866", false)}
      <path d="M249 102 L256 88 L263 102Z" fill="#48434f" /><path d="M254.4 91 L256 88 L257.6 91 L256 92.2Z" fill="#ff7a3a" />
      <path d="M256 87 q-2 -3 0 -5 q2 -2 0 -4" fill="none" stroke="#cfd3dc" strokeWidth="1" opacity=".5" strokeLinecap="round" />
      <path d="M236 110 l1.6 -3 1.6 3Z M272 86 l1.4 -2.6 1.4 2.6Z M240 86 l1.2 -2.2 1.2 2.2Z" fill="#48434f" />

      {/* морские пути к будущим регионам */}
      <g fill="none" stroke="#e8f6fb" strokeWidth=".7" strokeDasharray=".4 2" strokeLinecap="round" opacity=".7">
        <path d="M134 56 Q146 70 154 84" /><path d="M160 90 Q170 96 178 98" /><path d="M162 82 Q190 66 214 62" /><path d="M136 46 Q146 44 152 42" /><path d="M236 68 Q246 80 252 92" />
      </g>
      {/* компас */}
      <g transform="translate(118 114)" opacity=".8">
        <circle r="6" fill="none" stroke="#e8f6fb" strokeWidth=".5" /><path d="M0 -7.6 L1.5 0 L0 7.6 L-1.5 0Z" fill="#e8f6fb" /><path d="M0 -7.6 L1.5 0 H-1.5Z" fill="#ff5a4d" /><path d="M-7.6 0 L0 -1.2 L7.6 0 L0 1.2Z" fill="#e8f6fb" opacity=".6" />
      </g>
    </svg>
  );
}

/**
 * Горный край: тропа поднимается от речки в долине к ледниковому озеру, каньону, таёжной реке
 * и озеру в кратере на вершине. Координаты совпадают с mapX/mapY локаций (x*100, y*140).
 */
function HighlandsMap() {
  const W = "#5aa3bd", SHORE = "#d9d6c4";
  const water = { fill: W, stroke: SHORE, strokeWidth: 1.4, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const peaks: [number, number, number][] = [
    [12, 18, 2.2], [28, 12, 1.8], [84, 16, 2.4], [94, 34, 1.8], [8, 44, 1.7], [90, 58, 1.6], [10, 76, 1.5], [88, 92, 1.4], [76, 30, 1.3], [22, 34, 1.3]
  ];
  const spruces: [number, number, number][] = [
    [14, 56, 1.1], [22, 62, 1], [50, 52, 1], [56, 58, 1.1], [48, 66, .9], [20, 50, 1], [58, 48, .9], [24, 70, .9], [52, 72, 1], [14, 66, 1], [60, 66, .9], [44, 46, .9],
    [10, 112, 1.1], [18, 122, 1], [26, 130, 1.1], [78, 118, 1], [86, 126, 1.1], [72, 130, 1], [90, 110, .9], [8, 128, 1], [66, 104, .9], [14, 98, .9], [80, 74, .9], [84, 104, 1]
  ];
  const rocks: [number, number][] = [[44, 118], [56, 123], [48, 127], [58, 113], [41, 110], [62, 106]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="hland" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#9db27a" /><stop offset=".45" stopColor="#8fa07a" /><stop offset=".8" stopColor="#a3a59c" /><stop offset="1" stopColor="#c9ced2" />
        </linearGradient>
        <radialGradient id="hvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c34" stopOpacity=".55" />
        </radialGradient>
        <radialGradient id="hcrater" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#1f5f8f" /><stop offset="1" stopColor="#3f8fb5" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#hland)" />
      {/* тайга вокруг реки и луга в долине */}
      <path d="M4 46 Q30 38 62 44 Q70 58 62 74 Q34 80 6 72Z" fill="#4f7350" opacity=".6" />
      <path d="M-2 104 Q30 96 60 104 Q84 100 102 108 V142 H-2Z" fill="#a9c07c" opacity=".6" />
      {/* вода: из кратера вниз через тайгу и каньон в долину */}
      <g fill="none" strokeLinecap="round">
        <path d="M54 40 Q48 48 40 54" stroke={SHORE} strokeWidth="3.4" /><path d="M54 40 Q48 48 40 54" stroke={W} strokeWidth="2.2" />
        <path d="M60 78 Q62 92 56 104 Q50 114 50 126 Q50 134 54 143" stroke={SHORE} strokeWidth="4.6" /><path d="M60 78 Q62 92 56 104 Q50 114 50 126 Q50 134 54 143" stroke={W} strokeWidth="3.2" />
        <path d="M36 100 Q46 104 54 106" stroke={SHORE} strokeWidth="2.8" /><path d="M36 100 Q46 104 54 106" stroke={W} strokeWidth="1.7" />
      </g>
      {/* Таёжная река: широкий плёс */}
      <path d="M20 56 Q30 50 44 54 Q56 58 60 66 Q62 72 60 78 Q52 72 42 66 Q30 64 20 62Z" {...water} fill="#4a8fa8" />
      {/* Порожистый каньон: скальные стены и белая вода */}
      <path d="M52 70 L57 68 L60 76 L58 90 L53 92 L55 80Z" fill="#8a7466" /><path d="M66 68 L72 70 L70 82 L67 92 L62 90 L65 80Z" fill="#9a8272" />
      <path d="M59 72 L64 72 L63 90 L59 90Z" fill="#6fb3c9" />
      <path d="M60 76 h3 M60.2 80 h2.6 M60 84 h3 M60.4 88 h2.2" stroke="#fff" strokeWidth=".6" strokeLinecap="round" opacity=".85" />
      {/* Ледниковое озеро с языком ледника */}
      <path d="M12 84 L22 78 L32 82 L30 90 L16 92Z" fill="#e6f1f6" stroke="#bcd6e2" strokeWidth=".6" /><path d="M16 86 L22 82 M22 88 L28 84" stroke="#bcd6e2" strokeWidth=".5" />
      <path d="M20 96 Q26 90 36 92 Q44 96 42 102 Q36 107 26 105 Q19 102 20 96Z" {...water} fill="#63c3c9" />
      <path d="M25 96 l1.8 -.8 1 1.2 -1.8 .8Z M33 100 l1.4 -.6 .8 1 -1.4 .6Z" fill="#eef7fa" />
      {/* Озеро в кратере: кольцо скал */}
      <ellipse cx="56" cy="33" rx="15" ry="11" fill="#6d665f" /><ellipse cx="56" cy="32" rx="13.4" ry="9.6" fill="#857c72" />
      <ellipse cx="56" cy="33" rx="10.6" ry="7.2" fill="url(#hcrater)" stroke="#4d463f" strokeWidth=".7" />
      <path d="M43 28 l2 -3 2 2.6 M66 27 l2 -3.2 2 3 M50 23.5 l1.6 -2.4 1.6 2.2" fill="none" stroke="#f2f4f2" strokeWidth=".8" strokeLinecap="round" />
      <path d="M59 31 l2.4 -1 1 1.6 -2.2 1Z" fill="#5d564f" />
      {/* валуны на речке */}
      {rocks.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="1.5" ry="1" fill="#8d8f86" stroke="#6f726a" strokeWidth=".3" />)}
      {/* тропа: снизу вверх, на вершину серпантином */}
      <g fill="none" strokeLinecap="round">
        {["M46 116 Q38 112 35 106", "M40 94 Q50 88 57 84", "M60 74 Q52 66 43 62", "M40 52 Q38 44 46 40 Q52 42 50 38"].map((d) => (
          <g key={d}><path d={d} stroke="#5b4a2c" strokeWidth="2.1" opacity=".25" /><path d={d} stroke="#f6ecc9" strokeWidth="1.4" strokeDasharray="2.6 1.9" /></g>
        ))}
      </g>
      {peaks.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="4.4" rx="6.4" ry="1.2" fill="#000" opacity=".12" />
          <path d="M-6 4 L0 -6 L6 4Z" fill="#8d8f86" /><path d="M0 -6 L6 4 H1Z" fill="#74776f" /><path d="M-1.6 -3.3 L0 -6 L1.7 -3.2 L0 -2.2Z" fill="#f2f4f2" />
        </g>
      ))}
      {spruces.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="2.6" rx="2.6" ry="1" fill="#000" opacity=".15" />
          <path d="M0 -4.5 L3 2 H-3Z" fill="#3f6245" /><path d="M0 -4.5 L0 2 H-3Z" fill="#547a53" />
        </g>
      ))}
      {/* Каменная обитель: скала с водопадом, башня и чаша */}
      <path d="M72 44 L84 42 L86 56 L74 57Z" fill="#8d8f86" /><path d="M79 43 L84 42 L86 56 L80 56.5Z" fill="#74776f" />
      <path d="M75.4 46 V56" stroke="#eaf6f8" strokeWidth="1.6" strokeLinecap="round" />
      <g transform="translate(81 46)"><rect x="-1.6" y="-3" width="3.2" height="6" fill="#cfc8b4" /><path d="M-2.2 -3 L0 -6 L2.2 -3Z" fill="#7a5a3a" /><rect x="-.5" y="-1.4" width="1" height="1.4" fill="#4a4338" /></g>
      <ellipse cx="71" cy="58" rx="6.5" ry="3.4" fill="#63c3c9" stroke="#d9d6c4" strokeWidth="1.2" />
      <rect width="100" height="140" fill="url(#hvig)" />
    </svg>
  );
}

/**
 * Морское побережье: берег слева и внизу, маршрут идёт вдоль него на север, от мыса и пирса
 * к отмели, маяку, фьорду и затонувшему баркасу. Координаты совпадают с mapX/mapY (x*100, y*140).
 */
function SeasideMap() {
  const SAND = "#ead9a6";
  const land = { fill: "url(#sland)", stroke: SAND, strokeWidth: 1.6, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const pines: [number, number, number][] = [
    [8, 132, 1.1], [16, 126, 1], [6, 112, 1], [14, 104, 1.1], [8, 92, 1], [16, 82, .9], [6, 72, 1], [12, 62, 1], [84, 132, 1], [92, 124, 1.1], [76, 136, .9]
  ];
  const peaks: [number, number, number][] = [[10, 50, 1.5], [22, 56, 1.2], [8, 34, 1.7], [22, 30, 1.4], [12, 18, 1.6], [28, 14, 1.3], [40, 8, 1.2]];
  const reef: [number, number][] = [[56, 70], [70, 62], [72, 70], [58, 60], [66, 73]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="ssea" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#58b3c4" /><stop offset=".5" stopColor="#3f93b3" /><stop offset="1" stopColor="#2b6f9c" />
        </linearGradient>
        <linearGradient id="sland" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#a5c07a" /><stop offset=".55" stopColor="#8fab78" /><stop offset="1" stopColor="#9aa39a" />
        </linearGradient>
        <radialGradient id="svig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#12283a" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#ssea)" />
      {/* мелководье вдоль берега */}
      <path d="M-2 -2 H58 Q52 14 44 24 Q52 34 54 42 Q46 52 40 58 Q34 70 44 82 Q46 94 38 104 Q50 108 54 118 Q64 100 76 106 Q90 104 102 110 V142 H-2Z" fill="#7fd0d2" opacity=".5" />
      {/* суша: левый берег с фьордом и каменным мысом, внизу посёлок */}
      <path d="M-2 -2 H50 Q46 10 36 18 Q30 26 34 34 Q44 38 48 42 L30 44 Q22 45 20 47 Q24 49 32 49 L46 52 Q36 58 30 62 Q22 72 26 84 Q30 96 24 106 Q28 112 36 113 L46 117 L47 122 L38 124 Q44 130 56 126 Q60 112 72 114 Q88 112 102 118 V142 H-2Z" {...land} />
      {/* Каменный мыс: скалы */}
      <path d="M34 113 L46 116 L48 122 L38 125 L32 120Z" fill="#8d8f86" stroke="#6f726a" strokeWidth=".5" />
      <path d="M38 116 l3 1 M36 120 l4 1.4" stroke="#6f726a" strokeWidth=".5" />
      <ellipse cx="51" cy="120" rx="1.6" ry="1" fill="#8d8f86" /><ellipse cx="50" cy="125" rx="1.2" ry=".8" fill="#8d8f86" />
      {/* Рыбацкий пирс и домики */}
      <path d="M70 114 L62 104" stroke="#5b4a2c" strokeWidth="2.6" strokeLinecap="round" /><path d="M70 114 L62 104" stroke="#c9a56a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M64.4 108.6 l-2.2 1.6 M67 111.8 l-2.2 1.6" stroke="#5b4a2c" strokeWidth=".7" />
      {[[76, 120], [82, 117], [88, 121]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><rect x="-2" y="-1" width="4" height="3" fill="#f3ead2" /><path d="M-2.6 -1 L0 -3.4 L2.6 -1Z" fill="#c2553d" /></g>
      ))}
      {/* Устричная отмель: песчаная банка */}
      <path d="M30 80 Q38 76 46 80 Q50 85 44 89 Q36 91 30 87Z" fill="#e9dcae" opacity=".9" stroke="#bfe6e2" strokeWidth=".8" />
      <path d="M34 82 h1.6 M40 81 h1.6 M43 85 h1.6 M36 87 h1.6 M39 84.5 h1.6" stroke="#8c7d5c" strokeWidth=".9" strokeLinecap="round" />
      {/* Маячный риф */}
      {reef.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="1.9" ry="1.2" fill="#6f726a" stroke="#bfe6e2" strokeWidth=".5" />)}
      <ellipse cx="64" cy="67" rx="5" ry="3" fill="#8d8f86" stroke="#bfe6e2" strokeWidth=".7" />
      <path d="M62.8 66 L63.4 57 H65.6 L66.2 66Z" fill="#f4f1e6" /><path d="M63.1 62.5 H65.9 L65.8 60.5 H63.2Z" fill="#c2553d" /><rect x="63" y="55.4" width="3" height="1.8" fill="#ffd866" /><path d="M62.6 55.4 L64.5 53.6 L66.4 55.4Z" fill="#c2553d" />
      {/* Северный фьорд: узкий залив в скалах */}
      <path d="M48 42 L30 44 Q22 45 20 47 Q24 49 32 49 L46 52" fill="none" stroke="#6f726a" strokeWidth="1.2" strokeLinejoin="round" />
      {/* Затонувший баркас */}
      <ellipse cx="60" cy="27" rx="7" ry="3.4" fill="#2a5f86" opacity=".7" />
      <path d="M55 28 Q60 31 66 27 L64.5 25.4 Q60 27.6 56.4 26Z" fill="#6b4a32" /><path d="M59 26.6 L61.4 19.5 M62.4 26 L64.6 21.4" stroke="#4a3322" strokeWidth=".8" strokeLinecap="round" />
      <path d="M53 30.5 q2 -1 4 0 M63 31 q2 -1 4 0" fill="none" stroke="#dff3f5" strokeWidth=".5" />
      {/* островки и волны в открытой части */}
      <ellipse cx="86" cy="44" rx="5" ry="3" fill="#8fab78" stroke={SAND} strokeWidth="1" /><ellipse cx="90" cy="84" rx="3.6" ry="2.2" fill="#8fab78" stroke={SAND} strokeWidth="1" />
      {/* Жемчужная лагуна: кольцо скал с аркой и хижиной на сваях */}
      <ellipse cx="74" cy="84" rx="10" ry="6" fill="#cfc6ad" stroke={SAND} strokeWidth="1.2" />
      <ellipse cx="73" cy="84.6" rx="6.6" ry="3.6" fill="#7fe0d6" />
      <path d="M64.5 83 Q63 86 65.5 87.6" fill="none" stroke="#7fe0d6" strokeWidth="2.2" />
      <g transform="translate(78 82.6)"><path d="M-1.6 1.8 V3.4 M1.6 1.8 V3.4" stroke="#5b4a2c" strokeWidth=".5" /><rect x="-2" y="-.4" width="4" height="2.2" fill="#c9a56a" /><path d="M-2.8 -.4 L0 -2.8 L2.8 -.4Z" fill="#8a6a3a" /></g>
      <path d="M76 30 q2 -1 4 0 M84 62 q2 -1 4 0 M78 96 q2 -1 4 0 M88 24 q2 -1 4 0 M74 52 q2 -1 4 0 M92 100 q2 -1 4 0 M50 96 q2 -1 4 0 M48 68 q2 -1 4 0" fill="none" stroke="#dff3f5" strokeWidth=".5" opacity=".7" />
      {/* маршрут: от мыса на север */}
      <g fill="none" strokeLinecap="round">
        {["M45 118 Q54 112 58 107", "M58 100 Q50 92 41 88", "M42 80 Q52 76 58 70", "M59 62 Q50 54 42 49", "M42 43 Q50 36 56 31"].map((d) => (
          <g key={d}><path d={d} stroke="#0f3a55" strokeWidth="2" opacity=".25" /><path d={d} stroke="#f6f3df" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      {peaks.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M-6 4 L0 -6 L6 4Z" fill="#8d8f86" /><path d="M0 -6 L6 4 H1Z" fill="#74776f" /><path d="M-1.6 -3.3 L0 -6 L1.7 -3.2 L0 -2.2Z" fill="#f2f4f2" />
        </g>
      ))}
      {pines.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M0 -4.5 L3 2 H-3Z" fill="#3f6245" /><path d="M0 -4.5 L0 2 H-3Z" fill="#547a53" />
        </g>
      ))}
      <rect width="100" height="140" fill="url(#svig)" />
    </svg>
  );
}

/**
 * Открытое море: одна вода, маршрут идёт от выхода из порта на север, к тунцовой банке, платформе,
 * полям водорослей, вулканическому острову и акульей отмели. Координаты как у mapX/mapY (x*100, y*140).
 */
function JungleMap() {
  const W = "#8a7a4a", SHORE = "#c9b877";
  const water = { fill: W, stroke: SHORE, strokeWidth: 1.3, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 150; i++) {
    const x = (i * 37.7) % 104 - 2, y = (i * 61.3 + (i % 7) * 9) % 144 - 2;
    trees.push([x, y, 0.9 + ((i * 13) % 5) / 10]);
  }
  const trunks: [number, number][] = [[24, 92], [28, 99], [33, 90], [38, 101], [41, 94], [22, 101], [30, 105], [36, 96], [43, 103], [26, 96]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="jland" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3f8a4e" /><stop offset=".55" stopColor="#2f7446" /><stop offset="1" stopColor="#24603f" />
        </linearGradient>
        <radialGradient id="jvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#0c2418" stopOpacity=".6" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#jland)" />
      {trees.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <circle cx="0" cy="0" r="2.6" fill={i % 3 ? "#2c6a3f" : "#357a45"} /><circle cx="-.8" cy="-.8" r="1.4" fill={i % 2 ? "#4c9a55" : "#5aa85a"} opacity=".8" />
        </g>
      ))}
      {/* Мутная река: бурое русло снизу вверх */}
      <path d="M40 143 Q42 128 50 120 Q56 112 48 104 Q40 98 44 90 Q50 80 58 72 Q62 66 60 60 H66 Q70 68 64 78 Q56 88 56 96 Q64 108 60 120 Q56 130 60 143Z" {...water} />
      {/* Затопленные джунгли: разлив со стволами */}
      <path d="M46 90 Q36 84 24 86 Q16 92 18 102 Q24 110 36 110 Q46 108 50 102Z" {...water} fill="#6f7f4a" stroke="#4c8a50" />
      {trunks.map(([x, y], i) => <g key={i}><path d={`M${x} ${y} v-3.4`} stroke="#4a3a2a" strokeWidth=".7" strokeLinecap="round" /><circle cx={x} cy={y - 4} r="1.6" fill="#3f8a4e" /></g>)}
      {/* лагуна и Храм ягуара */}
      <path d="M62 82 Q66 80 70 82" fill="none" stroke={W} strokeWidth="2.4" />
      <ellipse cx="74" cy="88" rx="10" ry="6" fill="#2fa58a" stroke="#bfe6c8" strokeWidth="1" />
      <g transform="translate(75 77)">
        <path d="M-6 3 H6 L4.6 0 H-4.6Z" fill="#b9ad8a" /><path d="M-4.6 0 H4.6 L3.2 -3 H-3.2Z" fill="#c9bd98" /><path d="M-3.2 -3 H3.2 L2 -6 H-2Z" fill="#d9cda6" />
        <rect x="-1.4" y="-8.4" width="2.8" height="2.4" fill="#e8c24a" /><path d="M-.6 -6 V3" stroke="#7d7358" strokeWidth="1.1" />
        <path d="M-5 2 q1 -2 2 0 M3 1 q1 -2 2 0" fill="none" stroke="#3f8a4e" strokeWidth=".9" />
      </g>
      {/* Светящаяся лагуна: ночной грот со светящейся водой и грибами */}
      <ellipse cx="31" cy="66" rx="10" ry="7.4" fill="#12224a" opacity=".85" />
      <ellipse cx="31" cy="67.4" rx="7.4" ry="4.4" fill="#27e0d0" opacity=".9" /><ellipse cx="31" cy="67.4" rx="4.2" ry="2.2" fill="#b8fff2" opacity=".8" />
      {([[23.5, 62], [38.5, 62], [36, 72]] as [number, number][]).map(([x, y], i) => <g key={i}><path d={`M${x} ${y} v-2.6`} stroke="#cfe6ff" strokeWidth=".7" /><path d={`M${x - 2.2} ${y - 2.6} q2.2 -3 4.4 0Z`} fill={i === 2 ? "#ff6fc4" : "#6fb8ff"} /></g>)}
      {/* Водопад Трёх Радуг: уступ и чаша */}
      <path d="M52 52 Q62 48 74 52 L72 57 Q62 54 54 57Z" fill="#6f6a5a" />
      <ellipse cx="63" cy="61" rx="9" ry="4.4" fill="#5fb0b8" stroke="#e8f6fb" strokeWidth=".8" />
      {[57, 63, 69].map((x) => <path key={x} d={`M${x} 53 V59`} stroke="#eef9fc" strokeWidth="1.6" strokeLinecap="round" />)}
      {["#e2574a", "#f2c230", "#4a9be2"].map((c, i) => <path key={c} d={`M${55 - i} 60 Q63 ${44 - i * 1.6} ${71 + i} 60`} fill="none" stroke={c} strokeWidth=".6" opacity=".8" />)}
      {/* верхняя река к Чёрному озеру */}
      <path d="M60 50 Q56 42 48 38" fill="none" stroke={SHORE} strokeWidth="4.2" strokeLinecap="round" /><path d="M60 50 Q56 42 48 38" fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" />
      <path d="M22 34 Q24 24 36 22 Q50 22 52 32 Q50 42 38 44 Q26 44 22 34Z" fill="#1f2a2a" stroke="#4c8a50" strokeWidth="1.2" />
      <path d="M28 30 q3 -1.6 6 0 M38 36 q3 -1.6 6 0" fill="none" stroke="#5f7a78" strokeWidth=".5" />
      {/* хижина на сваях у пристани */}
      <g transform="translate(62 126)"><path d="M-2 2 V4 M2 2 V4" stroke="#5b4a2c" strokeWidth=".7" /><rect x="-2.6" y="-.4" width="5.2" height="2.6" fill="#c9a56a" /><path d="M-3.4 -.4 L0 -3.4 L3.4 -.4Z" fill="#8a6a3a" /></g>
      {/* маршрут */}
      <g fill="none" strokeLinecap="round">
        {["M48 116 Q42 108 38 102", "M40 92 Q50 78 58 66", "M58 54 Q52 44 44 38"].map((d) => (
          <g key={d}><path d={d} stroke="#0c2418" strokeWidth="2" opacity=".3" /><path d={d} stroke="#f6f3df" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#jvig)" />
    </svg>
  );
}

function TropicsMap() {
  const palms: [number, number][] = [[10, 132], [20, 128], [84, 134], [92, 128], [40, 26], [47, 24], [44, 30]];
  const waves: [number, number][] = [[12, 60], [84, 96], [18, 22], [80, 20], [10, 104], [88, 62], [52, 64], [24, 44], [60, 104]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="tsea" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3fc6c0" /><stop offset=".45" stopColor="#2a9fc4" /><stop offset="1" stopColor="#1f6fae" />
        </linearGradient>
        <radialGradient id="tvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#0b2a4a" stopOpacity=".5" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#tsea)" />
      {waves.map(([x, y], i) => <path key={i} d={`M${x} ${y} q2 -1 4 0`} fill="none" stroke="#e8fbff" strokeWidth=".5" opacity=".6" />)}
      {/* берег с пляжем и мангровая лагуна */}
      <path d="M-2 128 Q24 120 40 130 Q60 140 102 126 V142 H-2Z" fill="#f3e2a8" />
      <path d="M-2 134 Q26 126 42 136 Q62 143 102 132 V142 H-2Z" fill="#5aa85a" />
      <ellipse cx="50" cy="121" rx="16" ry="7" fill="#57d6c2" opacity=".8" />
      {[[36, 121], [41, 126], [59, 126], [64, 121], [38, 116], [62, 116]].map(([x, y], i) => <g key={i}><path d={`M${x} ${y} l-1.4 2.2 M${x} ${y} l1.4 2.2 M${x} ${y} v2.4`} stroke="#6b4a2a" strokeWidth=".5" /><circle cx={x} cy={(y as number) - 1} r="2" fill="#2f8a4e" /></g>)}
      {/* Коралловый атолл: кольцо песка */}
      <ellipse cx="30" cy="98" rx="13" ry="8" fill="#7fe3d6" opacity=".6" />
      <ellipse cx="30" cy="98" rx="9.5" ry="5.6" fill="none" stroke="#f6ecc0" strokeWidth="2.2" /><ellipse cx="30" cy="98" rx="7" ry="3.8" fill="#8ff0e0" />
      {[[22, 95], [38, 100], [27, 103]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill={i === 1 ? "#ff8fa3" : "#ffb35a"} />)}
      {/* Марлиновая гряда: тёмная глубина и хребет */}
      <ellipse cx="66" cy="76" rx="16" ry="8" fill="#17508c" opacity=".7" />
      <path d="M54 78 L60 73 L64 77 L69 72 L74 77 L79 74" fill="none" stroke="#0f3a6a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M72 70 q4 -3 7 0 l-2 .4 q-2.4 -1.2 -5 -.4Z M79 70 l2.6 -1" fill="#dbeef5" stroke="#dbeef5" strokeWidth=".4" />
      {/* Риф затонувшего галеона */}
      <ellipse cx="34" cy="54" rx="12" ry="6.4" fill="#5fd0c8" opacity=".6" />
      <g transform="translate(30 52) rotate(-14)">
        <path d="M-6 0 Q0 3.4 7 0 L5.4 2.6 H-4.6Z" fill="#6b4a2a" /><path d="M-2 0 V-7 M2.4 0 V-5.4" stroke="#4a3320" strokeWidth=".7" /><path d="M-2 -6.4 l3 1.6 l-3 1.4Z" fill="#e9dcc0" opacity=".85" />
      </g>
      {/* Остров парусников */}
      <ellipse cx="44" cy="30" rx="9" ry="4.4" fill="#7fe3d6" opacity=".6" /><ellipse cx="44" cy="30" rx="5.6" ry="2.4" fill="#f3e2a8" />
      <path d="M56 24 q3.4 -4.4 6.4 0 q-3 -1 -6.4 0Z M62.4 24 l2.6 .6" fill="#2a4f8f" stroke="#2a4f8f" strokeWidth=".4" />
      {/* Небесные водопады: парящие острова и струи в море */}
      <g transform="translate(74 42)">
        <ellipse cx="0" cy="7" rx="10" ry="2.6" fill="#e8fbff" opacity=".55" />
        <path d="M-3 -1 V7 M3.4 -3 V7 M7.6 1 V7" stroke="#eefcff" strokeWidth="1.1" strokeLinecap="round" opacity=".9" />
        <path d="M-8 -2 H0 L-2 2 L-4 4 L-6 2Z" fill="#6f7f86" /><ellipse cx="-4" cy="-2.4" rx="4.4" ry="1.6" fill="#3f9a55" />
        <path d="M0 -5 H7 L5.6 -1 L3.6 1 L1.6 -1Z" fill="#7d8d94" /><ellipse cx="3.5" cy="-5.4" rx="3.9" ry="1.5" fill="#4aa85f" />
        <path d="M5.6 0 H10 L9 2.6 L7.8 3.6 L6.6 2.6Z" fill="#6f7f86" /><ellipse cx="7.8" cy="-.3" rx="2.5" ry="1" fill="#3f9a55" />
        <path d="M-9 6 Q-1 -1 8 6" fill="none" stroke="#ffd65a" strokeWidth=".5" opacity=".8" /><path d="M-8 6 Q-1 0 7 6" fill="none" stroke="#ff8fa3" strokeWidth=".5" opacity=".8" />
      </g>
      {palms.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 0 q.6 -2.4 0 -4.4" fill="none" stroke="#7d5a3a" strokeWidth=".7" /><path d="M0 -4.4 q-2.6 -.8 -3.4 1 M0 -4.4 q2.6 -.8 3.4 1 M0 -4.4 q-1.4 -2.4 -3 -1.8 M0 -4.4 q1.4 -2.4 3 -1.8" fill="none" stroke="#2f8a4e" strokeWidth=".8" strokeLinecap="round" />
        </g>
      ))}
      {/* маршрут */}
      <g fill="none" strokeLinecap="round">
        {["M47 114 Q40 108 35 103", "M38 92 Q52 86 60 80", "M58 72 Q48 64 40 58", "M38 48 Q40 40 43 34"].map((d) => (
          <g key={d}><path d={d} stroke="#081a30" strokeWidth="2" opacity=".3" /><path d={d} stroke="#f6f3df" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#tvig)" />
    </svg>
  );
}

function WinterMap() {
  const ICE = "#bfe6f5", RIM = "#ffffff";
  const ice = { fill: ICE, stroke: RIM, strokeWidth: 1.2, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const firs: [number, number, number][] = [
    [8, 132, 1.1], [16, 126, 1], [88, 130, 1.1], [94, 120, 1], [10, 108, 1], [84, 104, 1], [92, 92, 1.1], [8, 84, 1], [16, 76, 1.1],
    [6, 62, 1], [90, 70, 1], [12, 44, 1], [20, 38, 1.1], [86, 22, 1], [92, 34, 1.1], [14, 20, .9], [24, 124, .9], [78, 122, .9], [50, 100, .9], [52, 60, .9]
  ];
  const flakes: [number, number][] = [[20, 60], [80, 84], [46, 44], [70, 14], [28, 14], [60, 110], [12, 96], [88, 52], [40, 126]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="wland" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#eef5fb" /><stop offset=".6" stopColor="#d6e6f4" /><stop offset="1" stopColor="#8fa8cf" />
        </linearGradient>
        <linearGradient id="waur" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5fe0a8" stopOpacity="0" /><stop offset=".4" stopColor="#5fe0a8" /><stop offset=".7" stopColor="#8f7fe8" /><stop offset="1" stopColor="#8f7fe8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="wvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1b2c4a" stopOpacity=".5" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#wland)" />
      {/* северное небо и сияние */}
      <path d="M-2 -2 H102 V14 Q76 22 50 16 Q24 22 -2 14Z" fill="#27365f" opacity=".85" />
      <path d="M4 10 Q30 2 52 9 Q74 16 98 6" fill="none" stroke="url(#waur)" strokeWidth="3" strokeLinecap="round" opacity=".9" />
      <path d="M10 15 Q34 8 56 14 Q76 19 94 12" fill="none" stroke="url(#waur)" strokeWidth="1.6" strokeLinecap="round" opacity=".6" />
      {/* сугробы */}
      <path d="M-2 112 Q20 104 36 112 Q52 120 70 110 Q86 102 102 110" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity=".7" />
      <path d="M-2 70 Q18 62 34 70 Q50 78 66 68" fill="none" stroke="#ffffff" strokeWidth="1" opacity=".6" />
      {/* Замёрзшее озеро и домик */}
      <ellipse cx="50" cy="121" rx="17" ry="8" {...ice} />
      <ellipse cx="50" cy="122" rx="3.4" ry="1.6" fill="#3f6f9a" />
      <g transform="translate(68 114)"><rect x="-2.6" y="-1" width="5.2" height="3.4" fill="#8a5a3a" /><path d="M-3.4 -1 L0 -4 L3.4 -1Z" fill="#ffffff" /><rect x="-.7" y=".4" width="1.4" height="2" fill="#ffd65a" /><path d="M1.6 -3.4 q1 -2 0 -3.6" fill="none" stroke="#cfd6dc" strokeWidth=".7" strokeLinecap="round" /></g>
      {/* Прорубь под сиянием */}
      <ellipse cx="31" cy="98" rx="13" ry="7" {...ice} fill="#a8d8ee" />
      <ellipse cx="31" cy="99" rx="3.6" ry="1.7" fill="#2f5f8a" /><ellipse cx="31" cy="99" rx="2" ry=".8" fill="#5fe0a8" opacity=".8" />
      {/* Ледяной грот: голубая пещера в скале */}
      <path d="M52 82 L58 68 L64 74 L70 66 L78 82Z" fill="#8fb8dc" stroke="#ffffff" strokeWidth=".8" />
      <path d="M59 82 Q65 71 71 82Z" fill="#274a7a" /><path d="M62 76 v2.4 M65 74.6 v3 M68 76 v2.4" stroke="#dff3ff" strokeWidth=".6" strokeLinecap="round" />
      {/* Полынья Звездочёта: башня на скале */}
      <ellipse cx="36" cy="55" rx="12" ry="6.4" fill="#27365f" stroke="#ffffff" strokeWidth="1" />
      {[[30, 54], [36, 57], [41, 53], [33, 51]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".5" fill="#fff6c9" />)}
      <g transform="translate(24 47)"><path d="M-3 4 L-2 -1 H2 L3 4Z" fill="#7d8aa8" /><rect x="-1.6" y="-6" width="3.2" height="5" fill="#9aa6c2" /><path d="M-2.2 -6 L0 -9.4 L2.2 -6Z" fill="#4a5a8a" /><rect x="-.5" y="-4.4" width="1" height="1.4" fill="#ffd65a" /></g>
      {/* Хрустальный дворец */}
      <ellipse cx="68" cy="54" rx="11" ry="5.6" {...ice} fill="#cfeeff" />
      <g transform="translate(73 46)">
        <path d="M-5 5 V0 L-3.6 -3 L-2.2 0 V5Z M2.2 5 V0 L3.6 -3 L5 0 V5Z" fill="#9fd8f5" stroke="#ffffff" strokeWidth=".4" />
        <path d="M-2.2 5 V-3 L0 -8.4 L2.2 -3 V5Z" fill="#bfe9ff" stroke="#ffffff" strokeWidth=".4" /><path d="M-.6 5 V2 Q0 1 .6 2 V5Z" fill="#5a8fd0" />
        <circle cx="0" cy="-8.8" r=".7" fill="#fff6c9" />
      </g>
      {/* Озеро Спящего Льда */}
      <path d="M40 28 Q44 20 58 20 Q74 20 76 28 Q74 36 58 37 Q44 36 40 28Z" {...ice} fill="#9fcbe8" />
      <path d="M48 27 Q56 22 68 27 M52 31 Q58 28 66 31" fill="none" stroke="#ffffff" strokeWidth=".6" opacity=".8" />
      <path d="M52 29 q6 -4.4 12 0 q-6 2.6 -12 0Z" fill="#4a6fa8" opacity=".45" />
      {firs.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M0 -4 L2.4 0 H-2.4Z M0 -1.6 L3 2.6 H-3Z" fill="#3f6f5a" /><path d="M0 -4 L1.4 -1.6 H-1.4Z" fill="#ffffff" />
        </g>
      ))}
      {flakes.map(([x, y], i) => <path key={i} d={`M${x - 1} ${y} h2 M${x} ${y - 1} v2`} stroke="#ffffff" strokeWidth=".4" opacity=".8" />)}
      {/* тропа */}
      <g fill="none" strokeLinecap="round">
        {["M47 114 Q40 108 36 103", "M38 92 Q50 86 58 80", "M58 72 Q50 64 42 58", "M40 48 Q46 40 52 34"].map((d) => (
          <g key={d}><path d={d} stroke="#27365f" strokeWidth="2" opacity=".25" /><path d={d} stroke="#5a6f9a" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#wvig)" />
    </svg>
  );
}

function ZoneMap() {
  const W = "#5f8f3a", RIM = "#c8e65a";
  const water = { fill: W, stroke: RIM, strokeWidth: 1, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  const dead: [number, number, number][] = [
    [8, 130, 1.1], [18, 122, 1], [88, 128, 1.1], [92, 112, 1], [10, 104, 1], [82, 100, 1], [90, 84, 1.1], [8, 78, 1], [14, 60, 1.1],
    [88, 62, 1], [10, 40, 1], [22, 30, 1.1], [84, 30, 1], [90, 44, 1.1], [14, 18, .9], [78, 14, .9], [26, 108, .9], [72, 76, .9]
  ];
  const sparks: [number, number][] = [[20, 90], [80, 50], [30, 46], [70, 110], [56, 70], [14, 26], [86, 16], [40, 128]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="zland" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#6d6a4a" /><stop offset=".55" stopColor="#56573f" /><stop offset="1" stopColor="#3a3350" />
        </linearGradient>
        <radialGradient id="zglow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#d8ff7a" stopOpacity=".9" /><stop offset="1" stopColor="#d8ff7a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="zpur" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#c58bff" stopOpacity=".9" /><stop offset="1" stopColor="#c58bff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="zvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#14101e" stopOpacity=".6" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#zland)" />
      {/* трещины в земле */}
      <path d="M-2 108 L14 102 L22 110 L38 104 M62 126 L74 118 L86 124 L102 116 M-2 52 L12 58 L20 50 M70 92 L82 88 L92 96" fill="none" stroke="#2c2a22" strokeWidth=".7" opacity=".55" />
      {/* Ржавый канал: прямая протока, трубы и станция */}
      <path d="M22 112 H78 L74 124 H26Z" {...water} />
      <g transform="translate(72 106)"><rect x="-5" y="-4" width="10" height="6" fill="#8a5a3a" /><rect x="-3.6" y="-9" width="2.2" height="5" fill="#6d4a34" /><rect x="1.4" y="-7.4" width="2" height="3.4" fill="#6d4a34" /><path d="M-2.5 -9.6 q1.4 -2.4 0 -4.6" fill="none" stroke="#c8e65a" strokeWidth=".7" strokeLinecap="round" opacity=".8" /></g>
      <path d="M30 108 v5 M36 108 v5" stroke="#a8643a" strokeWidth="1.6" strokeLinecap="round" /><path d="M30 114 v2 M36 114 v2" stroke="#d8ff7a" strokeWidth=".8" strokeLinecap="round" />
      {/* Мёртвый город: пустые дома у затона, вдали станция */}
      <ellipse cx="70" cy="96" rx="13" ry="5.6" {...water} fill="#567a6a" />
      <g transform="translate(60 86)">
        <rect x="0" y="-7" width="4" height="9" fill="#8a8c84" /><rect x="5" y="-10" width="4.4" height="12" fill="#9a9c94" /><rect x="10.4" y="-6" width="4" height="8" fill="#7d7f78" /><rect x="15.4" y="-8.6" width="3.6" height="10.6" fill="#8a8c84" />
        <path d="M1 -5 h2 M1 -2.6 h2 M6 -8 h2.4 M6 -5.4 h2.4 M6 -2.8 h2.4 M11.4 -4 h2 M11.4 -1.6 h2 M16.2 -6.6 h2 M16.2 -4 h2" stroke="#2c2a22" strokeWidth=".7" />
      </g>
      {/* Затонувшая ярмарка: карусель и горка в воде */}
      <ellipse cx="33" cy="87" rx="15" ry="8" {...water} fill="#4f7f52" />
      <g transform="translate(26 82)"><path d="M-5 0 L0 -5 L5 0Z" fill="#d05a5a" /><path d="M-2.4 -2.4 L0 -5 L2.4 -2.4Z" fill="#f2e2a8" /><path d="M-4 0 v3 M0 0 v3.6 M4 0 v3" stroke="#e8d9a0" strokeWidth=".6" /><circle cx="0" cy="-5.6" r=".7" fill="#ffd65a" /></g>
      <path d="M36 88 Q40 76 44 86 Q46 80 49 88" fill="none" stroke="#a8643a" strokeWidth=".9" strokeLinecap="round" /><path d="M38 88 v-5 M42 88 v-6 M46 88 v-4" stroke="#a8643a" strokeWidth=".5" />
      {/* Метеоритный кратер: воронка с фиолетовым светом */}
      <ellipse cx="65" cy="59" rx="17" ry="10" fill="#4a4436" stroke="#2c2a22" strokeWidth="1" />
      <ellipse cx="65" cy="60" rx="12" ry="6.4" fill="#5a3f8a" stroke="#c58bff" strokeWidth=".8" />
      <circle cx="65" cy="60" r="7" fill="url(#zpur)" />
      <path d="M62 62 L63.4 56 L65 62Z M65.6 62 L67.4 54.6 L69 62Z M59 62.6 L60 59 L61.2 62.6Z" fill="#e2c4ff" stroke="#ffffff" strokeWidth=".3" />
      <path d="M84 40 L74 52" stroke="#c58bff" strokeWidth=".8" strokeLinecap="round" strokeDasharray="1.4 1.6" opacity=".7" />
      {/* Сердце Зоны: аномалия над озером и парящие камни */}
      <ellipse cx="47" cy="30" rx="16" ry="8" {...water} fill="#3f6f5f" />
      <circle cx="47" cy="22" r="9" fill="url(#zglow)" /><circle cx="47" cy="22" r="2.6" fill="#f4ffd0" /><circle cx="47" cy="22" r="4.4" fill="none" stroke="#d8ff7a" strokeWidth=".5" opacity=".8" />
      <path d="M36 18 l2.4 -1.4 l1.6 1.6 l-2 1.4Z M56 15 l2 -1 l1.4 1.4 l-1.8 1Z M59 24 l1.6 -.8 l1 1.2 l-1.4 .8Z M33 26 l1.6 -.8 l1 1.2 l-1.4 .8Z" fill="#8a8470" stroke="#2c2a22" strokeWidth=".3" />
      {dead.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <path d="M0 3 V-3 M0 -1 L-2 -3 M0 0 L2 -2.4 M0 -2 L1 -4" fill="none" stroke="#2c2a22" strokeWidth=".7" strokeLinecap="round" />
        </g>
      ))}
      {sparks.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".6" fill="#d8ff7a" opacity=".8" />)}
      {/* тропа */}
      <g fill="none" strokeLinecap="round">
        {["M66 100 Q62 106 58 111", "M46 111 Q40 102 36 96", "M44 82 Q52 72 56 66", "M62 50 Q56 42 52 37"].map((d) => (
          <g key={d}><path d={d} stroke="#14101e" strokeWidth="2" opacity=".3" /><path d={d} stroke="#c8b98a" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#zvig)" />
    </svg>
  );
}

function WorldsendMap() {
  const ROCK = "#2b2633", RIM = "#8f86a8";
  const rock = { fill: ROCK, stroke: RIM, strokeWidth: .7, strokeLinejoin: "round" as const };
  const waves: [number, number][] = [[10, 126], [84, 132], [22, 104], [86, 96], [12, 78], [60, 88], [88, 70], [14, 48], [70, 40], [22, 22], [86, 26], [50, 60], [30, 130]];
  const stars: [number, number][] = [[8, 6], [20, 12], [34, 5], [48, 10], [64, 4], [78, 11], [92, 6], [14, 20], [88, 18], [70, 16], [28, 16]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="esea" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3b5873" /><stop offset=".5" stopColor="#2a3a5c" /><stop offset="1" stopColor="#15132b" />
        </linearGradient>
        <radialGradient id="elava" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffb45a" stopOpacity=".9" /><stop offset="1" stopColor="#ff5a2a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="evig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#07060f" stopOpacity=".65" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#esea)" />
      {stars.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".45" fill="#fff6c9" opacity=".9" />)}
      {waves.map(([x, y], i) => <path key={i} d={`M${x - 3} ${y} q1.5 -1.4 3 0 q1.5 1.4 3 0`} fill="none" stroke="#9fb4d6" strokeWidth=".5" opacity=".5" />)}
      {/* Мыс Бурь: чёрные скалы и молния */}
      <path d="M28 128 L34 112 L42 120 L50 106 L60 118 L66 110 L74 128Z" {...rock} />
      <path d="M62 96 L59 102 H62 L59.4 108" fill="none" stroke="#ffe98a" strokeWidth=".9" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M52 92 q8 -5 16 0 q-2 4 -8 4 q-6 0 -8 -4Z" fill="#4a4a66" opacity=".9" />
      {/* Кладбище китов: рёбра в тумане */}
      <ellipse cx="33" cy="96" rx="15" ry="4" fill="#c9d3e6" opacity=".25" />
      <g fill="none" stroke="#e8e2d0" strokeWidth="1" strokeLinecap="round">
        <path d="M24 96 Q23 86 28 84" /><path d="M29 96 Q28 84 33 82" /><path d="M34 96 Q34 84 38 83" /><path d="M39 96 Q40 87 43 86" />
        <path d="M22 97 H45" strokeWidth=".8" />
      </g>
      {/* Последний маяк: башня с лучом в небо */}
      <path d="M62 82 L66 76 L72 78 L76 82Z" {...rock} />
      <g transform="translate(69 76)"><path d="M-1.8 0 L-1.2 -10 H1.2 L1.8 0Z" fill="#e8e2d0" /><path d="M-1.5 -5 H1.5 M-1.3 -8 H1.3" stroke="#c2413a" strokeWidth="1" /><rect x="-1.5" y="-12" width="3" height="2" fill="#ffe98a" /><path d="M-1.9 -12 L0 -14 L1.9 -12Z" fill="#3a3350" /></g>
      <path d="M69 64 L60 40 L78 40Z" fill="#ffe98a" opacity=".18" />
      {/* Затонувший колосс: голова и рука с трезубцем */}
      <ellipse cx="38" cy="62" rx="14" ry="3" fill="#c9d3e6" opacity=".22" />
      <path d="M31 62 V54 Q31 46 38 46 Q45 46 45 54 V62Z" fill="#7d8c8a" stroke="#c9d6d0" strokeWidth=".6" />
      <path d="M30.4 52 Q38 42 45.6 52 L44 49 L41.6 51 L38 47.4 L34.4 51 L32 49Z" fill="#b89a4a" />
      <path d="M34.4 55 h2.2 M39.4 55 h2.2 M36.6 59 h2.8" stroke="#2b2633" strokeWidth=".7" strokeLinecap="round" />
      <path d="M49 62 V52 M49 52 V42 M46.6 46 V42 M51.4 46 V42 M46.6 46 H51.4" fill="none" stroke="#b89a4a" strokeWidth="1" strokeLinecap="round" />
      <path d="M47.4 62 V55 h3.2 V62Z" fill="#7d8c8a" stroke="#c9d6d0" strokeWidth=".5" />
      {/* Бездна: водоворот */}
      <g fill="none" stroke="#bcd0ee" strokeLinecap="round">
        <ellipse cx="56" cy="28" rx="15" ry="7.4" strokeWidth=".7" opacity=".5" /><ellipse cx="56" cy="28" rx="10.4" ry="5" strokeWidth=".8" opacity=".7" /><ellipse cx="56" cy="28" rx="6" ry="2.8" strokeWidth=".9" />
      </g>
      <ellipse cx="56" cy="28" rx="3" ry="1.4" fill="#07060f" />
      <path d="M70 26 q3 -5 1 -9 q-1 -2 1 -3" fill="none" stroke="#7a4a8a" strokeWidth="1.4" strokeLinecap="round" />
      {/* курс */}
      <g fill="none" strokeLinecap="round">
        {["M46 112 Q40 106 36 100", "M40 90 Q52 84 62 80", "M62 74 Q52 66 46 60", "M42 46 Q46 38 52 33"].map((d) => (
          <g key={d}><path d={d} stroke="#07060f" strokeWidth="2" opacity=".3" /><path d={d} stroke="#e8e2d0" strokeWidth="1.1" strokeDasharray="2.4 1.9" opacity=".85" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#evig)" />
    </svg>
  );
}

function DeepseaMap() {
  const weeds: [number, number, number][] = [[58, 74, 1.2], [68, 72, 1], [72, 80, 1.3], [60, 83, 1], [78, 74, .9], [66, 88, 1.1], [54, 80, .8], [80, 84, 1]];
  const fins: [number, number][] = [[52, 28], [68, 26], [64, 38], [72, 34], [54, 37]];
  const waves: [number, number][] = [[12, 20], [84, 12], [20, 44], [86, 50], [10, 66], [88, 100], [14, 118], [80, 122], [44, 10], [46, 66], [76, 60], [18, 90], [60, 104], [30, 128]];
  return (
    <svg className="mapbase" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="dsea" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#3f93b3" /><stop offset=".4" stopColor="#2b6f9c" /><stop offset="1" stopColor="#173f6e" />
        </linearGradient>
        <radialGradient id="dvig" cx=".5" cy=".5" r=".75">
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#081a30" stopOpacity=".6" />
        </radialGradient>
      </defs>
      <rect width="100" height="140" fill="url(#dsea)" />
      {/* течения */}
      <g fill="none" stroke="#7fc4dd" strokeWidth="1" opacity=".18" strokeLinecap="round">
        <path d="M-2 108 Q30 96 52 110 T102 98" /><path d="M-2 62 Q26 50 50 64 T102 52" /><path d="M-2 22 Q30 12 56 20 T102 10" />
      </g>
      {/* кромка берега и буй у выхода из порта */}
      <path d="M-2 132 Q20 126 40 134 Q60 140 102 130 V142 H-2Z" fill="#a5c07a" stroke="#ead9a6" strokeWidth="1.4" />
      <g transform="translate(60 124)"><path d="M-1.6 2 L0 -3 L1.6 2Z" fill="#d9483b" /><ellipse cx="0" cy="2.2" rx="2.4" ry=".8" fill="#0f3a55" opacity=".4" /></g>
      {/* Тунцовая банка: светлая подводная гора и стая */}
      <ellipse cx="33" cy="100" rx="13" ry="7.5" fill="#4fa7c4" opacity=".7" /><ellipse cx="33" cy="100" rx="8" ry="4.4" fill="#6fc0d6" opacity=".7" />
      {[[22, 96], [26, 104], [42, 97], [44, 103], [38, 107]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q2 -1.4 4 0 q-2 1.4 -4 0 M${x} ${y} l-1.2 -1 v2Z`} fill="#dbeef5" opacity=".8" />)}
      {/* Край океана: провал с водопадом и туманом */}
      <g transform="translate(37 74)">
        <ellipse cx="0" cy="0" rx="9.5" ry="4.6" fill="#dff3f5" opacity=".55" />
        <ellipse cx="0" cy="0" rx="8" ry="3.7" fill="#2a3f8f" />
        <ellipse cx="0" cy=".8" rx="6" ry="2.5" fill="#101a45" />
        {[-6, -3.6, -1.2, 1.2, 3.6, 6].map((x) => <path key={x} d={`M${x} ${-3.2 + Math.abs(x) * .22} v2.2`} stroke="#bcd3f2" strokeWidth=".5" opacity=".7" />)}
        <path d="M-1.4 -1 q-2.6 -4 .4 -7 q2.8 -3 .2 -6.4" fill="none" stroke="#e6ecfa" strokeWidth="2.2" strokeLinecap="round" opacity=".7" />
      </g>
      {/* Море водорослей */}
      {weeds.map(([x, y, k], i) => <ellipse key={i} cx={x} cy={y} rx={4.2 * k} ry={1.9 * k} fill={i % 2 ? "#b9a43a" : "#8f9a3a"} opacity=".8" />)}
      {/* Вулканический остров */}
      <ellipse cx="36" cy="58" rx="12" ry="5" fill="#6fc0d6" opacity=".6" />
      <ellipse cx="37" cy="57.4" rx="8.6" ry="3.4" fill="#3b3a3c" />
      <path d="M30 57 L36 45 L39.4 45 L45 57Z" fill="#4a474a" /><path d="M37.6 45 L39.4 45 L45 57 H40Z" fill="#363436" />
      <path d="M36 45 L37.6 47.4 L39.4 45Z" fill="#e2622f" />
      <path d="M37.6 44 q-2 -3 .6 -5 q2.6 -2 .4 -4.6" fill="none" stroke="#cfd6dc" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
      <path d="M31 56.6 q2 -1.4 4 0" fill="none" stroke="#6f9a5a" strokeWidth="1.2" strokeLinecap="round" />
      {/* Акулья отмель */}
      <ellipse cx="61" cy="32" rx="15" ry="8" fill="#5fb6cf" opacity=".65" /><ellipse cx="61" cy="32" rx="9" ry="4.4" fill="#bfe2d8" opacity=".75" />
      {fins.map(([x, y], i) => <g key={i}><path d={`M${x - 1.6} ${y} Q${x} ${y - 4} ${x + 1} ${y - 4.4} Q${x + .6} ${y - 2} ${x + 1.8} ${y}Z`} fill="#2e3f52" /><path d={`M${x - 2.6} ${y + .3} h5.6`} stroke="#dff3f5" strokeWidth=".4" /></g>)}
      {waves.map(([x, y], i) => <path key={i} d={`M${x} ${y} q2 -1 4 0`} fill="none" stroke="#dff3f5" strokeWidth=".5" opacity=".6" />)}
      {/* маршрут */}
      <g fill="none" strokeLinecap="round">
        {["M47 114 Q40 108 37 104", "M39 94 Q52 86 60 82", "M58 74 Q48 66 41 61", "M41 51 Q50 42 56 36"].map((d) => (
          <g key={d}><path d={d} stroke="#081a30" strokeWidth="2" opacity=".3" /><path d={d} stroke="#f6f3df" strokeWidth="1.2" strokeDasharray="2.4 1.9" /></g>
        ))}
      </g>
      <rect width="100" height="140" fill="url(#dvig)" />
    </svg>
  );
}
