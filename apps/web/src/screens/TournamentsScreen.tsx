import { useCallback, useEffect, useState } from "react";
import {
  GEAR, LOCATIONS, LOCATION_BY_ID, SLOTS, STARTER_LOADOUT, tournamentPhase,
  type GearRule, type Lang, type MsgKey, type Scoring, type TournamentCurrency, type TournamentDraft, type TournamentRules
} from "@bite/shared";
import { api, type TournamentInfo, type TournamentList } from "../api";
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

export function TournamentsScreen({ state, t, run, onFish }: ScreenProps & { onFish: (t: ActiveTournament) => void }) {
  const lang = state.player.lang;
  const [data, setData] = useState<TournamentList | null>(null);
  const [skew, setSkew] = useState(0); // разница часов сервера и телефона
  const [now, setNow] = useState(Date.now());
  const [creating, setCreating] = useState(false);
  const [ask, setAsk] = useState<BuyAsk | null>(null);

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

  if (!data) return <TournamentsSkeleton />;
  const cur = (c: TournamentCurrency) => t(c).toLowerCase();

  return (
    <div className="list">
      {ask && <ConfirmBuy ask={ask} wallet={ask.currency === "pearls" ? state.player.pearls : state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
      {data.isAdmin && !creating && <button className="mini ghost" onClick={() => setCreating(true)}>{t("tCreate")}</button>}
      {creating && <Constructor lang={lang} t={t} onCancel={() => setCreating(false)}
        onSave={async (d) => { const ok = await run(() => api.createTournament(d)); if (ok) { setCreating(false); await load(); } }} />}

      {data.tournaments.length === 0 && !creating && <div className="empty">{t("noTournaments")}</div>}

      {data.tournaments.map((x: TournamentInfo) => {
        const r = x.rules;
        const serverNow = now + skew;
        const phase = tournamentPhase(Date.parse(x.startsAt), Date.parse(x.endsAt), serverNow);
        const levelOk = state.player.level >= r.minLevel && (r.maxLevel === undefined || state.player.level <= r.maxLevel);
        const prizes = r.prizes.map((p, i) => {
          const share = r.poolShares?.[i] ?? 0;
          return [p > 0 ? `${p} ${cur(r.prizeCurrency)}` : "", share > 0 ? `${share}% ${t("tPool")}` : ""].filter(Boolean).join(" + ");
        });
        (r.poolShares ?? []).slice(r.prizes.length).forEach((share) => prizes.push(share > 0 ? `${share}% ${t("tPool")}` : ""));
        return (
          <section key={x.id} className="tcard">
            <span className={`badge ${phase === "live" ? "live" : ""}`}>
              {phase === "upcoming" ? `${t("tStartsIn")} ${formatLeft(Date.parse(x.startsAt) - serverNow, lang)}`
                : phase === "live" ? `${t("tEndsIn")} ${formatLeft(Date.parse(x.endsAt) - serverNow, lang)}` : t("tFinished")}
            </span>
            <h4>{x.title[lang]}</h4>
            <ul>
              <li>{LOCATION_BY_ID[r.locationId]?.name[lang]} · {t(`tGear_${r.gear}` as MsgKey)}</li>
              <li>{t("tScoringRule")}: {t(`tScoring_${r.scoring}` as MsgKey)} · {t("tLevels")} {r.minLevel}{r.maxLevel ? `–${r.maxLevel}` : ""}</li>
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
              ) : phase === "finished" ? null : !levelOk ? (
                <span className="lock">{t("needLevel")} {r.minLevel}{r.maxLevel ? `–${r.maxLevel}` : ""}</span>
              ) : (
                <button className="mini" onClick={async () => {
                  const join = async () => { await run(() => api.joinTournament(x.id)); await load(); };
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
      })}
    </div>
  );
}

const numList = (s: string): number[] => s.split(",").map((x) => x.trim()).filter(Boolean).map(Number);

/** Конструктор турнира для администратора */
function Constructor({ lang, t, onSave, onCancel }: { lang: Lang; t: (k: MsgKey) => string; onSave: (d: TournamentDraft) => void; onCancel: () => void }) {
  const [f, setF] = useState({
    ru: "", en: "", locationId: LOCATIONS[0]!.id, gear: "free_only" as GearRule, kit: { ...STARTER_LOADOUT },
    minLevel: "1", scoring: "total_weight" as Scoring, entryCurrency: "coins" as TournamentCurrency, entry: "0",
    prizeCurrency: "coins" as TournamentCurrency, prizes: "500, 250, 100", pool: "", startIn: "0", duration: "60"
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = () => {
    const start = Date.now() + Number(f.startIn) * 60_000;
    const pool = numList(f.pool);
    onSave({
      title: { ru: f.ru, en: f.en || f.ru },
      startsAt: new Date(start).toISOString(),
      endsAt: new Date(start + Number(f.duration) * 60_000).toISOString(),
      rules: {
        locationId: f.locationId, gear: f.gear, ...(f.gear === "kit" ? { kit: f.kit } : {}),
        minLevel: Number(f.minLevel), scoring: f.scoring,
        entry: { currency: f.entryCurrency, amount: Number(f.entry) },
        prizes: numList(f.prizes), prizeCurrency: f.prizeCurrency, ...(pool.length ? { poolShares: pool } : {})
      }
    });
  };
  const currency = (k: "entryCurrency" | "prizeCurrency") => (
    <select value={f[k]} onChange={(e) => set(k, e.target.value as TournamentCurrency)}>
      <option value="coins">{t("coins")}</option><option value="pearls">{t("pearls")}</option>
    </select>
  );
  return (
    <section>
      <h3>{t("tCreate")}</h3>
      <div className="form">
        <label>{t("tTitleRu")}<input value={f.ru} maxLength={60} onChange={(e) => set("ru", e.target.value)} /></label>
        <label>{t("tTitleEn")}<input value={f.en} maxLength={60} onChange={(e) => set("en", e.target.value)} /></label>
        <label>{t("location")}
          <select value={f.locationId} onChange={(e) => set("locationId", e.target.value)}>
            {LOCATIONS.map((l) => <option key={l.id} value={l.id}>{l.name[lang]}</option>)}
          </select>
        </label>
        <label>{t("tGearRule")}
          <select value={f.gear} onChange={(e) => set("gear", e.target.value as GearRule)}>
            {(["free_only", "any", "kit"] as GearRule[]).map((g) => <option key={g} value={g}>{t(`tGear_${g}` as MsgKey)}</option>)}
          </select>
        </label>
        {f.gear === "kit" && SLOTS.map((s) => (
          <label key={s}>{t(`slot_${s}` as MsgKey)}
            <select value={f.kit[s]} onChange={(e) => set("kit", { ...f.kit, [s]: e.target.value })}>
              {GEAR.filter((g) => g.slot === s).map((g) => <option key={g.id} value={g.id}>{g.name[lang]}</option>)}
            </select>
          </label>
        ))}
        <div className="two">
          <label>{t("tScoringRule")}
            <select value={f.scoring} onChange={(e) => set("scoring", e.target.value as Scoring)}>
              {(["total_weight", "biggest_fish", "count"] as Scoring[]).map((g) => <option key={g} value={g}>{t(`tScoring_${g}` as MsgKey)}</option>)}
            </select>
          </label>
          <label>{t("tLevels")}<input inputMode="numeric" value={f.minLevel} onChange={(e) => set("minLevel", e.target.value)} /></label>
        </div>
        <div className="two">
          <label>{t("tEntry")}<input inputMode="numeric" value={f.entry} onChange={(e) => set("entry", e.target.value)} /></label>
          <label>{t("tCurrency")}{currency("entryCurrency")}</label>
        </div>
        <div className="two">
          <label>{t("tPrizeList")}<input value={f.prizes} onChange={(e) => set("prizes", e.target.value)} /></label>
          <label>{t("tCurrency")}{currency("prizeCurrency")}</label>
        </div>
        <label>{t("tPoolList")}<input value={f.pool} placeholder="50, 30, 20" onChange={(e) => set("pool", e.target.value)} /></label>
        <div className="two">
          <label>{t("tStartIn")}<input inputMode="numeric" value={f.startIn} onChange={(e) => set("startIn", e.target.value)} /></label>
          <label>{t("tDuration")}<input inputMode="numeric" value={f.duration} onChange={(e) => set("duration", e.target.value)} /></label>
        </div>
        <div className="acts">
          <button className="mini" onClick={save}>{t("tSave")}</button>
          <button className="mini ghost" onClick={onCancel}>{t("cancel")}</button>
        </div>
      </div>
    </section>
  );
}
