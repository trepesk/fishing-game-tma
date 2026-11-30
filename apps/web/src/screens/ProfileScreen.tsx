import { FISH, GEAR_BY_ID, SLOTS, isStackable, type Lang, type MsgKey } from "@bite/shared";
import { Icon } from "../components/Icon";
import { GearArt } from "../components/GearArt";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { useState } from "react";
import { Trophies } from "../components/Trophies";
import { THEMES, setThemePref, themePref, type ThemePref } from "../theme";
import { getSetting, setSetting, type SettingKey } from "../settings";

export function ProfileScreen(props: ScreenProps) {
  const [view, setView] = useState<"profile" | "trophies" | "settings">("profile");
  const { t, state } = props;
  const p = state.player;
  const n = (x: number) => x.toLocaleString(p.lang === "ru" ? "ru-RU" : "en-US");
  const tr = Object.values(state.trophies);
  const caught = tr.reduce((s, x) => s + x.count, 0);
  const record = tr.reduce((m, x) => Math.max(m, x.kg), 0);
  const xp = Math.min(1, (p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart));
  const C = 2 * Math.PI * 23;
  return (
    <div className="list profile">
      <div className="me-hero">
        <span className="me-ava">
          <svg className="ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23" /><circle className="fill" cx="25" cy="25" r="23" strokeDasharray={C} strokeDashoffset={C * (1 - xp)} /></svg>
          <Icon name="profile" />
          <em>{p.level} {t("lvlShort")}</em>
        </span>
        <h2>{p.firstName || "—"}</h2>
        <p><b>{n(p.xp - p.xpLevelStart)}</b> / {n(p.xpNextLevel - p.xpLevelStart)} {t("profToLevel")} {p.level + 1}</p>
      </div>
      <div className="pg-stats">
        <div><small>{t("profCaught")}</small><b>{n(caught)}</b></div>
        <div><small>{t("profSpecies")}</small><b>{tr.length}<em> / {FISH.length}</em></b></div>
        <div><small>{t("profRecord")}</small><b>{record ? `${record.toLocaleString(p.lang === "ru" ? "ru-RU" : "en-US", { maximumFractionDigits: 1 })} ${t("kg")}` : "—"}</b></div>
      </div>
      <div className="segs" role="tablist">
        {([["profile", "gear"], ["trophies", "segTrophies"], ["settings", "segSettings"]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>
            {t(label)}{k === "trophies" && tr.length > 0 && <em>{tr.length}</em>}
          </button>
        ))}
      </div>
      {view === "profile" ? <Profile {...props} /> : view === "trophies" ? <Trophies {...props} /> : <Settings {...props} />}
    </div>
  );
}

function Profile({ state, t }: ScreenProps) {
  const p = state.player;
  return (
    <section className="me-gear">
      {SLOTS.map((s) => {
        const g = GEAR_BY_ID[p.loadout[s]];
        if (!g) return null;
        const left = isStackable(g) ? state.inventory[g.id] ?? 0 : 0;
        return (
          <div className="me-row" key={s}>
            <span className="me-ic"><GearArt gear={g} size={34} /></span>
            <span className="grow"><b>{g.name[p.lang]}</b><small>{t(`slot_${s}` as MsgKey)}</small></span>
            {left > 0 && <span className="me-n">{left} {t("pcs")}</span>}
          </div>
        );
      })}
    </section>
  );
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
