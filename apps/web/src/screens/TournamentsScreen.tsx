import { useCallback, useEffect, useState } from "react";
import { FISH_BY_ID, LOCATION_BY_ID, REGIONS, payoutFor, tournamentPhase, type Lang, type MsgKey, type TournamentCurrency, type TournamentRules } from "@bite/shared";
import { api, type GameState, type TournamentInfo, type TournamentList } from "../api";
import type { ActiveTournament, ScreenProps } from "../App";
import { TournamentsSkeleton } from "../components/Loading";
import { ConfirmBuy, type BuyAsk } from "../components/ConfirmBuy";
import { PageHead } from "../components/PageHead";

/** «1 ч 05 мин» или «04:32» */
export function formatLeft(ms: number, lang: Lang): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d > 0) return lang === "ru" ? `${d} д ${h} ч` : `${d}d ${h}h`;
  if (h > 0) return lang === "ru" ? `${h} ч ${pad(m)} мин` : `${h}h ${pad(m)}m`;
  return `${pad(m)}:${pad(s % 60)}`;
}

export function formatScore(rules: TournamentRules, score: number, t: (k: MsgKey) => string): string {
  return rules.scoring === "count" ? `${score} ${t("pcs")}` : `${score.toFixed(2)} ${t("kg")}`;
}

/** Фаза турнира с учётом регистрации */
export const phaseOf = (x: TournamentInfo, serverNow: number) =>
  tournamentPhase(Date.parse(x.startsAt), Date.parse(x.endsAt), serverNow, { registration: x.registration, cancelled: x.cancelled });

/** «30 мин», «2 ч», «1 ч 30 мин» */
export function formatDuration(min: number, t: (k: MsgKey) => string): string {
  const h = Math.floor(min / 60), m = min % 60;
  return [h > 0 && `${h} ${t("tHour")}`, m > 0 && `${m} ${t("tMin")}`].filter(Boolean).join(" ");
}

/** Вид турнира по взносу: бесплатный, за монеты или только за жемчуг */
export type TournamentKind = "free" | "coins" | "pearls";
export const tournamentKind = (r: TournamentRules): TournamentKind =>
  r.entry.amount <= 0 ? "free" : r.entry.currency === "pearls" ? "pearls" : "coins";

/** «Все уровни», «С уровня 5» или «Уровни 5–10» */
export function levelLabel(r: TournamentRules, t: (k: MsgKey) => string): string {
  if (r.maxLevel !== undefined) return `${t("tLevelRange")} ${r.minLevel}–${r.maxLevel}`;
  return r.minLevel > 1 ? `${t("tFromLevel")} ${r.minLevel}` : t("tAllLevels");
}

export const levelOk = (r: TournamentRules, level: number): boolean =>
  level >= r.minLevel && (r.maxLevel === undefined || level <= r.maxLevel);

