import { PEARL_PASSES, REGIONS, groupPassPrice, passGroups, type Location, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";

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
  return (
    <div className="pass-list">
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
                    <button key={ps.id} className="mini pearl pass" disabled={pearls < price} onClick={() => run(() => api.buyPass(first.id, ps.id))}>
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
