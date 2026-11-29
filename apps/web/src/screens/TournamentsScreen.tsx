import { useCallback, useEffect, useState } from "react";
import { LOCATION_BY_ID, tournamentPhase, type Lang, type MsgKey, type TournamentCurrency, type TournamentRules } from "@bite/shared";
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

/** Карточка турнира: условия, таблица, кнопка участия. Общая для вкладки «Турниры» и окна с главного экрана */
export function TournamentCard({ x, state, t, run, serverNow, onFish, reload, setAsk }: CardProps) {
  const lang = state.player.lang;
  const r = x.rules;
  const cur = (c: TournamentCurrency) => t(c).toLowerCase();
  const phase = tournamentPhase(Date.parse(x.startsAt), Date.parse(x.endsAt), serverNow);
  const kind = tournamentKind(r);
  const prizes = r.prizes.map((p, i) => {
    const share = r.poolShares?.[i] ?? 0;
    return [p > 0 ? `${p} ${cur(r.prizeCurrency)}` : "", share > 0 ? `${share}% ${t("tPool")}` : ""].filter(Boolean).join(" + ");
  });
  (r.poolShares ?? []).slice(r.prizes.length).forEach((share) => prizes.push(share > 0 ? `${share}% ${t("tPool")}` : ""));
  return (
    <section className="tcard">
      <span className={`badge ${phase === "live" ? "live" : ""}`}>
        {phase === "upcoming" ? `${t("tStartsIn")} ${formatLeft(Date.parse(x.startsAt) - serverNow, lang)}`
          : phase === "live" ? `${t("tEndsIn")} ${formatLeft(Date.parse(x.endsAt) - serverNow, lang)}` : t("tFinished")}
      </span>
      <h4>{x.title[lang]}</h4>
      <div className="ttags">
        <span className={`ttag k-${kind}`}>{t(`tKind_${kind}` as MsgKey)}</span>
        <span className={`ttag ${r.minLevel > 1 || r.maxLevel !== undefined ? "lv" : ""}`}>{levelLabel(r, t)}</span>
      </div>
      <ul>
        <li>{LOCATION_BY_ID[r.locationId]?.name[lang]} · {t(`tGear_${r.gear}` as MsgKey)}</li>
        <li>{t("tScoringRule")}: {t(`tScoring_${r.scoring}` as MsgKey)}</li>
        <li>{t("tEntry")}: {r.entry.amount > 0 ? `${r.entry.amount} ${cur(r.entry.currency)}` : t("free")} · {t("tPlayers")}: {x.entrants}{r.maxPlayers ? ` / ${r.maxPlayers}` : ""}</li>
        {prizes.some(Boolean) && <li>{t("tPrizes")}: {prizes.map((p, i) => p && `${i + 1}) ${p}`).filter(Boolean).join(", ")}</li>}
      </ul>

      {x.top.length > 0 && (
        <ol>
          {x.top.slice(0, 5).map((e) => (
            <li key={e.playerId} className={e.playerId === state.player.id ? "me" : ""}>
              <b>{e.rank}</b><span>{e.name}</span>{e.score > 0 ? formatScore(r, e.score, t) : "—"}
            </li>
          ))}
          {x.me && x.me.rank > 5 && <li className="me"><b>{x.me.rank}</b><span>{x.me.name}</span>{x.me.score > 0 ? formatScore(r, x.me.score, t) : "—"}</li>}
        </ol>
      )}

      <div className="acts">
        {x.me ? (
          <>
            <span className="tagon">
              {phase === "finished" && (x.me.prizeCoins > 0 || x.me.prizePearls > 0)
                ? `${t("tPrizeWon")}: ${[x.me.prizeCoins > 0 && `${x.me.prizeCoins} ${cur("coins")}`, x.me.prizePearls > 0 && `${x.me.prizePearls} ${cur("pearls")}`].filter(Boolean).join(", ")}`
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
            {t("tJoin")}{r.entry.amount > 0 ? ` · ${r.entry.amount} ${cur(r.entry.currency)}` : ""}
          </button>
        )}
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
