import { GEAR_BY_ID, SLOTS, type Lang, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { useState } from "react";
import { Trophies } from "../components/Trophies";
import { THEMES, setThemePref, themePref, type ThemePref } from "../theme";
import { getSetting, setSetting, type SettingKey } from "../settings";

export function ProfileScreen(props: ScreenProps) {
  const [view, setView] = useState<"profile" | "trophies" | "settings">("profile");
  const { t } = props;
  return (
    <div className="list">
      <div className="seg three">
        <button className={view === "profile" ? "on" : ""} onClick={() => setView("profile")}>{t("tabProfile")}</button>
        <button className={view === "trophies" ? "on" : ""} onClick={() => setView("trophies")}>{t("segTrophies")}</button>
        <button className={view === "settings" ? "on" : ""} onClick={() => setView("settings")}>{t("segSettings")}</button>
      </div>
      {view === "profile" ? <Profile {...props} /> : view === "trophies" ? <Trophies {...props} /> : <Settings {...props} />}
    </div>
  );
}

function Profile({ state, t }: ScreenProps) {
  const p = state.player;
  const n = (x: number) => x.toLocaleString(p.lang === "ru" ? "ru-RU" : "en-US");
  return <>
      <section>
        <h3>{p.firstName || "—"}</h3>
        <div className="row"><span>{t("level")}</span><b>{p.level}</b></div>
        <div className="row"><span>{t("xp")}</span><b>{n(p.xp)} / {n(p.xpNextLevel)}</b></div>
        <div className="row"><span>{t("coins")}</span><b>{n(p.coins)}</b></div>
        <div className="row"><span>{t("pearls")}</span><b>{p.pearls}</b></div>
      </section>
      <section>
        <h3>{t("gear")}</h3>
        {SLOTS.map((s) => (
          <div className="row" key={s}><span>{t(`slot_${s}` as MsgKey)}</span><b>{GEAR_BY_ID[p.loadout[s]]?.name[p.lang]}</b></div>
        ))}
      </section>
  </>;
}

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Settings({ state, t, run }: ScreenProps) {
  const p = state.player;
  const [theme, setTheme] = useState<ThemePref>(themePref);
  const [on, setOn] = useState({ animations: getSetting("animations"), sound: getSetting("sound") });
  const flip = (k: SettingKey) => { setSetting(k, !on[k]); setOn({ ...on, [k]: !on[k] }); };
  const toggle = (k: SettingKey, label: string, hint: string) => (
    <label className="row toggle">
      <span>{label}<small>{hint}</small></span>
      <input type="checkbox" role="switch" checked={on[k]} onChange={() => flip(k)} />
    </label>
  );
  return <>
      <section>
        {toggle("animations", t("setAnimations"), on.animations && reducedMotion() ? t("setReducedMotion") : t("setAnimationsHint"))}
        {toggle("sound", t("setSound"), t("setSoundHint"))}
      </section>
      <section>
        <h3>{t("theme")}</h3>
        <div className="seg three">
          {THEMES.map((x) => (
            <button key={x} className={theme === x ? "on" : ""} onClick={() => { setThemePref(x); setTheme(x); }}>{t(`theme_${x}` as MsgKey)}</button>
          ))}
        </div>
      </section>
      <section>
        <h3>{t("language")}</h3>
        <div className="seg">
          {(["ru", "en"] as Lang[]).map((l) => (
            <button key={l} className={p.lang === l ? "on" : ""} onClick={() => run(() => api.lang(l))}>{l === "ru" ? "Русский" : "English"}</button>
          ))}
        </div>
      </section>
  </>;
}
