import type { ReactNode } from "react";

/**
 * Карточка снасти за жемчуг: отдельный блок над обычным списком магазина.
 * Перламутровая рамка с переливом, значок жемчуга, роль (буст или топ) и пометка, что снасть не ломается.
 */
export function PearlShelf({ children }: { children: ReactNode }) {
  return (
    <div className="pearl-shelf">
      <div className="pearl-shelf-head"><span className="pearl-dot" />За жемчуг<small>не ломаются</small></div>
      <div className="pearl-shelf-list">{children}</div>
    </div>
  );
}

export function PearlCard({ art, wide, role, name, en, level, stats, price }: {
  art: ReactNode; wide?: boolean; role: "boost" | "top"; name: string; en: string; level: number; stats: string; price: number;
}) {
  return (
    <div className={`pearl-card ${wide ? "wide" : ""}`} data-role={role}>
      <div className="pearl-art">{art}</div>
      <div className="pearl-info">
        <span className="pearl-role">{role === "top" ? "Топ вида" : "Буст"}</span>
        <b>{name}</b>
        <small className="demo-en">{en}</small>
        <small>уровень {level} · {stats}</small>
      </div>
      <div className="pearl-price"><span className="pearl-dot" />{price.toLocaleString("ru-RU")}</div>
    </div>
  );
}
