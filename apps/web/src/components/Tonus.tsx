import { useEffect, useState } from "react";
import { SNACKS, TONUS, snackPrice, snackRestore, tonusNow, type Lang, type MsgKey, type Snack } from "@bite/shared";
import { api, type GameState } from "../api";
import type { ScreenProps } from "../App";

type T = (k: MsgKey) => string;

/** Рисунки еды и напитков кодом, по одному на позицию */
const ART: Record<string, JSX.Element> = {
  snack_sandwich: (<g>
    <path d="M7 27 Q6 19 14 17 L34 14 Q42 13 42 21 L41 26 Z" fill="#e7b46a" />
    <path d="M9 25 Q9 20 15 19 L33 16.5 Q39 16 39.5 21 L39 24 Z" fill="#f6dca8" />
    <path d="M6 27 Q14 24 22 27 T42 26 L41 29 Q33 27 24 30 T7 30 Z" fill="#7bc45a" />
    <path d="M7 29 H41 L40 32 H8 Z" fill="#e2574c" />
    <path d="M8 31 Q8 37 15 37 H34 Q41 37 40 31 Z" fill="#d99a4e" />
    <circle cx="18" cy="22" r="1.6" fill="#f0c15a" /><circle cx="27" cy="20.5" r="1.4" fill="#f0c15a" />
  </g>),
  snack_pie: (<g>
    <path d="M6 32 Q6 18 24 16 Q42 18 42 32 Q42 36 36 36 H12 Q6 36 6 32Z" fill="#d9913f" />
    <path d="M10 30 Q11 21 24 19.5 Q37 21 38 30" fill="none" stroke="#f2c07a" strokeWidth="2" strokeLinecap="round" />
    <path d="M14 33 L17 31 L20 33 L23 31 L26 33 L29 31 L32 33 L35 31" fill="none" stroke="#a8652a" strokeWidth="1.4" strokeLinejoin="round" />
    <ellipse cx="20" cy="23" rx="4" ry="1.4" fill="#fbe0ae" opacity=".7" />
  </g>),
  snack_eggs: (<g>
    <ellipse cx="17" cy="27" rx="9" ry="11.5" fill="#f4efe6" />
    <path d="M28 30 Q28 21 34 21 Q40 21 40 30 Q40 37 34 37 Q28 37 28 30Z" fill="#f4efe6" />
    <ellipse cx="34" cy="30.5" rx="4" ry="4" fill="#f4b223" />
    <ellipse cx="14" cy="22" rx="2.5" ry="4" fill="#fff" opacity=".8" />
    <circle cx="31" cy="27" r=".7" fill="#555" /><circle cx="36" cy="33" r=".7" fill="#555" />
    <path d="M6 40 H42" stroke="#8d6e4a" strokeWidth="2" strokeLinecap="round" />
  </g>),
  snack_sausages: (<g>
    <path d="M6 40 L42 10" stroke="#9b6b3d" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="11" y="27" width="20" height="7" rx="3.5" fill="#c4523c" transform="rotate(-40 21 30.5)" />
    <rect x="20" y="17" width="18" height="7" rx="3.5" fill="#b8472f" transform="rotate(-40 29 20.5)" />
    <path d="M15 33 l3 -2.5 M19 29.7 l3 -2.5 M24 22.5 l3 -2.5 M28 19 l3 -2.5" stroke="#7a2a1c" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M10 44 Q14 36 18 44 Q22 38 26 44" fill="#ff9a2e" opacity=".9" />
  </g>),
  snack_kebab: (<g>
    <path d="M4 38 L44 12" stroke="#c9ccd1" strokeWidth="2" strokeLinecap="round" />
    <rect x="9" y="29" width="8" height="8" rx="2.5" fill="#8c3f24" transform="rotate(-33 13 33)" />
    <rect x="16" y="25.5" width="6" height="6" rx="2" fill="#e8d8a8" transform="rotate(-33 19 28.5)" />
    <rect x="21" y="20" width="8" height="8" rx="2.5" fill="#9c4a2a" transform="rotate(-33 25 24)" />
    <rect x="28" y="17" width="6" height="6" rx="2" fill="#d6453a" transform="rotate(-33 31 20)" />
    <rect x="33" y="11" width="8" height="8" rx="2.5" fill="#8c3f24" transform="rotate(-33 37 15)" />
    <path d="M10 26 l2 -2 M25 17 l2 -2" stroke="#6fbf4a" strokeWidth="2" strokeLinecap="round" />
  </g>),
  snack_soup: (<g>
    <path d="M16 10 Q14 7 16 5 M24 10 Q22 7 24 5 M32 10 Q30 7 32 5" stroke="#cfd6de" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".85" />
    <path d="M6 20 H42 Q41 34 32 38 H16 Q7 34 6 20Z" fill="#c9cfd6" />
    <ellipse cx="24" cy="20" rx="18" ry="4" fill="#e8b04a" />
    <circle cx="17" cy="20" r="2" fill="#f28a3a" /><circle cx="29" cy="19.5" r="1.6" fill="#f28a3a" />
    <path d="M21 19 l4 1.5" stroke="#f5f1e6" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M33 21 l2 -1" stroke="#5fae45" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M16 38 H32 V41 H16Z" fill="#9aa3ad" />
  </g>),
  snack_fried_fish: (<g>
    <ellipse cx="24" cy="30" rx="20" ry="9" fill="#e9edf1" />
    <path d="M9 28 Q16 19 28 22 L34 18 L33 26 L35 33 L28 29 Q16 34 9 28Z" fill="#d98a33" />
    <path d="M14 26 Q20 24 25 26" stroke="#b8681f" strokeWidth="1.2" fill="none" />
    <circle cx="12.5" cy="26.5" r="1" fill="#3a2a1a" />
    <rect x="30" y="30" width="3" height="9" rx="1" fill="#f2cf5c" transform="rotate(20 31 34)" />
    <rect x="34" y="29" width="3" height="9" rx="1" fill="#f2d66d" transform="rotate(-10 35 33)" />
    <rect x="37" y="30" width="3" height="8" rx="1" fill="#efc84e" transform="rotate(25 38 34)" />
    <path d="M18 34 Q19 37 21 35" stroke="#5fae45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </g>),
  snack_water: (<g>
    <rect x="19" y="5" width="10" height="5" rx="1.5" fill="#2f80ff" />
    <path d="M20 10 H28 V13 Q34 16 34 22 V40 Q34 43 31 43 H17 Q14 43 14 40 V22 Q14 16 20 13Z" fill="#bfe3ff" opacity=".9" />
    <path d="M14 26 H34 V40 Q34 43 31 43 H17 Q14 43 14 40Z" fill="#7cc3ff" />
    <rect x="14" y="27" width="20" height="6" fill="#2f80ff" opacity=".85" />
    <path d="M18 18 V38" stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
  </g>),
  snack_tea: (<g>
    <path d="M18 9 Q16 6 18 4 M24 9 Q22 6 24 4 M30 9 Q28 6 30 4" stroke="#cfd6de" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".85" />
    <path d="M12 12 H36 L33 40 Q32 43 29 43 H19 Q16 43 15 40 Z" fill="#3e7a5a" />
    <path d="M12 12 H36 L35.5 17 H12.5 Z" fill="#5fa07c" />
    <ellipse cx="24" cy="13" rx="11.5" ry="2.6" fill="#b5651d" />
    <path d="M30 13 V22" stroke="#f0f0f0" strokeWidth="1" />
    <rect x="27.5" y="22" width="5" height="5" rx="1" fill="#f2c94c" />
  </g>),
  snack_mors: (<g>
    <path d="M13 10 H35 L32 42 H16 Z" fill="#eaf2f8" opacity=".55" />
    <path d="M14.2 17 H33.8 L32 42 H16 Z" fill="#c0263d" />
    <path d="M28 4 L25 30" stroke="#f5f5f5" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="20" cy="17" r="2.6" fill="#7b1a3a" /><circle cx="24.5" cy="16" r="2.2" fill="#9b2248" /><circle cx="22" cy="13.5" r="2" fill="#5a1430" />
    <path d="M17 21 V38" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
  </g>),
  snack_cocoa: (<g>
    <path d="M33 20 H36 Q41 20 41 26 Q41 32 35 32 H33" stroke="#d8dde3" strokeWidth="3" fill="none" />
    <path d="M10 14 H36 L34 39 Q33 42 30 42 H18 Q15 42 14 39 Z" fill="#e8584a" />
    <ellipse cx="23" cy="14" rx="13" ry="3" fill="#7a4a2e" />
    <circle cx="18" cy="12" r="3" fill="#fff" /><circle cx="23" cy="11" r="3.2" fill="#fde8ef" /><circle cx="28" cy="12.5" r="2.8" fill="#fff" />
    <path d="M14 26 Q24 30 35 26" stroke="#fff" strokeOpacity=".6" strokeWidth="2" fill="none" />
  </g>),
  snack_coffee: (<g>
    <path d="M18 9 Q16 6 18 4 M24 9 Q22 6 24 4 M30 9 Q28 6 30 4" stroke="#cfd6de" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".85" />
    <path d="M33 18 H36 Q41 18 41 24 Q41 30 35 30 H33" stroke="#7f8b97" strokeWidth="3" fill="none" />
    <path d="M12 12 H36 L33 40 Q32 43 29 43 H19 Q16 43 15 40 Z" fill="#5b6773" />
    <path d="M12 12 H36 L35.5 17 H12.5 Z" fill="#8a96a2" />
    <ellipse cx="24" cy="13" rx="11.5" ry="2.6" fill="#5a3522" />
    <ellipse cx="22" cy="12.6" rx="4" ry="1" fill="#8b5a3c" opacity=".7" />
    <rect x="15" y="24" width="18" height="5" rx="1" fill="#e46a3c" />
  </g>),
  snack_energy: (<g>
    <rect x="15" y="6" width="18" height="37" rx="4" fill="#20242b" />
    <rect x="15" y="6" width="18" height="4" rx="2" fill="#c7ced6" />
    <rect x="15" y="39" width="18" height="4" rx="2" fill="#aab3bc" />
    <path d="M26 13 L19 26 H24 L21 36 L30 21 H25 L28 13 Z" fill="#b6f23a" />
    <path d="M17 12 V38" stroke="#fff" strokeOpacity=".18" strokeWidth="2" />
  </g>),
  snack_energy_xl: (<g>
    <rect x="13" y="3" width="22" height="42" rx="4.5" fill="#2a1240" />
    <rect x="13" y="3" width="22" height="4" rx="2" fill="#d9c7ef" />
    <rect x="13" y="41" width="22" height="4" rx="2" fill="#b9a6d2" />
    <path d="M27 10 L18 26 H24 L20 38 L31 20 H25 L29 10 Z" fill="#ff4fd8" />
    <rect x="16" y="30" width="16" height="6" rx="1.5" fill="#ffd23a" />
    <path d="M18.5 31.5 l2.5 3 M21 31.5 l-2.5 3 M23 31.5 V34.5 H25.5" stroke="#2a1240" strokeWidth="1.1" fill="none" strokeLinecap="round" />
  </g>)
};

export function SnackArt({ snack, size = 52 }: { snack: Snack | string; size?: number }) {
  const id = typeof snack === "string" ? snack : snack.id;
  return (
    <span className="gearart snackart" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" aria-hidden="true">{ART[id]}</svg>
    </span>
  );
}

/** Ступень тонуса по доле шкалы: для цвета и подписи */
export function tonusLevel(v: number, max: number): "full" | "ok" | "low" | "tired" {
  const f = v / max;
  return f >= 0.75 ? "full" : f >= 0.4 ? "ok" : f >= TONUS.lowHint ? "low" : "tired";
}
const LABEL: Record<ReturnType<typeof tonusLevel>, MsgKey> = { full: "tonusFull", ok: "tonusOk", low: "tonusLow", tired: "tonusTired" };
export const tonusLabel = (v: number, max: number, t: T) => t(LABEL[tonusLevel(v, max)]);

/** Тонус «сейчас» и ёмкость шкалы: сервер прислал значение, а пока экран открыт, он понемногу растёт сам */
export function useTonus(state: GameState): { tonus: number; max: number } {
  const [at, setAt] = useState(() => Date.now());
  const [now, setNow] = useState(at);
  useEffect(() => { const n = Date.now(); setAt(n); setNow(n); }, [state.player.tonus]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);
  return { tonus: tonusNow(state.player.tonus, now - at, state.player.level), max: state.player.tonusMax };
}

/** Значок-молния */
export function Bolt() {
  return <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M9.5 1 3 9h4l-1 6 6.5-8h-4z" fill="currentColor" /></svg>;
}

const pctOf = (v: number, max: number) => `${Math.max(2, (v / max) * 100)}%`;

/** Шкала тонуса на экране рыбалки: видна, пока удочка на берегу, нажатие открывает «перекус» */
export function TonusChip({ value, max, t, onClick }: { value: number; max: number; t: T; onClick?: () => void }) {
  const lv = tonusLevel(value, max);
  const body = (
    <>
      <span className="tn-ico"><Bolt /></span>
      <span className="tn-track"><i style={{ width: pctOf(value, max) }} /></span>
      <b>{Math.floor(value)}</b>
      {onClick && <span className="tn-plus" aria-hidden="true">+</span>}
    </>
  );
  const label = `${t("tonus")} ${Math.floor(value)} / ${max}`;
  return onClick
    ? <button className={`tonus ${lv}`} onClick={onClick} aria-label={label}>{body}</button>
    : <div className={`tonus ${lv}`} aria-label={label}>{body}</div>;
}

const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
const eatWord = (s: Snack): MsgKey => (s.kind === "drink" ? "drink" : "eat");

/**
 * «Перекус» прямо на берегу: тонус крупно, что есть в рюкзаке (съесть одним нажатием) и переход в магазин.
 */
export function SnackSheet({ state, t, run, onClose, onShop }: Pick<ScreenProps, "state" | "t" | "run"> & { onClose: () => void; onShop: () => void }) {
  const { lang, level } = state.player;
  const { tonus, max } = useTonus(state);
  const owned = SNACKS.filter((s) => (state.inventory[s.id] ?? 0) > 0);
  const full = tonus >= max - 0.5;
  return (
    <div className="shop-dim" onClick={onClose}>
      <div className="shop-confirm modal snack-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t("tonus")}</h3>
        <div className={`tn-big ${tonusLevel(tonus, max)}`}>
          <div className="tn-big-head"><span><Bolt /> {tonusLabel(tonus, max, t)}</span><b>{Math.floor(tonus)} / {max}</b></div>
          <span className="tn-track"><i style={{ width: pctOf(tonus, max) }} /></span>
          <small>{t("tonusExplain")}</small>
        </div>
        {owned.length === 0 ? <p className="snack-empty">{t("snacksNone")}</p> : (
          <div className="snack-list">
            {owned.map((s) => (
              <div className="snack-row" key={s.id}>
                <SnackArt snack={s} size={44} />
                <span className="grow"><b>{s.name[lang]}</b><small>+{snackRestore(s, level)} · {state.inventory[s.id]} {t("pcs")}</small></span>
                <button className="mini" disabled={full} onClick={() => run(() => api.eat(s.id))}>{t(eatWord(s))}</button>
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

/** Раздел магазина «Еда»: блюда и напитки, цена и сила от уровня игрока, покупка с подтверждением */
export function FoodShop({ state, t, run, onAsk }: Pick<ScreenProps, "state" | "t" | "run"> & { onAsk: (a: import("./ConfirmBuy").BuyAsk) => void }) {
  const { lang, level, coins } = state.player;
  const { tonus, max } = useTonus(state);
  const [kind, setKind] = useState<Snack["kind"]>("dish");
  const [selId, setSelId] = useState<string | null>(null);
  const items = SNACKS.filter((s) => s.kind === kind);
  const sel = items.find((s) => s.id === selId) ?? items[2]!;
  const price = (s: Snack) => snackPrice(s, level);
  const have = (s: Snack) => state.inventory[s.id] ?? 0;
  const restore = snackRestore(sel, level);
  const after = Math.min(max, tonus + restore);
  return (
    <>
      <div className="shop-tabs sub">
        {(["dish", "drink"] as const).map((k) => <button key={k} className={kind === k ? "on" : ""} onClick={() => { setKind(k); setSelId(null); }}>{t(`kind_${k}` as MsgKey)}</button>)}
      </div>
      <article className="shop-hero" key={sel.id}>
        <div className="shop-art square"><SnackArt snack={sel} size={92} /></div>
        <h3>{sel.name[lang]}</h3>
        <dl>
          <div><dt>{t("f_restore")}</dt><dd className="tn-plus-val">+{restore}</dd></div>
          <div className="tn-now"><dt>{t("f_tonusNow")}</dt><dd>
            <span className={`tn-mini ${tonusLevel(tonus, max)}`}><i style={{ width: `${(tonus / max) * 100}%` }} /><em style={{ left: `${(tonus / max) * 100}%`, width: `${((after - tonus) / max) * 100}%` }} /></span>
            {Math.floor(tonus)} → {Math.floor(after)}
          </dd></div>
          {have(sel) > 0 && <div><dt>{t("f_haveSnack")}</dt><dd>{have(sel)} {t("pcs")}</dd></div>}
          <div><dt>{t("price")}</dt><dd className="shop-price">{money(price(sel), lang)}</dd></div>
        </dl>
        {coins < price(sel)
          ? <span className="shop-cta locked">{t("notEnough")} {money(price(sel) - coins, lang)}</span>
          : <button className="shop-cta" onClick={() => onAsk({ title: "buyQ", name: sel.name[lang], art: <div className="shop-art square"><SnackArt snack={sel} size={72} /></div>,
              lines: [[t("f_restore"), `+${restore}`]], price: price(sel), currency: "coins", onOk: () => run(() => api.buy(sel.id)) })}>{t("buyFor")} {money(price(sel), lang)}</button>}
        {have(sel) > 0 && tonus < max - 0.5 && <button className="shop-cta ghost" onClick={() => run(() => api.eat(sel.id))}>{t(eatWord(sel))}</button>}
      </article>
      <div className="shop-ladder three">
        {items.map((s) => (
          <button key={s.id} className={`shop-step ${sel.id === s.id ? "sel" : ""}`} onClick={() => setSelId(s.id)}>
            <SnackArt snack={s} size={40} />
            <span>{s.name[lang]}</span>
            <small>+{snackRestore(s, level)} · {have(s) > 0 ? `${t("owned").toLowerCase()} ${have(s)}` : money(price(s), lang)}</small>
          </button>
        ))}
      </div>
      <p className="tip">{t("tonusExplain")}</p>
    </>
  );
}
