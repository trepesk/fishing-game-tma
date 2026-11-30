import { useEffect, useRef, useState } from "react";
import { PEARL_PACKS, PEARL_SHOP, customOk, packPearls } from "@bite/shared";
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
  const [amount, setAmount] = useState("");
  const stars = /^\d+$/.test(amount) ? Number(amount) : NaN;
  const amountOk = customOk(stars);
  /** Подставляет границы суммы в строку */
  const lim = (k: "err_bad_amount" | "ppCustomHint") => t(k).replace("{min}", fmt(PEARL_SHOP.customMin)).replace("{max}", fmt(PEARL_SHOP.customMax));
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

  /** Покупка набора (id набора) или своей суммы ("custom") */
  async function buy(what: string) {
    if (busy) return;
    if (what === "custom" && !amountOk) { setNote(lim("err_bad_amount")); return; }
    setBusy(what);
    setNote(null);
    try {
      const { url } = await api.pearlInvoice(what === "custom" ? { stars } : { packId: what });
      const before = state.player.pearls;
      tg!.openInvoice!(url, (status) => {
        if (status !== "paid") { setBusy(null); return; }
        setNote(t("ppWait"));
        if (what === "custom") setAmount("");
        void waitCredit(before).finally(() => { if (alive.current) setBusy(null); });
      });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "network";
      setNote(code === "payments_off" ? t("err_payments_off") : code === "bad_amount" ? lim("err_bad_amount") : `${t("error")}: ${code}`);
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
      <form className="pp-custom" onSubmit={(e) => { e.preventDefault(); void buy("custom"); }}>
        <label className="grow" htmlFor="pp-amount">
          <b>{t("ppCustom")}</b>
          <small>{lim("ppCustomHint")}</small>
        </label>
        <input
          id="pp-amount" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={5} autoComplete="off"
          placeholder={t("ppCustomPh")} value={amount} disabled={!canPay || busy !== null}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").replace(/^0+/, ""))}
        />
        <button className="pp-price" type="submit" disabled={!canPay || busy !== null || !amountOk}>
          {busy === "custom" ? "…" : amountOk ? <>⭐ {fmt(stars)}</> : t("ppCustomBuy")}
        </button>
      </form>
      {note && <p className="pp-note" role="status">{note}</p>}
    </div>
  );
}
