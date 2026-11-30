import { FISH_BY_ID, MATERIAL_BY_ID, hotFishOfDay, hotFishUntil, sellPrice, type MsgKey } from "@bite/shared";
import { formatLeft } from "./TournamentsScreen";
import { api, type GameState } from "../api";
import type { ScreenProps } from "../App";
import { FishArt } from "../components/FishArt";
import { MatIcon } from "../components/MatIcon";

/** Садок и доска заказов: первая вкладка рюкзака */
export function KeepnetTab(props: ScreenProps) {
  return <>
    <Orders {...props} />
    <Keepnet {...props} />
  </>;
}

/** Какие рыбы из садка подойдут к заказу: самые лёгкие из подходящих, чтобы крупные остались */
export function fishForOrder(state: GameState, o: GameState["orders"][number]): number[] | null {
  const fit = state.keepnet.filter((c) => c.fishId === o.fishId && c.weightKg >= o.minKg).sort((a, b) => a.weightKg - b.weightKg);
  return fit.length >= o.qty ? fit.slice(0, o.qty).map((c) => c.id) : null;
}

/** Доска заказов: новые каждый день, рыба сдаётся из садка. Каждый заказ отдельной карточкой: рыба, клиент, награда и сколько подходящей рыбы уже в садке */
function Orders({ state, t, run }: ScreenProps) {
  const lang = state.player.lang;
  if (!state.orders?.length) return null;
  const kg = (x: number) => x.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", { maximumFractionDigits: 2 });
  const now = Date.now();
  const done = state.orders.filter((o) => o.done).length;
  return (
    <section className="orders2">
      <div className="ord-head">
        <h3>{t("orders")} <em>{done} / {state.orders.length}</em></h3>
        <small>{t("ordersLeft")} {formatLeft(hotFishUntil(now) - now, lang)}</small>
      </div>
      <p className="ord-tip">{t("ordersTip")}</p>
      {state.orders.map((o) => {
        const fish = FISH_BY_ID[o.fishId];
        const ids = o.done ? null : fishForOrder(state, o);
        const have = Math.min(o.qty, state.keepnet.filter((c) => c.fishId === o.fishId && c.weightKg >= o.minKg).length);
        const mat = MATERIAL_BY_ID[o.material];
        return (
          <div className={`ord ${o.done ? "done" : ids ? "ready" : ""}`} key={o.idx}>
            <div className="ord-main">
              <span className="ord-art"><FishArt id={o.fishId} width={60} /></span>
              <span className="grow">
                <span className="ord-name"><b>{fish?.name[lang]}</b>{o.qty > 1 && <i>×{o.qty}</i>}<em className={`ord-client c-${o.client}`}>{t(`client_${o.client}` as MsgKey)}</em></span>
                <small>{t("orderFrom")} {kg(o.minKg)} {t("kg")}{o.stretch && <span className="ord-stretch">{t("orderStretch")}</span>}</small>
                <span className="ord-rew">
                  <span className="ord-coin"><span className="cur coin" />+{o.coins.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>
                  {mat && <span className="ord-mat"><MatIcon id={mat.id} size={16} />{mat.name[lang]}</span>}
                </span>
              </span>
            </div>
            <div className="ord-foot">
              {o.done ? <span className="ord-ok">✓ {t("orderDone")}</span> : <>
                <span className="ord-have">
                  <small>{ids ? t("orderReady") : t("orderNoFish")}</small>
                  <i><b style={{ width: `${(have / o.qty) * 100}%` }} /></i>
                </span>
                <b className="ord-n">{have} / {o.qty}</b>
                <button className="ord-btn" disabled={!ids} onClick={() => ids && run(() => api.deliver(o.idx, ids))}>{t("orderDeliver")}</button>
              </>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Keepnet({ state, t, run }: ScreenProps) {
  const lang = state.player.lang;
  if (!state.keepnet.length) return <div className="empty inlist">{t("emptyKeepnet")}</div>;

  // Цена с учётом «насыщения» скупщика: считаем в том же порядке, что и сервер (от тяжёлых к лёгким)
  const sold = { ...state.soldToday };
  const priced = [...state.keepnet].sort((a, b) => b.weightKg - a.weightKg).map((c) => {
    const fish = FISH_BY_ID[c.fishId]!;
    const n = sold[c.fishId] ?? 0;
    sold[c.fishId] = n + 1;
    return { ...c, fish, price: sellPrice(fish, c.weightKg, c.locationId, n, Date.now()) };
  });
  const total = priced.reduce((s, c) => s + c.price, 0);
  // Рыбы дня продаются дороже: помечаем их в садке
  const hot = Object.fromEntries(hotFishOfDay().map((h) => [h.fishId, h.pct]));

  return <>
    <button className="big sell-all" onClick={() => run(() => api.sell("all"))}>{t("sellAll")}<span className="sell-amt"><span className="cur coin" />{total.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span></button>
    {priced.map((c) => (
      <div className="row catch" key={c.id}>
        <FishArt id={c.fishId} width={64} />
        <span className="grow"><b>{c.fish.name[lang]}{hot[c.fishId] && <em className="hot">+{hot[c.fishId]}%</em>}</b><small>{c.weightKg.toFixed(2)} {t("kg")}</small></span>
        <span className="acts">
          <button className="mini sell-one" onClick={() => run(() => api.sell([c.id]))}>{t("sell")}<span className="sell-amt"><span className="cur coin" />{c.price.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span></button>
          <button className="mini ghost" title={t("butcherQ")} onClick={() => run(() => api.butcher(c.id))}>{t("butcher")}</button>
        </span>
      </div>
    ))}
  </>;
}
