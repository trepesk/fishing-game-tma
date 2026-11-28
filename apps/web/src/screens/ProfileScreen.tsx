import { GEAR_BY_ID, SLOTS, type Lang, type MsgKey } from "@bite/shared";
import { api } from "../api";
import { UI_STYLES, type ScreenProps } from "../App";

export function ProfileScreen({ state, t, run, ui, setUi }: ScreenProps) {
  const p = state.player;
  return (
    <div className="list">
      <section>
        <h3>{p.firstName || "—"}</h3>
        <div className="row"><span>{t("level")}</span><b>{p.level}</b></div>
        <div className="row"><span>{t("xp")}</span><b>{p.xp} / {p.xpNextLevel}</b></div>
        <div className="row"><span>{t("coins")}</span><b>{p.coins}</b></div>
        <div className="row"><span>{t("pearls")}</span><b>{p.pearls}</b></div>
      </section>
      <section>
        <h3>{t("gear")}</h3>
        {SLOTS.map((s) => (
          <div className="row" key={s}><span>{t(`slot_${s}` as MsgKey)}</span><b>{GEAR_BY_ID[p.loadout[s]]?.name[p.lang]}</b></div>
        ))}
      </section>
      <section>
        <h3>{t("language")}</h3>
        <div className="seg">
          {(["ru", "en"] as Lang[]).map((l) => (
            <button key={l} className={p.lang === l ? "on" : ""} onClick={() => run(() => api.lang(l))}>{l === "ru" ? "Русский" : "English"}</button>
          ))}
        </div>
      </section>
      <section>
        <h3>{t("uiStyle")}</h3>
        <div className="seg seg4">
          {UI_STYLES.map((u) => (
            <button key={u} className={ui === u ? "on" : ""} onClick={() => setUi(u)}>{t(`ui_${u}` as MsgKey)}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
