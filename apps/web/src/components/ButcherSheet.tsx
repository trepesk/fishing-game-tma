import { FISH_BY_ID, GEAR_BY_ID, MATERIAL_BY_ID, RECIPES, butcherYield, type Lang, type MsgKey } from "@bite/shared";
import { useState } from "react";
import { FishArt } from "./FishArt";
import { MatIcon } from "./MatIcon";

/** Во что идёт материал: названия первых двух вещей из мастерской */
function usedFor(matId: string, lang: Lang): string {
  const names = [...new Set(RECIPES.filter((r) => r.needs[matId]).map((r) => GEAR_BY_ID[r.out]?.name[lang]).filter(Boolean))];
  return names.slice(0, 2).join(", ") + (names.length > 2 ? "…" : "");
}

/**
 * Разделка рыбы: сначала показываем, что выпадет (выход заранее известен) и сколько монет даст продажа,
 * после подтверждения та же шторка показывает, что легло в рюкзак.
 */
export function ButcherSheet({ c, price, lang, t, onButcher, onClose, onWorkshop }: {
  c: { id: number; fishId: string; weightKg: number }; price: number; lang: Lang; t: (k: MsgKey) => string;
  onButcher: () => Promise<Record<string, number> | undefined>; onClose: () => void; onWorkshop: () => void;
}) {
  const [got, setGot] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState(false);
  const fish = FISH_BY_ID[c.fishId];
  const items = Object.entries(got ?? (fish ? butcherYield(fish, c.weightKg) : {}));
  const money = (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
  return (
    <div className="shop-dim" onClick={busy ? undefined : onClose}>
      <div className="shop-confirm modal butcher-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="bt-head">
          <span className="bt-art"><FishArt id={c.fishId} width={84} /></span>
          <span className="grow">
            <small>{t(got ? "butcherDone" : "butcherTitle")}</small>
            <h3>{fish?.name[lang]}</h3>
            <p>{c.weightKg.toFixed(2)} {t("kg")}</p>
          </span>
        </div>
        <b className="bt-label">{t(got ? "butcherGot" : "butcherYouGet")}</b>
        <div className="bt-list">
          {items.map(([id, n]) => {
            const m = MATERIAL_BY_ID[id];
            const use = usedFor(id, lang);
            return (
              <div className="bt-row" key={id}>
                <span className="bt-ic"><MatIcon id={id} size={26} /></span>
                <span className="grow"><b>{m?.name[lang] ?? id}</b>{use && <small>{t("butcherFor")}: {use}</small>}</span>
                <em>×{n}</em>
              </div>
            );
          })}
        </div>
        {!got && <p className="bt-note">{t("butcherInstead")} <span className="cur coin" /><b>{money(price)}</b></p>}
        {got ? (
          <div className="shop-confirm-btns">
            <button className="mini ghost" onClick={onClose}>{t("close")}</button>
            <button className="mini" onClick={onWorkshop}>{t("butcherWorkshop")}</button>
          </div>
        ) : (
          <div className="shop-confirm-btns">
            <button className="mini ghost" disabled={busy} onClick={onClose}>{t("cancel")}</button>
            <button className="mini" disabled={busy} onClick={async () => { setBusy(true); const r = await onButcher(); setBusy(false); if (r) setGot(r); }}>{t("butcher")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
