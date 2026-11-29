import { FISH_BY_ID, MATERIAL_BY_ID, VALUABLE_BY_ID, type Lang, type MsgKey, type Treasure } from "@bite/shared";
import { MatIcon } from "./MatIcon";
import { useEffect, useState } from "react";
import { FishArt } from "./FishArt";
import { Clover, fmtKarma } from "./Karma";

/** Сколько секунд кнопки продажи и выпуска заблокированы, чтобы не нажать их случайно. */
const LOCK_S = 3;

export interface CatchInfo { fishId: string; weightKg: number; xp: number; price: number; badge?: MsgKey; tournament?: { counted: boolean; score: number }; released?: boolean;
  found?: string | null; treasure?: Treasure | null;
  /** Сколько кармы даст выпуск */
  karma?: number }

/** Диалог пойманной рыбы: продать сразу, выпустить или закрыть (рыба остаётся в садке). */
export function CatchDialog({ info, lang, t, busy, onSell, onRelease, onClose }: {
  info: CatchInfo; lang: "ru" | "en"; t: (k: MsgKey) => string; busy?: boolean;
  onSell: () => void; onRelease: () => void; onClose: () => void;
}) {
  const fish = FISH_BY_ID[info.fishId]!;
  const [left, setLeft] = useState(LOCK_S);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  const locked = left > 0;
  const rarity = Math.min(5, Math.max(1, fish.rarity));
  return (
    <div className="catch-dim" onClick={onClose}>
      <div className={`catch-card r${rarity}`} onClick={(e) => e.stopPropagation()}>
        <button className="catch-x" onClick={onClose} aria-label={t("close")}>✕</button>
        <div className="catch-top">
          <span className="catch-rarity">{t(`rarity${rarity}` as MsgKey)}</span>
          {info.badge && <span className="catch-badge">{t(info.badge)}</span>}
        </div>
        <div className="catch-stage">
          <i className="catch-rays" />
          <FishArt id={info.fishId} width={250} />
        </div>
        <h3>{fish.name[lang]}</h3>
        <div className="catch-weight">{info.weightKg.toFixed(2)} <small>{t("kg")}</small></div>
        <div className="catch-chips">
          <span>+{info.xp} {t("xp")}</span>
          {info.tournament && <span>{t(info.tournament.counted ? "tCounted" : "tNotCounted")}</span>}
          {info.found && MATERIAL_BY_ID[info.found] && <span className="catch-found"><MatIcon id={info.found} size={18} />{t("found")}: {MATERIAL_BY_ID[info.found]!.name[lang]}</span>}
          {info.treasure && <TreasureChip treasure={info.treasure} t={t} lang={lang} />}
        </div>
        {info.released ? (
          <button className="catch-sell wide" onClick={onClose}>{t("catchOk")}</button>
        ) : (
          <>
            <div className={`catch-acts ${locked ? "locked" : ""}`}>
              <button className="catch-release" disabled={busy || locked} onClick={onRelease}>{t("catchRelease")}{info.karma ? <b className="catch-karma"><Clover size={12} />+{fmtKarma(info.karma)}</b> : null}{locked && <em>{left}</em>}</button>
              <button className="catch-sell" disabled={busy || locked} onClick={onSell}>{t("sell")} <b className="catch-coin">{info.price.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</b>{locked && <em>{left}</em>}</button>
            </div>
            <button className="catch-keep" disabled={busy} onClick={onClose}>{t("catchKeep")}</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Редкая находка в карточке улова: мешочек открыт сразу, предмет лёг в рюкзак */
function TreasureChip({ treasure, t, lang }: { treasure: Treasure; t: (k: MsgKey) => string; lang: Lang }) {
  if (treasure.kind === "coins") return <span className="catch-found treasure"><b className="catch-coin" />{t("coinBag")}: +{treasure.n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>;
  if (treasure.kind === "pearls") return <span className="catch-found treasure pearl">{t("pearlBag")}: +{treasure.n}</span>;
  const v = VALUABLE_BY_ID[treasure.id];
  if (!v) return null;
  return <span className="catch-found treasure"><MatIcon id={v.id} size={18} />{t("found")}: {v.name[lang]}</span>;
}
