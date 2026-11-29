import { useState } from "react";
import { BOATS, LOCATIONS, rentPrice, type Boat, type Lang } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";

const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

/** Рисунок лодки кодом: силуэт растёт с классом, цвета берутся из данных */
export function BoatArt({ boat, size = 52 }: { boat: Boat; size?: number }) {
  const [c, a] = boat.tint;
  const k = boat.cls;
  // Картинка из /gear/<id>.png, если она есть; иначе рисунок кодом
  const [noImg, setNoImg] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (!noImg) return (
    <span className={`gearart ${loaded ? "" : "loading sil"}`} style={{ width: size, height: size }}>
      <img src={`/gear/${boat.id}.png`} alt="" draggable={false} width={size} height={size} style={{ objectFit: "contain" }} onError={() => setNoImg(true)}
        onLoad={() => setLoaded(true)} ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true); }} />
    </span>
  );
  return (
    <span className="gearart" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <path d="M2 38 Q8 35 14 38 T26 38 T38 38 T46 38 V44 H2Z" fill="#3f86a8" opacity=".55" />
        {k === 1 ? (
          <g>
            <path d="M6 30 Q6 25 12 25 H36 Q42 25 42 30 Q42 36 36 36 H12 Q6 36 6 30Z" fill={c} stroke="#0006" strokeWidth=".6" />
            <path d="M12 28 H36" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M18 24 L10 14 M30 24 L38 14" stroke={a} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ) : k === 2 ? (
          <g>
            <path d="M4 27 H42 L38 36 H10Z" fill={c} stroke="#0006" strokeWidth=".6" />
            <path d="M6 30 H40" stroke={a} strokeWidth="1.4" />
            <rect x="38" y="20" width="4" height="9" rx="1" fill="#2a2f36" />
            <path d="M16 27 V22 H24 L26 27" fill={a} opacity=".9" />
          </g>
        ) : k <= 4 ? (
          <g>
            <path d="M3 28 H44 L39 37 H9Z" fill={c} stroke="#0006" strokeWidth=".6" />
            <path d="M5 31 H42" stroke={a} strokeWidth="1.6" />
            <path d="M14 28 V19 H30 L34 28Z" fill={k === 4 ? a : "#dfe6ec"} stroke="#0006" strokeWidth=".5" />
            <path d="M17 21 H28 L30 25 H17Z" fill="#8fd0ea" />
            {k === 4 && <path d="M22 19 V10 M22 11 H29" stroke={c} strokeWidth="1.3" strokeLinecap="round" />}
          </g>
        ) : (
          <g>
            <path d="M2 29 H46 L40 38 H8Z" fill={c} stroke="#0006" strokeWidth=".6" />
            <path d="M4 32 H44" stroke={a} strokeWidth="1.6" />
            <path d="M10 29 V23 H36 L40 29Z" fill="#eef2f5" stroke="#0006" strokeWidth=".5" />
            <path d="M15 23 V18 H31 L34 23Z" fill={k === 6 ? a : "#dfe6ec"} stroke="#0006" strokeWidth=".5" />
            <path d="M12 25 H36" stroke="#8fd0ea" strokeWidth="1.8" strokeDasharray="3 1.4" />
            <path d="M23 18 V8 M23 9 H30" stroke={a} strokeWidth="1.3" strokeLinecap="round" />
          </g>
        )}
      </svg>
    </span>
  );
}

/** Раздел магазина с лодками. Лодка нужна, чтобы попасть на часть локаций: её покупают или берут напрокат на день. */
export function BoatShop({ state, t, run }: ScreenProps) {
  const { lang, level, coins } = state.player;
  const owned = (b: Boat) => (state.inventory[b.id] ?? 0) > 0;
  const rented = (b: Boat) => state.rentedBoats.includes(b.id);
  const [selId, setSelId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ boat: Boat; rent: boolean } | null>(null);
  const sel = BOATS.find((b) => b.id === selId) ?? BOATS.find((b) => !owned(b)) ?? BOATS[BOATS.length - 1]!;
  // Локации, которым нужен именно этот класс лодки
  const opens = LOCATIONS.filter((l) => l.boat === sel.cls).map((l) => l.name[lang]);

  const note = (b: Boat) => (owned(b) ? t("bought") : rented(b) ? t("rented") : level < b.minLevel ? `${t("level")} ${b.minLevel}` : money(b.price, lang));

  return (
    <>
      <article className="shop-hero" key={sel.id}>
        <div className="shop-art square"><BoatArt boat={sel} size={92} /></div>
        <h3>{sel.name[lang]}</h3>
        <dl>
          <div><dt>{t("f_boatFor")}</dt><dd className="wrap">{sel.note[lang]}</dd></div>
          {opens.length > 0 && <div><dt>{t("f_boatOpens")}</dt><dd className="wrap">{opens.join(", ")}</dd></div>}
          <div><dt>{t("f_fromLevel")}</dt><dd>{sel.minLevel}</dd></div>
          <div><dt>{t("price")}</dt><dd className="shop-price">{money(sel.price, lang)}</dd></div>
        </dl>
        {owned(sel) ? <span className="shop-cta done">{t("bought")}</span>
          : level < sel.minLevel ? <span className="shop-cta locked">{t("needLevel")} {sel.minLevel}</span>
          : (
            <>
              {coins < sel.price
                ? <span className="shop-cta locked">{t("notEnough")} {money(sel.price - coins, lang)}</span>
                : <button className="shop-cta" onClick={() => setConfirm({ boat: sel, rent: false })}>{t("buyFor")} {money(sel.price, lang)}</button>}
              {rented(sel) ? <span className="shop-cta done">{t("rentedToday")}</span>
                : coins < rentPrice(sel) ? null
                : <button className="shop-cta ghost" onClick={() => setConfirm({ boat: sel, rent: true })}>{t("rentFor")} {money(rentPrice(sel), lang)}</button>}
            </>
          )}
      </article>

      <div className="shop-ladder">
        {BOATS.map((b) => (
          <button key={b.id} className={`shop-step side ${sel.id === b.id ? "sel" : ""} ${level < b.minLevel ? "locked" : ""}`} onClick={() => setSelId(b.id)}>
            <BoatArt boat={b} size={40} />
            <span>{b.name[lang]}</span>
            <small>{note(b)}</small>
          </button>
        ))}
      </div>
      <p className="tip">{t("boatTip")}</p>

      {confirm && (() => {
        const price = confirm.rent ? rentPrice(confirm.boat) : confirm.boat.price;
        return (
          <div className="shop-dim" onClick={() => setConfirm(null)}>
            <div className="shop-confirm modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <h3>{t(confirm.rent ? "rentQ" : "buyQ")}</h3>
              <div className="shop-art square"><BoatArt boat={confirm.boat} size={72} /></div>
              <b>{confirm.boat.name[lang]}</b>
              <dl>
                <div><dt>{t("price")}</dt><dd className="shop-price">{money(price, lang)}</dd></div>
                <div><dt>{t("coinsLeft")}</dt><dd>{money(coins - price, lang)}</dd></div>
              </dl>
              <div className="shop-confirm-btns">
                <button className="mini ghost" onClick={() => setConfirm(null)}>{t("cancel")}</button>
                <button className="mini" onClick={async () => { const c = confirm; setConfirm(null); await run(() => (c.rent ? api.rentBoat(c.boat.id) : api.buy(c.boat.id))); }}>{t(confirm.rent ? "rent" : "buy")}</button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
