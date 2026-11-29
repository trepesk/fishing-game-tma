import { useEffect, useState, type ReactNode } from "react";
import { GEAR_BY_ID, MARKET, MATERIAL_BY_ID, VALUABLE_BY_ID, isTradeable, marketName, sellerGets } from "@bite/shared";
import { api, type Cur, type MarketItem, type MarketLot, type MarketRefs } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { MatIcon } from "../components/MatIcon";

type Mode = "buy" | "sell" | "mine";

/** Значок товара рынка: материал или находка, иначе снасть */
function ItemIcon({ id, size = 40 }: { id: string; size?: number }) {
  if (MATERIAL_BY_ID[id] || VALUABLE_BY_ID[id]) return <MatIcon id={id} size={size} />;
  const g = GEAR_BY_ID[id];
  return g ? <GearArt gear={g} size={size} /> : null;
}

/** Рынок между игроками во вкладке магазина: купить у других, выставить своё, свои лоты */
export function MarketShop(props: ScreenProps) {
  const { state, t } = props;
  const [mode, setMode] = useState<Mode>("buy");
  const [item, setItem] = useState<string | null>(null);
  const go = (m: Mode) => { setMode(m); setItem(null); };
  return (
    <div className="market">
      <div className="shop-tabs sub">
        {(["buy", "sell", "mine"] as const).map((m) => (
          <button key={m} className={mode === m ? "on" : ""} onClick={() => go(m)}>
            {t(m === "buy" ? "mkBuy" : m === "sell" ? "mkSell" : "mkMine")}{m === "mine" && state.lots.length > 0 && <i>{state.lots.length}</i>}
          </button>
        ))}
      </div>
      {mode === "buy" && (item ? <BuyItem {...props} itemId={item} onBack={() => setItem(null)} /> : <BuyList {...props} onPick={setItem} />)}
      {mode === "sell" && (item ? <SellItem {...props} itemId={item} onBack={() => setItem(null)} onDone={() => go("mine")} /> : <SellList {...props} onPick={setItem} />)}
      {mode === "mine" && <MyLots {...props} />}
    </div>
  );
}

