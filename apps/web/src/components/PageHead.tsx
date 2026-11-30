import type { Lang } from "@bite/shared";
import type { ReactNode } from "react";

const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
/** Крупные суммы коротко: 50M, 240K */
export const short = (n: number, lang: Lang) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : money(n, lang);

/** Шапка раздела: крупный заголовок слева, кошельки справа (жемчуг ведёт в магазин) */
export function PageHead({ title, coins, pearls, lang, onPearls, children }: { title: string; coins: number; pearls: number; lang: Lang; onPearls?: () => void; children?: ReactNode }) {
  return (
    <div className="pg-head">
      <h2>{title}</h2>
      {children}
      <span className="pg-wallets">
        <span className="pg-wallet"><span className="cur coin" />{short(coins, lang)}</span>
        {onPearls
          ? <button className="pg-wallet" onClick={onPearls}><span className="cur pearl" />{money(pearls, lang)}</button>
          : <span className="pg-wallet"><span className="cur pearl" />{money(pearls, lang)}</span>}
      </span>
    </div>
  );
}
