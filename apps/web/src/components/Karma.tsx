import { useEffect, useState } from "react";
import { KARMA, karmaNow, karmaWeightMul, type MsgKey } from "@bite/shared";
import type { GameState } from "../api";

type T = (k: MsgKey) => string;

/** Карма прямо сейчас: значение с сервера минус таяние с момента ответа */
export function useKarma(state: GameState): { karma: number; max: number } {
  const [at, setAt] = useState(() => Date.now());
  const [now, setNow] = useState(at);
  useEffect(() => { const n = Date.now(); setAt(n); setNow(n); }, [state.player.karma]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);
  return { karma: karmaNow(state.player.karma ?? 0, now - at), max: state.player.karmaMax ?? KARMA.max };
}

/** Значок кармы: четырёхлистный клевер */
export function Clover({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <g fill="currentColor">
        {[0, 90, 180, 270].map((a) => (
          <path key={a} transform={`rotate(${a} 8 7.5)`} d="M8 7.2 C6.6 6.2 4.2 5.2 4.2 3.4 C4.2 2.2 5.2 1.4 6.2 1.6 C7.1 1.8 7.7 2.5 8 3.3 C8.3 2.5 8.9 1.8 9.8 1.6 C10.8 1.4 11.8 2.2 11.8 3.4 C11.8 5.2 9.4 6.2 8 7.2 Z" />
        ))}
      </g>
      <path d="M8.4 8.2 Q10.2 11.5 12.6 14.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

const pctOf = (v: number, max: number) => `${Math.max(v > 0 ? 3 : 0, (v / max) * 100)}%`;

/** Шкала кармы на экране рыбалки, под тонусом. Нажатие объясняет, что она даёт. */
export function KarmaChip({ value, max, t, onClick }: { value: number; max: number; t: T; onClick?: () => void }) {
  const body = (
    <>
      <span className="km-ico"><Clover /></span>
      <span className="tn-track"><i style={{ width: pctOf(value, max) }} /></span>
      <b>{Math.floor(value)}</b>
    </>
  );
  const label = `${t("karma")} ${Math.floor(value)} / ${max}`;
  const cls = `tonus karma ${value <= 0 ? "empty" : ""}`;
  return onClick
    ? <button className={cls} onClick={onClick} aria-label={label}>{body}</button>
    : <div className={cls} aria-label={label}>{body}</div>;
}

/** Карма для подписи: до 10 с десятыми, дальше целым */
export function fmtKarma(n: number): string {
  return n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n));
}

/** На сколько процентов чаще клюёт рыба каждой редкости при этой карме (необычная и выше) */
export function karmaBoosts(karma: number, max: number): { rarity: number; pct: number }[] {
  const luck = karma / max;
  return [2, 3, 4, 5].map((r) => ({ rarity: r, pct: Math.round((karmaWeightMul(r, luck) - 1) * 100) }));
}

/** Карма крупно: шкала, что даёт сейчас и как её поднять */
export function KarmaSheet({ state, t, onClose }: { state: GameState; t: T; onClose: () => void }) {
  const { karma, max } = useKarma(state);
  return (
    <div className="shop-dim" onClick={onClose}>
      <div className="shop-confirm modal snack-sheet karma-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t("karma")}</h3>
        <div className="tn-big km-big">
          <div className="tn-big-head"><span><Clover size={16} /> {t("karmaLuck")}</span><b>{Math.floor(karma)} / {max}</b></div>
          <span className="tn-track"><i style={{ width: pctOf(karma, max) }} /></span>
          <small>{t("karmaHow")}</small>
        </div>
        <div className="km-boosts">
          {karmaBoosts(karma, max).map((b) => (
            <div key={b.rarity} className={`km-boost r${b.rarity}`}>
              <span>{t(`rarity${b.rarity}` as MsgKey)}</span>
              <b>{b.pct > 0 ? `+${b.pct}%` : "0%"}</b>
            </div>
          ))}
        </div>
        <p className="km-note">{t("karmaSpend")}</p>
        <div className="shop-confirm-btns one">
          <button className="mini" onClick={onClose}>{t("catchOk")}</button>
        </div>
      </div>
    </div>
  );
}