function useFmt(lang: "ru" | "en") {
  return (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
}

/** Класс значка валюты рядом с ценой */
const curCls = (c: Cur) => (c === "pearls" ? "b-pearl" : "b-coin");

function BuyList({ state, t, onPick }: ScreenProps & { onPick: (id: string) => void }) {
  const lang = state.player.lang;
  const fmt = useFmt(lang);
  const [items, setItems] = useState<MarketItem[] | null>(null);
  useEffect(() => { api.market().then(setItems).catch(() => setItems([])); }, [state.player.coins]);
  return (
    <>
      <p className="tip">{t("mkTip")}</p>
      {items && !items.length && <div className="empty inlist">{t("mkEmpty")}</div>}
      <div className="mk-list">
        {items?.map((x) => (
          <button className="mk-row" key={`${x.itemId}:${x.currency}`} onClick={() => onPick(x.itemId)}>
            <ItemIcon id={x.itemId} />
            <span className="grow"><b>{marketName(x.itemId)?.[lang] ?? x.itemId}</b><small>{t("mkOnSale")}: {fmt(x.qty)} {t("mkPcs")}{x.ref !== null ? ` · ${t("mkAvg").toLowerCase()} ${fmt(x.ref)}` : ""}</small></span>
            <span className="mk-price"><small>{t("mkFrom")}</small><b className={curCls(x.currency)}>{fmt(x.minPrice)}</b></span>
          </button>
        ))}
      </div>
    </>
  );
}

function BuyItem({ state, t, run, itemId, onBack }: ScreenProps & { itemId: string; onBack: () => void }) {
  const lang = state.player.lang;
  const fmt = useFmt(lang);
  const [data, setData] = useState<{ lots: MarketLot[]; ref: MarketRefs } | null>(null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const load = () => api.marketLots(itemId).then(setData).catch(() => setData({ lots: [], ref: { coins: null, pearls: null } }));
  useEffect(() => { load(); }, [itemId]);
  return (
    <>
      <ItemHead itemId={itemId} lang={lang} t={t} onBack={onBack} refs={data?.ref ?? null} have={state.inventory[itemId] ?? 0} />
      {data && !data.lots.length && <div className="empty inlist">{t("mkEmpty")}</div>}
      <div className="mk-list">
        {data?.lots.map((l) => {
          const n = Math.min(qty[l.id] ?? 1, l.left);
          const total = l.price * n;
          const wallet = l.currency === "pearls" ? state.player.pearls : state.player.coins;
          return (
            <div className="mk-row lot" key={l.id}>
              <span className="grow">
                <b className={curCls(l.currency)}>{fmt(l.price)}</b>
                <small>{fmt(l.left)} {t("mkPcs")}{l.mine ? ` · ${t("mkYours")}` : ""}</small>
              </span>
              {!l.mine && (
                <>
                  <span className="mk-step">
                    <button onClick={() => setQty({ ...qty, [l.id]: Math.max(1, n - 1) })} disabled={n <= 1}>−</button>
                    <b>{n}</b>
                    <button onClick={() => setQty({ ...qty, [l.id]: Math.min(l.left, n + 1) })} disabled={n >= l.left}>+</button>
                  </span>
                  <button className="mini" disabled={wallet < total} onClick={async () => { await run(() => api.marketBuy(l.id, n)); load(); }}>
                    {t("mkBuy")} <span className={curCls(l.currency)}>{fmt(total)}</span>
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function ItemHead({ itemId, lang, t, onBack, refs, have }: { itemId: string; lang: "ru" | "en"; t: ScreenProps["t"]; onBack: () => void; refs: Partial<MarketRefs> | null; have: number }) {
  const fmt = useFmt(lang);
  const avg = (["coins", "pearls"] as const).filter((c) => refs?.[c] != null).map((c) => <span key={c} className={curCls(c)}>{fmt(refs![c]!)}</span>);
  return (
    <div className="mk-head">
      <button className="mini ghost" onClick={onBack}>‹ {t("mkBack")}</button>
      <ItemIcon id={itemId} size={44} />
      <span className="grow">
        <b>{marketName(itemId)?.[lang]}</b>
        <small>{avg.length ? <>{t("mkAvg")}: {avg.reduce<ReactNode[]>((a, x, i) => (i ? [...a, " / ", x] : [x]), [])} · </> : null}{t("mkHave")}: {have}</small>
      </span>
    </div>
  );
}

function SellList({ state, t, onPick }: ScreenProps & { onPick: (id: string) => void }) {
  const lang = state.player.lang;
  if (state.player.level < MARKET.minLevel) return <div className="empty inlist">{t("mkSellFrom")} {MARKET.minLevel}</div>;
  const mine = Object.entries(state.inventory).filter(([id, n]) => n > 0 && isTradeable(id));
  if (!mine.length) return <div className="empty inlist">{t("mkNothing")}</div>;
  return (
    <div className="mk-list">
      {mine.map(([id, n]) => (
        <button className="mk-row" key={id} onClick={() => onPick(id)}>
          <ItemIcon id={id} />
          <span className="grow"><b>{marketName(id)?.[lang]}</b><small>{n} {t("mkPcs")}</small></span>
          <span className="chev">›</span>
        </button>
      ))}
    </div>
  );
}

function SellItem({ state, t, run, itemId, onBack, onDone }: ScreenProps & { itemId: string; onBack: () => void; onDone: () => void }) {
  const lang = state.player.lang;
  const fmt = useFmt(lang);
  const have = state.inventory[itemId] ?? 0;
  const [data, setData] = useState<{ lots: MarketLot[]; ref: MarketRefs } | null>(null);
  const [cur, setCur] = useState<Cur>("coins");
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState("");
  const ref = data?.ref[cur] ?? null;
  const cheapest = data?.lots.find((l) => !l.mine && l.currency === cur)?.price ?? null;
  useEffect(() => { api.marketLots(itemId).then(setData).catch(() => {}); }, [itemId]);
  // Подсказка цены: средняя или самый дешёвый лот в выбранной валюте
  useEffect(() => { const hint = ref ?? cheapest; setPrice(hint ? String(hint) : ""); }, [data, cur]);
  const p = Math.floor(Number(price));
  const valid = p >= 1 && qty >= 1 && qty <= have;
  const low = ref !== null ? Math.floor(ref * MARKET.corridorLow) : null;
  const high = ref !== null ? Math.ceil(ref * MARKET.corridorHigh) : null;
  return (
    <>
      <ItemHead itemId={itemId} lang={lang} t={t} onBack={onBack} refs={data?.ref ?? null} have={have} />
      <section className="mk-form">
        <label>
          <span>{t("mkCurrency")}</span>
          <span className="mk-cur">
            {(["coins", "pearls"] as const).map((c) => (
              <button key={c} className={cur === c ? "on" : ""} onClick={() => setCur(c)}><span className={curCls(c)}>{t(c === "coins" ? "mkCoins" : "mkPearls")}</span></button>
            ))}
          </span>
        </label>
        <label>
          <span>{t("mkQty")}</span>
          <span className="mk-step">
            <button onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1}>−</button>
            <b>{qty}</b>
            <button onClick={() => setQty(Math.min(have, qty + 1))} disabled={qty >= have}>+</button>
            <button className="mk-all" onClick={() => setQty(have)}>{have}</button>
          </span>
        </label>
        <label>
          <span>{t("mkPrice")}</span>
          <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="0" />
        </label>
        {(cheapest !== null || low !== null) && (
          <small className="mk-hint">
            {cheapest !== null && <>{t("mkCheapest")}: <span className={curCls(cur)}>{fmt(cheapest)}</span></>}
            {low !== null && high !== null && <>{cheapest !== null ? " · " : ""}{t("mkRange")} {fmt(low)}–{fmt(high)}</>}
          </small>
        )}
        <div className="mk-get">
          <span>{t("mkYouGet")}</span>
          <b className={curCls(cur)}>{valid ? fmt(sellerGets(p, qty, cur)) : "—"}</b>
        </div>
        <button className="mini wide" disabled={!valid} onClick={async () => { const r = await run(() => api.marketList(itemId, qty, p, cur)); if (r) onDone(); }}>{t("mkPut")}</button>
      </section>
    </>
  );
}

function MyLots({ state, t, run }: ScreenProps) {
  const lang = state.player.lang;
  const fmt = useFmt(lang);
  if (!state.lots.length) return <div className="empty inlist">{t("mkMineEmpty")}</div>;
  const until = (iso: string) => new Date(iso).toLocaleString(lang === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="mk-list">
      {state.lots.map((l) => (
        <div className="mk-row lot" key={l.id}>
          <ItemIcon id={l.itemId} />
          <span className="grow">
            <b>{marketName(l.itemId)?.[lang]}</b>
            <small><span className={curCls(l.currency)}>{fmt(l.price)}</span> · {t("mkLeft")} {l.left}/{l.qty} · {t("mkUntil")} {until(l.expiresAt)}</small>
          </span>
          <button className="mini ghost" onClick={() => run(() => api.marketCancel(l.id))}>{t("mkCancel")}</button>
        </div>
      ))}
    </div>
  );
}
