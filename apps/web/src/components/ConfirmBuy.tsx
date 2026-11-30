import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Lang, MsgKey } from "@bite/shared";

export interface BuyAsk {
  /** Заголовок: «Купить?», «Купить пропуск?», «Починить?» */
  title: MsgKey;
  name: string;
  art?: ReactNode;
  /** Дополнительные строки над ценой: срок, места и т. п. */
  lines?: [string, string][];
  price: number;
  currency: "coins" | "pearls";
  /** Подпись на кнопке подтверждения */
  ok?: MsgKey;
  onOk: () => void | Promise<unknown>;
}

const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

/**
 * Подтверждение любой траты монет или жемчуга: что покупаем, цена, сколько останется, «Отмена» и «Купить».
 * Тот же вид, что у подтверждения покупки снастей и лодок.
 * Рисуется прямо в body: карта мира лежит ниже меню, и лист внутри неё уходил бы под меню.
 */
export function ConfirmBuy({ ask, wallet, lang, t, onClose }: { ask: BuyAsk; wallet: number; lang: Lang; t: (k: MsgKey) => string; onClose: () => void }) {
  const pearl = ask.currency === "pearls";
  return createPortal(
    <div className="shop-dim" onClick={onClose}>
      <div className="shop-confirm modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{t(ask.title)}</h3>
        {ask.art}
        <b>{ask.name}</b>
        <dl>
          {ask.lines?.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          <div><dt>{t("price")}</dt><dd className={`shop-price ${pearl ? "pearl" : ""}`}>{money(ask.price, lang)} {pearl ? t("pearlUnit") : ""}</dd></div>
          <div><dt>{t(pearl ? "pearlsLeft" : "coinsLeft")}</dt><dd>{money(wallet - ask.price, lang)}</dd></div>
        </dl>
        <div className="shop-confirm-btns">
          <button className="mini ghost" onClick={onClose}>{t("cancel")}</button>
          <button className={`mini ${pearl ? "pearl" : ""}`} onClick={async () => { onClose(); await ask.onOk(); }}>{t(ask.ok ?? "buy")}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
