import { GEAR_BY_ID, MATERIALS, MATERIAL_BY_ID, RECIPES, REGIONS, SNACK_BY_ID, VALUABLES, artifactPrice, canCraft, ticketTarget, type MsgKey, type Recipe } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { MatIcon } from "../components/MatIcon";
import { SnackArt } from "../components/Tonus";

/** Вкладка рюкзака «Материалы»: что собрано и мастерская */
export function MaterialsTab({ state, t, run }: ScreenProps) {
  const { lang, level, coins } = state.player;
  const inv = state.inventory;
  const owned = MATERIALS.filter((m) => (inv[m.id] ?? 0) > 0);
  const regionName = (id: string) => REGIONS.find((r) => r.id === id)?.name[lang] ?? "";
  // Сначала то, что можно сделать прямо сейчас, потом открытое по уровню, закрытое в конце
  const rank = (r: Recipe) => (level < r.minLevel ? 2 : canCraft(r, inv) && coins >= r.coins ? 0 : 1);
  const recipes = [...RECIPES].sort((a, b) => rank(a) - rank(b) || a.minLevel - b.minLevel);
  const vals = VALUABLES.filter((v) => (inv[v.id] ?? 0) > 0);
  const num = (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
  return (
    <>
      {vals.length > 0 && (
        <>
          <h3 className="sect">{t("valuables")}</h3>
          <p className="tip">{t("valuablesTip")}</p>
          <section>
            {vals.map((v) => {
              const loc = v.kind === "ticket" ? ticketTarget(v.regionId) : undefined;
              return (
                <div className="row valuable" key={v.id}>
                  <MatIcon id={v.id} />
                  <span className="grow">
                    <b>{v.name[lang]}</b>
                    <small>{v.kind === "artifact" ? `${t("artifact")} · ${regionName(v.regionId)}` : `${t("ticketTip")} · ${loc?.name[lang] ?? ""}`}</small>
                  </span>
                  <span className="num">{inv[v.id]} {t("pcs")}</span>
                  <span className="acts">
                    {v.kind === "artifact"
                      ? <button className="mini" onClick={() => run(() => api.sellArtifact(v.id))}>{t("sellArtifact")} {num(artifactPrice(v.id))}</button>
                      : <button className="mini pearl" onClick={() => run(() => api.useTicket(v.id))}>{t("useTicket")}</button>}
                  </span>
                </div>
              );
            })}
          </section>
        </>
      )}
      <section>
        {owned.length === 0 && <p className="tip">{t("matNone")}</p>}
        {owned.map((m) => (
          <div className="row" key={m.id}>
            <MatIcon id={m.id} />
            <span className="grow"><b>{m.name[lang]}</b><small>{m.source === "fish" ? t("butcher") : regionName(m.source.regionId)}{m.rare ? " · ★" : ""}</small></span>
            <span className="num">{inv[m.id]} {t("pcs")}</span>
          </div>
        ))}
      </section>
      <h3 className="sect">{t("craftTitle")}</h3>
      <p className="tip">{t("craftTip")}</p>
      <section>
        {recipes.map((r) => {
          const gear = GEAR_BY_ID[r.out], snack = SNACK_BY_ID[r.out];
          const name = (gear ?? snack)?.name[lang] ?? r.out;
          const locked = level < r.minLevel;
          const ok = !locked && canCraft(r, inv) && coins >= r.coins;
          return (
            <div className={`row recipe ${locked ? "misfit" : ""}`} key={r.id}>
              {gear ? <GearArt gear={gear} /> : <SnackArt snack={r.out} />}
              <span className="grow">
                <b>{name}{r.qty > 1 ? ` ×${r.qty}` : ""}</b>
                <small className="needs">
                  {Object.entries(r.needs).map(([id, n]) => (
                    <span key={id} className={(inv[id] ?? 0) >= n ? "have" : "miss"}><MatIcon id={id} size={16} />{MATERIAL_BY_ID[id]?.name[lang]} {inv[id] ?? 0}/{n}</span>
                  ))}
                  {r.coins > 0 && <span className={coins >= r.coins ? "have" : "miss"}>{t("craftFee")} {r.coins}</span>}
                </small>
              </span>
              <span className="acts">
                {locked
                  ? <span className="lock">{t("craftLocked")} {r.minLevel}</span>
                  : <button className="mini" disabled={!ok} onClick={() => run(() => api.craft(r.id))}>{t("craft" as MsgKey)}</button>}
              </span>
            </div>
          );
        })}
      </section>
    </>
  );
}
