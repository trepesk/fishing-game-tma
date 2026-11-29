import { useCallback, useEffect, useState } from "react";
import { LOCATION_BY_ID, REGIONS, payoutFor, tournamentPhase, type Lang, type MsgKey, type TournamentCurrency, type TournamentRules } from "@bite/shared";
import { api, type GameState, type TournamentInfo, type TournamentList } from "../api";
import type { ActiveTournament, ScreenProps } from "../App";
import { TournamentsSkeleton } from "../components/Loading";
import { ConfirmBuy, type BuyAsk } from "../components/ConfirmBuy";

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
  const phase = tournamentPhase(Date.parse(x.startsAt), Date.parse(x.endsAt), serverNow);
  const kind = tournamentKind(r);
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
  return (
    <section className="tcard">
      <div className="thero" style={loc ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,0) 35%, rgba(0,0,0,.7)), url(/locations/${loc.art ?? loc.id}.jpg), url(/locations/${loc.art ?? loc.id}.thumb.jpg)`, backgroundPositionY: `${Math.round((loc.bgHorizon ?? 0.45) * 100)}%` } : undefined}>
        <span className={`badge ${phase === "live" ? "live" : ""}`}>
          {phase === "upcoming" ? `${t("tStartsIn")} ${formatLeft(Date.parse(x.startsAt) - serverNow, lang)}`
            : phase === "live" ? `${t("tEndsIn")} ${formatLeft(Date.parse(x.endsAt) - serverNow, lang)}` : t("tFinished")}
        </span>
        <div className="thero-foot">
          <h4>{x.title[lang]}</h4>
          <div className="ttags">
            <span className={`ttag k-${kind}`}>{t(`tKind_${kind}` as MsgKey)}</span>
            <span className={`ttag ${r.minLevel > 1 || r.maxLevel !== undefined ? "lv" : ""}`}>{levelLabel(r, t)}</span>
          </div>
        </div>
      </div>

      <div className="tbody">
        <dl className="tfacts">
          <div><dt>{t("tfLocation")}</dt><dd>{loc?.name[lang] ?? r.locationId}{region && <small>{region.name[lang]}</small>}</dd></div>
          <div><dt>{t("tfCost")}</dt><dd>{r.entry.amount > 0 ? <Amount n={r.entry.amount} currency={r.entry.currency} t={t} /> : <span className="free">{t("tfFree")}</span>}</dd></div>
          <div><dt>{t("tfLevel")}</dt><dd>{levelLabel(r, t)}</dd></div>
          <div><dt>{t("tfGear")}</dt><dd>{t(`tGear_${r.gear}` as MsgKey)}</dd></div>
          <div><dt>{t("tfScoring")}</dt><dd>{t(`tScoring_${r.scoring}` as MsgKey)}</dd></div>
          <div><dt>{t("tfPlayers")}</dt><dd>{x.entrants}{r.maxPlayers ? ` / ${r.maxPlayers}` : ""}</dd></div>
        </dl>

        {prizeRows.length > 0 && (
          <div className="tblock">
            <h5>{t("tPrizes")}</h5>
            {dynamic && (
              <div className="tpool">
                <span><b>{t("tfPool")}</b><small>{t("tfPoolGrows")}</small></span>
                <Amount n={pool} currency={r.entry.currency} t={t} />
              </div>
            )}
            <ol className="tprizes">
              {prizeRows.map((p, i) => (
                <li key={i}>
                  <b className={`medal m${i + 1}`}>{i + 1}</b>
                  <span>{p.share > 0 && <small>{p.share}% {t("tPool")}</small>}</span>
                  <em>
                    {(["coins", "pearls"] as const).filter((c) => p.pay[c] > 0).map((c, k) => (
                      <span key={c}>{k > 0 && " + "}<Amount n={p.pay[c]} currency={c} t={t} /></span>
                    ))}
                    {p.pay.coins === 0 && p.pay.pearls === 0 && "—"}
                  </em>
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
                  <b>{e.rank}</b><span>{e.name}</span><em>{e.score > 0 ? formatScore(r, e.score, t) : "—"}</em>
                </li>
              ))}
              {meOutside && <li className="me"><b>{meOutside.rank}</b><span>{meOutside.name}</span><em>{meOutside.score > 0 ? formatScore(r, meOutside.score, t) : "—"}</em></li>}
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
                  : x.me.score > 0 ? `${t("tYourPlace")}: ${x.me.rank}` : t("tJoined")}
              </span>
              {phase === "live" && <button className="mini" onClick={() => onFish({ id: x.id, title: x.title, rules: r, endsAt: x.endsAt })}>{t("tFish")}</button>}
            </>
          ) : phase === "finished" ? null : !levelOk(r, state.player.level) ? (
            <span className="lock">{t("needLevel")} {r.minLevel}{r.maxLevel ? `–${r.maxLevel}` : ""}</span>
          ) : (
            <button className="mini" onClick={async () => {
              const join = async () => { await run(() => api.joinTournament(x.id)); await reload(); };
              // Платный вход подтверждается, бесплатный сразу
              if (r.entry.amount > 0) setAsk({ title: "joinQ", name: x.title[lang], price: r.entry.amount, currency: r.entry.currency, ok: "tJoin", onOk: join });
              else await join();
            }}>
              {t("tJoin")}{r.entry.amount > 0 ? ` · ${r.entry.amount} ${t(r.entry.currency).toLowerCase()}` : ""}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function TournamentsScreen({ state, t, run, onFish }: ScreenProps & { onFish: (t: ActiveTournament) => void }) {
  const lang = state.player.lang;
  const { data, serverNow, load } = useTournaments();
  const [ask, setAsk] = useState<BuyAsk | null>(null);

  if (!data) return <TournamentsSkeleton />;

  return (
    <div className="list">
      {ask && <ConfirmBuy ask={ask} wallet={ask.currency === "pearls" ? state.player.pearls : state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}

      {data.tournaments.length === 0 && <div className="empty">{t("noTournaments")}</div>}

      {data.tournaments.map((x) => (
        <TournamentCard key={x.id} x={x} state={state} t={t} run={run} serverNow={serverNow} onFish={onFish} reload={load} setAsk={setAsk} />
      ))}
    </div>
  );
}
