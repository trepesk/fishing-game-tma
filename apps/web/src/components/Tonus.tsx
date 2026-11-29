import { useEffect, useState } from "react";
import { SNACKS, TONUS, snackPrice, tonusNow, type Lang, type MsgKey, type Snack } from "@bite/shared";
import { api, type GameState } from "../api";
import type { ScreenProps } from "../App";

type T = (k: MsgKey) => string;

/** Рисунки еды кодом: бутерброд, кружка-крышка термоса с кофе, банка энергетика */
export function SnackArt({ snack, size = 52 }: { snack: Snack | string; size?: number }) {
  const id = typeof snack === "string" ? snack : snack.id;
  return (
    <span className="gearart snackart" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        {id === "snack_sandwich" ? (
          <g>
            <path d="M7 27 Q6 19 14 17 L34 14 Q42 13 42 21 L41 26 Z" fill="#e7b46a" />
            <path d="M9 25 Q9 20 15 19 L33 16.5 Q39 16 39.5 21 L39 24 Z" fill="#f6dca8" />
            <path d="M6 27 Q14 24 22 27 T42 26 L41 29 Q33 27 24 30 T7 30 Z" fill="#7bc45a" />
            <path d="M7 29 H41 L40 32 H8 Z" fill="#e2574c" />
            <path d="M8 31 Q8 37 15 37 H34 Q41 37 40 31 Z" fill="#d99a4e" />
            <circle cx="18" cy="22" r="1.6" fill="#f0c15a" /><circle cx="27" cy="20.5" r="1.4" fill="#f0c15a" />
          </g>
        ) : id === "snack_coffee" ? (
          <g>
            <path d="M18 9 Q16 6 18 4 M24 9 Q22 6 24 4 M30 9 Q28 6 30 4" stroke="#cfd6de" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".85" />
            <path d="M33 18 H36 Q41 18 41 24 Q41 30 35 30 H33" stroke="#7f8b97" strokeWidth="3" fill="none" />
            <path d="M12 12 H36 L33 40 Q32 43 29 43 H19 Q16 43 15 40 Z" fill="#5b6773" />
            <path d="M12 12 H36 L35.5 17 H12.5 Z" fill="#8a96a2" />
            <ellipse cx="24" cy="13" rx="11.5" ry="2.6" fill="#5a3522" />
            <ellipse cx="22" cy="12.6" rx="4" ry="1" fill="#8b5a3c" opacity=".7" />
            <rect x="15" y="24" width="18" height="5" rx="1" fill="#e46a3c" />
          </g>
        ) : (
          <g>
            <rect x="15" y="6" width="18" height="37" rx="4" fill="#20242b" />
            <rect x="15" y="6" width="18" height="4" rx="2" fill="#c7ced6" />
            <rect x="15" y="39" width="18" height="4" rx="2" fill="#aab3bc" />
            <path d="M26 13 L19 26 H24 L21 36 L30 21 H25 L28 13 Z" fill="#b6f23a" />
            <path d="M17 12 V38" stroke="#fff" strokeOpacity=".18" strokeWidth="2" />
          </g>
        )}
      </svg>
    </span>
  );
}

/** Ступень тонуса для цвета и подписи */
export function tonusLevel(v: number): "full" | "ok" | "low" | "tired" {
  return v >= 75 ? "full" : v >= TONUS.low ? "ok" : v >= TONUS.tired ? "low" : "tired";
}
const LABEL: Record<ReturnType<typeof tonusLevel>, MsgKey> = { full: "tonusFull", ok: "tonusOk", low: "tonusLow", tired: "tonusTired" };
export const tonusLabel = (v: number, t: T) => t(LABEL[tonusLevel(v)]);

/** Тонус «сейчас»: сервер прислал значение, а пока экран открыт, он понемногу растёт сам */
export function useTonus(state: GameState): number {
  const [at, setAt] = useState(() => Date.now());
  const [now, setNow] = useState(at);
  useEffect(() => { const n = Date.now(); setAt(n); setNow(n); }, [state.player.tonus]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);
  return tonusNow(state.player.tonus, now - at);
}

/** Значок-молния */
export function Bolt() {
  return <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M9.5 1 3 9h4l-1 6 6.5-8h-4z" fill="currentColor" /></svg>;
}

/**
 * Шкала тонуса на экране рыбалки. Нажатие открывает «перекус». В бою шкала не нажимается и тает вживую.
 */
export function TonusChip({ value, t, onClick, live }: { value: number; t: T; onClick?: () => void; live?: boolean }) {
  const lv = tonusLevel(value);
  const body = (
    <>
      <span className="tn-ico"><Bolt /></span>
      <span className="tn-track"><i style={{ width: `${Math.max(2, value)}%` }} /></span>
      <b>{Math.floor(value)}</b>
      {onClick && <span className="tn-plus" aria-hidden="true">+</span>}
    </>
  );
  return onClick
    ? <button className={`tonus ${lv}`} onClick={onClick} aria-label={`${t("tonus")} ${Math.floor(value)}`}>{body}</button>
    : <div className={`tonus ${lv} ${live ? "live" : ""}`} aria-label={`${t("tonus")} ${Math.floor(value)}`}>{body}</div>;
}