/** Серверное время: часы телефона могут спешить или отставать */
export function useTournaments() {
  const [data, setData] = useState<TournamentList | null>(null);
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(Date.now());
  const load = useCallback(async () => {
    try {
      const d = await api.tournaments();
      setData(d);
      setSkew(Date.parse(d.now) - Date.now());
    } catch { /* сеть моргнула: попробуем в следующий раз */ }
  }, []);
  useEffect(() => {
    void load();
    const poll = setInterval(load, 15_000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [load]);
  return { data, serverNow: now + skew, load };
}

interface CardProps {
  x: TournamentInfo;
  state: GameState;
  t: (k: MsgKey) => string;
  run: ScreenProps["run"];
  serverNow: number;
  onFish: (t: ActiveTournament) => void;
  /** Перечитать список после вступления */
  reload: () => Promise<void>;
  /** Платный вход подтверждается отдельным окном */
  setAsk: (a: BuyAsk) => void;
}

/** Сумма с монеткой или жемчужиной */
function Amount({ n, currency, t }: { n: number; currency: TournamentCurrency; t: (k: MsgKey) => string }) {
  return <span className={`amt ${currency}`}><i aria-hidden="true" />{n.toLocaleString()} {t(currency).toLowerCase()}</span>;
}

/** Карточка турнира: фото локации, условия строками, призы по местам, участники. Общая для вкладки «Турниры» и окна с главного экрана */
export function TournamentCard({ x, state, t, run, serverNow, onFish, reload, setAsk, full }: CardProps & { full?: boolean }) {
  const lang = state.player.lang;
  const r = x.rules;
  const loc = LOCATION_BY_ID[r.locationId];
  const region = loc && REGIONS.find((g) => g.id === loc.regionId);
  const phase = phaseOf(x, serverNow);
  const kind = tournamentKind(r);
  const reg = phase === "registration";
  const need = Math.max(0, (r.minPlayers ?? 0) - x.entrants);
  // В турнире на самую крупную рыбу рядом с участником виден вид его рыбы
  const showFish = r.scoring === "biggest_fish";
  // Места: гарантированный приз и/или доля от взносов
  const places = Math.max(r.prizes.length, r.poolShares?.length ?? 0);
  // Призы считаются от текущего числа участников: доли от взносов растут, пока люди вступают
  const prizeRows = Array.from({ length: places }, (_, i) => ({ pay: payoutFor(r, i + 1, x.entrants), share: r.poolShares?.[i] ?? 0 }));
  const dynamic = (r.poolShares ?? []).some((v) => v > 0) && r.entry.amount > 0;
  const pool = dynamic ? Math.floor((r.entry.amount * x.entrants * (r.poolShares ?? []).reduce((a, b) => a + b, 0)) / 100) : 0;
  const shown = full ? 10 : 5;
  const top = x.top.slice(0, shown);
  const meOutside = x.me && x.me.rank > shown ? x.me : null;
  const rest = x.entrants - top.length - (meOutside ? 1 : 0);
  // Фонд: гарантированные призы плюс доли от взносов
  const fund = prizeRows.reduce((acc, p) => ({ coins: acc.coins + p.pay.coins, pearls: acc.pearls + p.pay.pearls }), { coins: 0, pearls: 0 });
  const fundCur: TournamentCurrency = fund.pearls > 0 && fund.coins === 0 ? "pearls" : "coins";
  const when = reg ? `${t("tReg")} · ${x.entrants} / ${r.minPlayers}`
    : phase === "upcoming" ? `${t("tStartsIn")} ${formatLeft(Date.parse(x.startsAt) - serverNow, lang)}`
    : phase === "live" ? `${t("tLiveShort")} · ${formatLeft(Date.parse(x.endsAt) - serverNow, lang)}`
    : phase === "cancelled" ? t("tCancelled") : t("tFinished");
  return (
    <section className={`tcard ph-${phase}`}>
      <div className="thero" style={loc ? { backgroundImage: `url(/locations/${loc.art ?? loc.id}.jpg), url(/locations/${loc.art ?? loc.id}.thumb.jpg)`, backgroundPositionY: `${Math.round((loc.bgHorizon ?? 0.45) * 100)}%` } : undefined}>
        <span className={`tc-chip ${phase === "live" ? "live" : reg ? "reg" : ""}`}>{(phase === "live" || reg) && <i className="dot" />}{when}</span>
        <span className="tc-chip">{t(`tKind_${kind}` as MsgKey)}</span>
      </div>

      <div className="tbody">
        <div className="tc-title">
          <h4>{x.title[lang]}</h4>
          <small>{[loc?.name[lang] ?? r.locationId, region?.name[lang], levelLabel(r, t).toLowerCase()].filter(Boolean).join(" · ")}</small>
        </div>

        <div className="tc-kv">
          <div><small>{r.entry.amount > 0 ? t("tfCost") : t("tfFund")}</small>
            <b>{r.entry.amount > 0
              ? <><span className={`cur ${r.entry.currency === "pearls" ? "pearl" : "coin"}`} />{r.entry.amount.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</>
              : <><span className={`cur ${fundCur === "pearls" ? "pearl" : "coin"}`} />{fund[fundCur].toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</>}</b></div>
          <div><small>{t("tfPlayers")}</small><b>{x.entrants}{r.maxPlayers ? <em> / {r.maxPlayers}</em> : ""}</b></div>
          <div><small>{t("tfScoring")}</small><b className="sm">{t(`tScoring_${r.scoring}` as MsgKey) || "—"}</b></div>
        </div>

        <div className="tc-tags">
          <span>{t(`tGear_${r.gear}` as MsgKey)}</span>
          {r.durationMin !== undefined && <span>{formatDuration(r.durationMin, t)}</span>}
          {reg && r.minPlayers !== undefined && <span>{t("tfStartWhen")} {r.minPlayers} {t("tfPlayersGen")}</span>}
        </div>

        {reg && r.minPlayers !== undefined && (
          <div className="treg">
            <div className="treg-head"><b>{x.entrants} / {r.minPlayers}</b><span>{t("tRegNeed")}: {need}</span></div>
            <span className="treg-bar"><i style={{ width: `${Math.min(100, (x.entrants / r.minPlayers) * 100)}%` }} /></span>
            <small>{t("tRegCloses")} {formatLeft(Date.parse(x.endsAt) - serverNow, lang)}</small>
          </div>
        )}
        {phase === "cancelled" && <p className="tcancel">{t("tCancelledNote")}</p>}

        {prizeRows.length > 0 && (
          <div className="tblock">
            <h5>{t("tPrizes")}{dynamic && <small> · {t("tfPoolGrows")}</small>}</h5>
            <ol className="tc-prizes">
              {prizeRows.map((p, i) => (
                <li key={i}>
                  <b className={`medal m${i + 1}`}>{i + 1}</b>
                  {(["coins", "pearls"] as const).filter((c) => p.pay[c] > 0).map((c) => (
                    <span key={c}><span className={`cur ${c === "pearls" ? "pearl" : "coin"}`} />{p.pay[c].toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>
                  ))}
                  {p.pay.coins === 0 && p.pay.pearls === 0 && <span>—</span>}
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="tblock">
          <h5>{t("tfPlayerList")}{x.entrants > 0 ? ` · ${x.entrants}` : ""}</h5>
          {x.entrants === 0 ? <p className="tnone">{t("tfNobody")}</p> : (
            <ol className="tplayers">
              {top.map((e) => (
                <li key={e.playerId} className={e.playerId === state.player.id ? "me" : ""}>
                  <b>{e.rank}</b><span>{e.name}{showFish && e.bestFishId && <small>{FISH_BY_ID[e.bestFishId]?.name[lang]}</small>}</span><em>{e.score > 0 ? formatScore(r, e.score, t) : "—"}</em>
                </li>
              ))}
              {meOutside && <li className="me"><b>{meOutside.rank}</b><span>{meOutside.name}{showFish && meOutside.bestFishId && <small>{FISH_BY_ID[meOutside.bestFishId]?.name[lang]}</small>}</span><em>{meOutside.score > 0 ? formatScore(r, meOutside.score, t) : "—"}</em></li>}
              {rest > 0 && <li className="more">{lang === "ru" ? `${t("tfMore")} ${rest}` : `+${rest} more`}</li>}
            </ol>
          )}
        </div>

        <div className="acts">
          {x.me ? (
            <>
              <span className="tagon">
                {phase === "finished" && (x.me.prizeCoins > 0 || x.me.prizePearls > 0)
                  ? `${t("tPrizeWon")}: ${[x.me.prizeCoins > 0 && `${x.me.prizeCoins} ${t("coins").toLowerCase()}`, x.me.prizePearls > 0 && `${x.me.prizePearls} ${t("pearls").toLowerCase()}`].filter(Boolean).join(", ")}`
                  : phase === "cancelled" ? t("tCancelled") : reg ? t("tRegistered") : x.me.score > 0 ? `${t("tYourPlace")}: ${x.me.rank}` : t("tJoined")}
              </span>
              {phase === "live" && <button className="tc-btn" onClick={() => onFish({ id: x.id, title: x.title, rules: r, endsAt: x.endsAt })}>{t("tFish")}</button>}
            </>
          ) : phase === "finished" || phase === "cancelled" ? null : !levelOk(r, state.player.level) ? (
            <span className="lock">{t("needLevel")} {r.minLevel}{r.maxLevel ? `–${r.maxLevel}` : ""}</span>
          ) : (
            <button className="tc-btn" onClick={async () => {
              const join = async () => { await run(() => api.joinTournament(x.id)); await reload(); };
              // Платный вход подтверждается, бесплатный сразу
              if (r.entry.amount > 0) setAsk({ title: "joinQ", name: x.title[lang], price: r.entry.amount, currency: r.entry.currency, ok: reg ? "tRegister" : "tJoin", onOk: join });
              else await join();
            }}>
              {t(reg ? "tRegister" : "tJoin")}{r.entry.amount > 0 && <> · <span className={`cur ${r.entry.currency === "pearls" ? "pearl" : "coin"}`} />{r.entry.amount}</>}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

type Seg = "live" | "soon" | "done";
const segOf = (ph: string): Seg => ph === "live" ? "live" : ph === "finished" || ph === "cancelled" ? "done" : "soon";

export function TournamentsScreen({ state, t, run, onFish, toPearls }: ScreenProps & { onFish: (t: ActiveTournament) => void }) {
  const lang = state.player.lang;
  const { data, serverNow, load } = useTournaments();
  const [ask, setAsk] = useState<BuyAsk | null>(null);
  const [seg, setSeg] = useState<Seg | null>(null);
  const head = <PageHead title={t("tabCup")} coins={state.player.coins} pearls={state.player.pearls} lang={lang} onPearls={toPearls} />;

  if (!data) return <div className="list cup">{head}<TournamentsSkeleton /></div>;
  const by = (k: Seg) => data.tournaments.filter((x) => segOf(phaseOf(x, serverNow)) === k);
  // По умолчанию открыта первая непустая вкладка: идущие, потом скорые
  const cur: Seg = seg ?? (by("live").length ? "live" : by("soon").length ? "soon" : "done");
  const shown = by(cur);

  return (
    <div className="list cup">
      {ask && <ConfirmBuy ask={ask} wallet={ask.currency === "pearls" ? state.player.pearls : state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
      {head}
      <div className="segs" role="tablist">
        {(["live", "soon", "done"] as const).map((k) => {
          const n = by(k).length;
          return (
            <button key={k} role="tab" aria-selected={cur === k} className={cur === k ? "on" : ""} onClick={() => setSeg(k)}>
              {t(k === "live" ? "tSegLive" : k === "soon" ? "tSegSoon" : "tSegDone")}{k !== "done" && n > 0 && <em>{n}</em>}
            </button>
          );
        })}
      </div>

      {data.tournaments.length === 0 ? <div className="empty">{t("noTournaments")}</div> : shown.length === 0 && <div className="empty">{t("tNoneHere")}</div>}

      {shown.map((x) => (
        <TournamentCard key={x.id} x={x} state={state} t={t} run={run} serverNow={serverNow} onFish={onFish} reload={load} setAsk={setAsk} />
      ))}
    </div>
  );
}
