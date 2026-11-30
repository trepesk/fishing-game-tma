import { useState, type ReactNode } from "react";
import type { MsgKey } from "@bite/shared";
import type { GameState } from "../api";
import type { ActiveTournament, ScreenProps } from "../App";
import { ConfirmBuy, type BuyAsk } from "./ConfirmBuy";
import { TournamentCard, formatLeft, levelOk, phaseOf, tournamentKind, useTournaments } from "../screens/TournamentsScreen";

/** Короткий обратный отсчёт для узкой плашки: «1:58:07», «04:32», больше суток «2 д 5 ч» */
function countdown(ms: number, lang: "ru" | "en"): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 86400) return formatLeft(ms, lang);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** Сколько турниров помещается в колонку слева; остальные на вкладке «Турниры» */
const MAX_CHIPS = 4;

interface Props {
  state: GameState;
  t: (k: MsgKey) => string;
  run: ScreenProps["run"];
  /** Во время заброса и боя колонку прячем, но список продолжает обновляться */
  hidden: boolean;
  onFish: (t: ActiveTournament) => void;
  /** Что показать в колонке под турнирами (кнопка заданий) */
  after?: ReactNode;
  /** panel: внутри сводки на экране рыбалки, один ближайший турнир плиткой рядом с заданиями */
  variant?: "panel";
}

/** Идущие турниры в колонке слева на экране рыбалки: таймер до конца, по нажатию подробности */
export function TourRail({ state, t, run, hidden, onFish, after, variant }: Props) {
  const lang = state.player.lang;
  const { data, serverNow, load } = useTournaments();
  const [openId, setOpenId] = useState<number | null>(null);
  const [ask, setAsk] = useState<BuyAsk | null>(null);

  // Идущие сверху (раньше кончаются выше), под ними те, где идёт регистрация (ближе к набору выше)
  const all = data?.tournaments ?? [];
  const running = all.filter((x) => phaseOf(x, serverNow) === "live").sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  const registering = all.filter((x) => phaseOf(x, serverNow) === "registration")
    .sort((a, b) => ((b.entrants / (b.rules.minPlayers ?? 1)) - (a.entrants / (a.rules.minPlayers ?? 1))));
  const live = [...running, ...registering];
  const open = live.find((x) => x.id === openId) ?? data?.tournaments.find((x) => x.id === openId) ?? null;
  if (live.length === 0 && !open && !after) return null;

  const cup = (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4m-4 3v4m-4 3h8m-6 0 .5-3h3l.5 3" />
    </svg>
  );
  const first = live[0];
  return (
    <>
      {variant === "panel" && !hidden && (live.length > 0 || after) && (
        <div className="hud-chips">
          {first && (() => {
            const reg = first.registration;
            const left = Date.parse(first.endsAt) - serverNow;
            return (
              <button className={`hud-chip tour${first.me ? " joined" : ""}${reg ? " reg" : " live"}`} onClick={() => setOpenId(first.id)}>
                <span className="hud-ic">{cup}{live.length > 1 && <b>{live.length}</b>}</span>
                <span className="hud-txt">
                  <b>{first.title[lang]}</b>
                  <small>
                    <em className={`hud-st ${reg ? "reg" : "live"}`}>{t(reg ? "tReg" : "tLiveShort")}</em>
                    {reg ? `${first.entrants}/${first.rules.minPlayers}` : <time>{countdown(left, lang)}</time>}
                  </small>
                </span>
              </button>
            );
          })()}
          {after}
        </div>
      )}
      {variant !== "panel" && !hidden && (live.length > 0 || after) && (
        <div className="tour-rail" aria-label={t("tActive")}>
          {live.slice(0, MAX_CHIPS).map((x) => {
            const r = x.rules;
            const kind = tournamentKind(r);
            const left = Date.parse(x.endsAt) - serverNow;
            const reg = x.registration;
            const locked = !x.me && !levelOk(r, state.player.level);
            return (
              <button key={x.id} className={`tchip k-${kind}${x.me ? " joined" : ""}${locked ? " locked" : ""}${!reg && left < 10 * 60_000 ? " soon" : ""}${reg ? " reg" : ""}`} onClick={() => setOpenId(x.id)}>
                <span className="tchip-ico" aria-hidden="true">
                  {kind === "pearls" ? <i className="pearl-dot" /> : (
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4m-4 3v4m-4 3h8" />
                    </svg>
                  )}
                </span>
                <span className="tchip-txt">
                  <b>{x.title[lang]}</b>
                  <small>
                    {reg
                      ? <span className="tchip-reg"><i style={{ width: `${Math.min(100, (x.entrants / (r.minPlayers ?? 1)) * 100)}%` }} /><b>{x.entrants}/{r.minPlayers}</b></span>
                      : <time>{countdown(left, lang)}</time>}
                    {r.minLevel > 1 && <em>{r.minLevel}+ {t("tLvl")}</em>}
                  </small>
                </span>
              </button>
            );
          })}
          {live.length > MAX_CHIPS && <span className="tchip-more">+{live.length - MAX_CHIPS}</span>}
          {after}
        </div>
      )}

      {open && !hidden && (
        <div className="shop-dim" onClick={() => setOpenId(null)}>
          <div className="shop-confirm modal tour-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="tclose" aria-label={t("close")} onClick={() => setOpenId(null)}>×</button>
            <TournamentCard full x={open} state={state} t={t} run={run} serverNow={serverNow} reload={load} setAsk={setAsk}
              onFish={(tour) => { setOpenId(null); onFish(tour); }} />
          </div>
        </div>
      )}
      {ask && <ConfirmBuy ask={ask} wallet={ask.currency === "pearls" ? state.player.pearls : state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
    </>
  );
}