const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

/**
 * «Перекус» прямо на берегу: тонус крупно, что есть в рюкзаке (съесть одним нажатием) и что докупить.
 * Покупка отсюда идёт через тот же диалог подтверждения, что и в магазине.
 */
export function SnackSheet({ state, t, run, onClose, onShop }: Pick<ScreenProps, "state" | "t" | "run"> & { onClose: () => void; onShop: () => void }) {
  const { lang } = state.player;
  const tonus = useTonus(state);
  const owned = SNACKS.filter((s) => (state.inventory[s.id] ?? 0) > 0);
  const full = tonus >= TONUS.max - 0.5;
  return (
    <div className="shop-dim" onClick={onClose}>
      <div className="shop-confirm modal snack-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t("tonus")}</h3>
        <div className={`tn-big ${tonusLevel(tonus)}`}>
          <div className="tn-big-head"><span><Bolt /> {tonusLabel(tonus, t)}</span><b>{Math.floor(tonus)} / {TONUS.max}</b></div>
          <span className="tn-track"><i style={{ width: `${Math.max(2, tonus)}%` }} /></span>
          <small>{t("tonusExplain")}</small>
        </div>
        {owned.length === 0 ? <p className="snack-empty">{t("snacksNone")}</p> : (
          <div className="snack-list">
            {owned.map((s) => (
              <div className="snack-row" key={s.id}>
                <SnackArt snack={s} size={44} />
                <span className="grow"><b>{s.name[lang]}</b><small>+{s.restore} · {state.inventory[s.id]} {t("pcs")}</small></span>
                <button className="mini" disabled={full} onClick={() => run(() => api.eat(s.id))}>{t(s.drink ? "drink" : "eat")}</button>
              </div>
            ))}
          </div>
        )}
        <div className="shop-confirm-btns">
          <button className="mini ghost" onClick={onClose}>{t("close")}</button>
          <button className="mini" onClick={onShop}>{t("toShopFood")}</button>
        </div>
      </div>
    </div>
  );
}

/** Раздел магазина «Еда»: три позиции, цена от уровня игрока, покупка с подтверждением */
export function FoodShop({ state, t, run, onAsk }: Pick<ScreenProps, "state" | "t" | "run"> & { onAsk: (a: import("./ConfirmBuy").BuyAsk) => void }) {
  const { lang, level, coins } = state.player;
  const tonus = useTonus(state);
  const [selId, setSelId] = useState(SNACKS[1]!.id);
  const sel = SNACKS.find((s) => s.id === selId)!;
  const price = (s: Snack) => snackPrice(s, level);
  const have = (s: Snack) => state.inventory[s.id] ?? 0;
  const after = Math.min(TONUS.max, tonus + sel.restore);
  return (
    <>
      <article className="shop-hero" key={sel.id}>
        <div className="shop-art square"><SnackArt snack={sel} size={92} /></div>
        <h3>{sel.name[lang]}</h3>
        <dl>
          <div><dt>{t("f_restore")}</dt><dd className="tn-plus-val">+{sel.restore}</dd></div>
          <div className="tn-now"><dt>{t("f_tonusNow")}</dt><dd>
            <span className={`tn-mini ${tonusLevel(tonus)}`}><i style={{ width: `${tonus}%` }} /><em style={{ left: `${tonus}%`, width: `${after - tonus}%` }} /></span>
            {Math.floor(tonus)} → {Math.floor(after)}
          </dd></div>
          {have(sel) > 0 && <div><dt>{t("f_haveSnack")}</dt><dd>{have(sel)} {t("pcs")}</dd></div>}
          <div><dt>{t("price")}</dt><dd className="shop-price">{money(price(sel), lang)}</dd></div>
        </dl>
        {coins < price(sel)
          ? <span className="shop-cta locked">{t("notEnough")} {money(price(sel) - coins, lang)}</span>
          : <button className="shop-cta" onClick={() => onAsk({ title: "buyQ", name: sel.name[lang], art: <div className="shop-art square"><SnackArt snack={sel} size={72} /></div>,
              lines: [[t("f_restore"), `+${sel.restore}`]], price: price(sel), currency: "coins", onOk: () => run(() => api.buy(sel.id)) })}>{t("buyFor")} {money(price(sel), lang)}</button>}
        {have(sel) > 0 && tonus < TONUS.max - 0.5 && <button className="shop-cta ghost" onClick={() => run(() => api.eat(sel.id))}>{t(sel.drink ? "drink" : "eat")}</button>}
      </article>
      <div className="shop-ladder three">
        {SNACKS.map((s) => (
          <button key={s.id} className={`shop-step ${sel.id === s.id ? "sel" : ""}`} onClick={() => setSelId(s.id)}>
            <SnackArt snack={s} size={40} />
            <span>{s.name[lang]}</span>
            <small>+{s.restore} · {have(s) > 0 ? `${t("owned").toLowerCase()} ${have(s)}` : money(price(s), lang)}</small>
          </button>
        ))}
      </div>
      <p className="tip">{t("tonusExplain")}</p>
    </>
  );
}
