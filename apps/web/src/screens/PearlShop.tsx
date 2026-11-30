import { useEffect, useRef, useState } from "react";
import { PEARL_PACKS, packPearls } from "@bite/shared";
import { api, ApiError } from "../api";
import type { ScreenProps } from "../App";
import { haptic, inTelegram, tg } from "../telegram";

/** Сколько раз и как часто спрашиваем сервер после оплаты: Telegram присылает подтверждение боту с задержкой */
const POLL_TRIES = 10;
const POLL_MS = 1500;

/** Покупка жемчуга за Telegram Stars */
export function PearlShop({ state, setState, t }: ScreenProps) {
  const lang = state.player.lang;
  const fmt = (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const canPay = inTelegram && !!tg?.openInvoice;

  /** Ждём, пока сервер начислит жемчуг, и обновляем баланс */
  async function waitCredit(before: number) {
    for (let i = 0; i < POLL_TRIES && alive.current; i++) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      const s = await api.me().catch(() => null);
      if (s && s.player.pearls > before) { if (alive.current) { setState(s); setNote(t("ppDone")); haptic.ok(); } return; }
    }
    if (alive.current) setNote(t("ppLate"));
  }

  async function buy(packId: string) {
    if (busy) return;
    setBusy(packId);
    setNote(null);
    try {
      const { url } = await api.pearlInvoice(packId);
      const before = state.player.pearls;
      tg!.openInvoice!(url, (status) => {
        if (status !== "paid") { setBusy(null); return; }
        setNote(t("ppWait"));
        void waitCredit(before).finally(() => { if (alive.current) setBusy(null); });
      });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "network";
      setNote(code === "payments_off" ? t("err_payments_off") : `${t("error")}: ${code}`);
      setBusy(null);
    }
  }

  return (
    <div className="pearlshop">
      <p className="tip">{t("ppTip")}</p>
      {!canPay && <div className="empty inlist">{t("ppOnlyTg")}</div>}
      <div className="pp-list">
        {PEARL_PACKS.map((p) => (
          <button className="pp-card" key={p.id} disabled={!canPay || busy !== null} onClick={() => buy(p.id)}>
            <span className={`pp-art n${Math.min(4, PEARL_PACKS.indexOf(p) + 1)}`} aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="grow">
              <b>{p.name[lang]}</b>
              <span className="pp-amount b-pearl">{fmt(packPearls(p))}</span>
              {p.bonus > 0 && <small className="pp-bonus">+{fmt(p.bonus)} {t("ppBonus")}</small>}
            </span>
            <span className="pp-price">{busy === p.id ? "…" : <>⭐ {fmt(p.stars)}</>}</span>
          </button>
        ))}
      </div>
      {note && <p className="pp-note" role="status">{note}</p>}
    </div>
  );
}
