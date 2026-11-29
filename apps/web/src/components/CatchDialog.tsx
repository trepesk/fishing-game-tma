import { FISH_BY_ID, type MsgKey } from "@bite/shared";
import { FishArt } from "./FishArt";

export interface CatchInfo { fishId: string; weightKg: number; xp: number; price: number; badge?: MsgKey; tournament?: { counted: boolean; score: number }; released?: boolean }

/** Диалог пойманной рыбы: продать сразу, выпустить или закрыть (рыба остаётся в садке). */
export function CatchDialog({ info, lang, t, busy, onSell, onRelease, onClose }: {
  info: CatchInfo; lang: "ru" | "en"; t: (k: MsgKey) => string; busy?: boolean;
  onSell: () => void; onRelease: () => void; onClose: () => void;
}) {
  const fish = FISH_BY_ID[info.fishId]!;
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
        </div>
        {info.released ? (
          <button className="catch-sell wide" onClick={onClose}>{t("catchOk")}</button>
        ) : (
          <>
            <div className="catch-acts">
              <button className="catch-release" disabled={busy} onClick={onRelease}>{t("catchRelease")}</button>
              <button className="catch-sell" disabled={busy} onClick={onSell}>{t("sell")} <b className="catch-coin">{info.price.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</b></button>
            </div>
            <button className="catch-keep" disabled={busy} onClick={onClose}>{t("catchKeep")}</button>
          </>
        )}
      </div>
    </div>
  );
}
