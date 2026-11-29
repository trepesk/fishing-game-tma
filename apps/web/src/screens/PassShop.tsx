import { useEffect, useState } from "react";
import { PEARL_PASSES, REGIONS, groupPassPrice, passGroups, type Location, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { ConfirmBuy, type BuyAsk } from "../components/ConfirmBuy";
import { Pic } from "../components/Loading";

/** Сколько осталось: «2 д 5 ч» или «3 ч 20 мин» */
export function leftText(iso: string | undefined, t: ScreenProps["t"]): string {
  const min = Math.max(1, Math.round((Date.parse(iso ?? "") - Date.now()) / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return `${d ? `${d} ${t("dShort")} ` : ""}${h ? `${h} ${t("hShort")} ` : ""}${d ? "" : `${m} ${t("mShort")}`}`.trim();
}

/**
 * Магазин: пропуски на места за жемчуг. Если в регионе два и больше таких мест, пропуск один на все.
 * Купить можно заранее, не переезжая; новый срок прибавляется к действующему.
 */
export function PassShop({ state, t, run }: ScreenProps) {
  const { lang, level, pearls } = state.player;
  const [ask, setAsk] = useState<BuyAsk | null>(null);
  return (
    <div className="pass-list">
      {ask && <ConfirmBuy ask={ask} wallet={pearls} lang={lang} t={t} onClose={() => setAsk(null)} />}
      <p className="tip">{t("passShopNote")}</p>
      {passGroups().map((group) => {
        const first = group[0]!;
        const region = REGIONS.find((r) => r.id === first.regionId);
        const multi = group.length > 1;
        const minLvl = Math.min(...group.map((l) => l.minLevel));
        const locked = level < minLvl;
        const until = group.map((l) => state.passes?.[l.id]).filter(Boolean).sort().pop();
        return (
          <article className={`shop-hero pearl pass-card ${locked ? "locked" : ""}`} key={first.id}>
            <header>
              <Pic className="pass-art" src={`/gear/pass_${first.id}.png`} ph={{ w: 84, h: 84, shape: "ticket" }} />
              <span className="pass-kicker">{region?.name[lang]}</span>
              <h3>{multi ? t("passRegion") : first.name[lang]}</h3>
              {multi && <span className="pass-badge">{t("passAllSpots")} · {group.length}</span>}
            </header>
            {multi ? <ul className="pass-spots">
              {group.map((l: Location) => (
                <li key={l.id} className={level < l.minLevel ? "off" : ""}>
                  <i className="pearl-dot" /><span>{l.name[lang]}</span>
                  <small>{level < l.minLevel ? `${t("level")} ${l.minLevel}` : `${l.pearlFee} ${t("pearlUnit")} / ${t("pass_day").toLowerCase()}`}</small>
                </li>
              ))}
            </ul> : <p className="pass-fee">{first.pearlFee} {t("pearlUnit")} / {t("pass_day").toLowerCase()}</p>}
            {until && <span className="tagon pass-active">{t("passLeft")} {leftText(until, t)}</span>}
            {locked ? (
              <span className="shop-cta locked">{t("needLevel")} {minLvl}</span>
            ) : (
              <div className="passrow">
                {PEARL_PASSES.map((ps) => {
                  const price = groupPassPrice(first.id, level, ps.id);
                  return (
                    <button key={ps.id} className="mini pearl pass" disabled={pearls < price} onClick={() => setAsk({
                      title: "passQ", name: multi ? `${t("passRegion")} · ${region?.name[lang] ?? ""}` : first.name[lang],
                      art: <Pic className="pass-art confirm" src={`/gear/pass_${first.id}.png`} ph={{ w: 84, h: 84, shape: "ticket" }} />,
                      lines: [[t("f_term"), until ? `+ ${t(`pass_${ps.id}` as MsgKey)}` : t(`pass_${ps.id}` as MsgKey)], ...(multi ? [[t("f_spots"), group.map((l) => l.name[lang]).join(", ")] as [string, string]] : [])],
                      price, currency: "pearls", onOk: () => run(() => api.buyPass(first.id, ps.id))
                    })}>
                      <b>{until ? `+ ${t(`pass_${ps.id}` as MsgKey)}` : t(`pass_${ps.id}` as MsgKey)}</b><small>{price} {t("pearlUnit")}</small>
                    </button>
                  );
                })}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

/** Живой таймер: больше суток «2 д 5 ч 12 мин», меньше суток «05:12:09» с секундами */
function Countdown({ until, t }: { until: string; t: ScreenProps["t"] }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const s = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  if (s >= 86400) return <>{leftText(until, t)}</>;
  const p = (n: number) => String(n).padStart(2, "0");
  return <>{p(Math.floor(s / 3600))}:{p(Math.floor((s % 3600) / 60))}:{p(s % 60)}</>;
}

/** Рюкзак: действующие пропуски с таймером. Пропуск региона показывается одной карточкой со всеми местами. */
export function BagPasses({ state, t }: Pick<ScreenProps, "state" | "t">) {
  const { lang } = state.player;
  const active = passGroups()
    .map((group) => ({ group, until: group.map((l) => state.passes?.[l.id]).filter((x): x is string => !!x && Date.parse(x) > Date.now()).sort().pop() }))
    .filter((x) => x.until)
    .sort((a, b) => Date.parse(a.until!) - Date.parse(b.until!));
  if (!active.length) return <div className="row"><span className="lock">{t("passNone")}</span></div>;
  return (
    <div className="pass-list">
      {active.map(({ group, until }) => {
        const first = group[0]!;
        const region = REGIONS.find((r) => r.id === first.regionId);
        const end = new Date(until!);
        const soon = Date.parse(until!) - Date.now() < 3600_000;
        return (
          <article className="shop-hero pearl pass-card bag-pass" key={first.id}>
            <header>
              <Pic className="pass-art" src={`/gear/pass_${first.id}.png`} ph={{ w: 84, h: 84, shape: "ticket" }} />
              <span className="pass-kicker">{region?.name[lang]}</span>
              <h3>{group.length > 1 ? t("passRegion") : first.name[lang]}</h3>
            </header>
            {group.length > 1 && <ul className="pass-spots">
              {group.map((l) => <li key={l.id}><i className="pearl-dot" /><span>{l.name[lang]}</span></li>)}
            </ul>}
            <div className={`pass-timer ${soon ? "soon" : ""}`}>
              <small>{t("passLeft")}</small>
              <b><Countdown until={until!} t={t} /></b>
              <small>{t("passEndsAt")} {end.toLocaleString(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
            </div>
          </article>
        );
      })}
    </div>
  );
}
