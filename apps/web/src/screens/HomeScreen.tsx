import { useState } from "react";
import { FISH_BY_ID, LOCATION_BY_ID, REGIONS, hotFishOfDay, hotFishUntil, sellPrice, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { Icon, type IconName } from "../components/Icon";
import { FishArt } from "../components/FishArt";
import { questCounts } from "./QuestsScreen";
import { formatLeft, phaseOf, useTournaments } from "./TournamentsScreen";

type Go = "fish" | "quests" | "build" | "profile" | "keepnet" | "cup";

/**
 * Главная: баланс крупно, уровень, быстрые кнопки, текущий водоём с кнопкой «Ловить»,
 * садок с продажей в одно касание и идущие турниры.
 */
export function HomeScreen({ state, t, run, go }: ScreenProps & { go: (to: Go) => void }) {
  const p = state.player;
  const lang = p.lang;
  const money = (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
  const loc = LOCATION_BY_ID[p.locationId];
  const region = loc && REGIONS.find((r) => r.id === loc.regionId);
  const known = loc ? loc.spawns.filter((s) => state.trophies[s.fishId]).map((s) => FISH_BY_ID[s.fishId]?.name[lang]).filter(Boolean) : [];
  const xpPct = Math.min(100, ((p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart)) * 100);
  const { ready } = questCounts(state);
  const pending = state.buildings.list.reduce((s, b) => s + b.pending, 0) >= 1;

  // Садок: цена в том же порядке, что считает сервер (от тяжёлых к лёгким)
  const sold = { ...state.soldToday };
  const catchValue = [...state.keepnet].sort((a, b) => b.weightKg - a.weightKg).reduce((s, c) => {
    const fish = FISH_BY_ID[c.fishId];
    if (!fish) return s;
    const n = sold[c.fishId] ?? 0;
    sold[c.fishId] = n + 1;
    return s + sellPrice(fish, c.weightKg, c.locationId, n, Date.now());
  }, 0);
  const best = [...state.keepnet].sort((a, b) => b.weightKg - a.weightKg)[0];

  const { data, serverNow } = useTournaments();
  const [seg, setSeg] = useState<"tours" | "records" | "friends">("tours");
  // Рекорды игрока: самые тяжёлые пойманные виды
  const records = Object.entries(state.trophies).sort((a, b) => b[1].kg - a[1].kg).slice(0, 5);
  const tours = (data?.tournaments ?? []).filter((x) => ["live", "upcoming", "registration"].includes(phaseOf(x, serverNow))).slice(0, 3);

  const actions: { id: Go; icon: IconName; label: MsgKey; dot?: number | boolean }[] = [
    { id: "quests", icon: "quests", label: "questsTitle", dot: ready },
    { id: "build", icon: "build", label: "tabBuild", dot: pending },
    { id: "keepnet", icon: "keepnet", label: "tabKeepnet", dot: state.keepnet.length },
    { id: "profile", icon: "profile", label: "tabProfile" }
  ];

  return (
    <div className="home">
      <div className="h-me">
        <button className="h-ava" onClick={() => go("profile")} aria-label={t("tabProfile")}>
          <Icon name="profile" /><i>{p.level}</i>
        </button>
        <div className="h-bal">
          <small>{t("homeBalance")}</small>
          <b><span className="cur coin lg" />{money(p.coins)}</b>
        </div>
      </div>
      <div className="h-sub">
        <span><span className="cur pearl" />{money(p.pearls)}<em>{t("slot_pearls").toLowerCase()}</em></span>
      </div>
      <div className="h-xp">
        <div><span>{t("homeLevelNext")} {p.level} → {p.level + 1}</span><span><b>{money(p.xp - p.xpLevelStart)}</b> / {money(p.xpNextLevel - p.xpLevelStart)} {t("xp")}</span></div>
        <i><b style={{ width: `${xpPct}%` }} /></i>
      </div>

      <div className="h-acts">
        {actions.map((a) => (
          <button key={a.id} onClick={() => go(a.id)}>
            <span className="ring"><Icon name={a.icon} />{typeof a.dot === "number" ? a.dot > 0 && <b>{a.dot}</b> : a.dot && <i />}</span>
            {t(a.label)}
          </button>
        ))}
      </div>

      {loc && (
        <div className="h-hero">
          <img src={`/locations/${loc.art ?? loc.id}.jpg`} alt="" draggable={false} />
          <div className="h-hero-body">
            <span className="h-tag">{t("homeHere")}{region ? ` · ${region.name[lang]}` : ""}</span>
            <h3>{loc.name[lang]}</h3>
            <p>{known.length ? `${t("homeSpawns")}: ${known.slice(0, 3).join(", ")}${known.length > 3 ? "…" : ""}` : loc.description[lang]}</p>
            <button className="h-btn white" onClick={() => go("fish")}>{t("homeGo")}</button>
          </div>
        </div>
      )}

      {/* Рыбы дня: три случайные рыбы (не эпические и не легендарные) сегодня продаются дороже на 10–30% */}
      <div className="h-title h-hot"><span>{t("homeHot")}</span><small className="h-hot-left">{t("homeHotLeft")} {formatLeft(hotFishUntil(serverNow) - serverNow, lang)}</small></div>
      <div className="h-chips">
        {hotFishOfDay(serverNow).map((h) => (
          <span className="h-chip" key={h.fishId}>
            <FishArt id={h.fishId} width={46} />
            <b>{FISH_BY_ID[h.fishId]?.name[lang]}</b>
            <span className="up">+{h.pct}%</span>
          </span>
        ))}
      </div>

      <div className="h-title"><span>{t("homeKeepnet")}</span>{state.keepnet.length > 0 && <button onClick={() => go("keepnet")}>{t("homeAll")}</button>}</div>
      <div className="h-card h-net">
        {best ? <FishArt id={best.fishId} width={72} /> : <span className="h-net-empty"><Icon name="keepnet" /></span>}
        <span className="grow">
          {state.keepnet.length
            ? <><b><span className="cur coin" />{money(catchValue)}</b><small>{state.keepnet.length} {t("pcs")}</small></>
            : <small className="wrap">{t("homeKeepnetEmpty")}</small>}
        </span>
        {state.keepnet.length > 0
          ? <button className="h-btn lime" onClick={() => run(() => api.sell("all"))}>{t("homeSell")}</button>
          : <button className="h-btn dark" onClick={() => go("fish")}>{t("homeGo")}</button>}
      </div>

      {/* Нижний блок: переключатель как в списках токенов, активный пункт белый, остальные приглушены */}
      <div className="h-segs" role="tablist">
        <i className="live" />
        {(["tours", "records", "friends"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => setSeg(k)}>
            {t(k === "tours" ? "homeTours" : k === "records" ? "homeRecords" : "homeFriends")}
          </button>
        ))}
        <span className="grow" />
        <button className="h-sq" aria-label={t("homeOpen")} disabled={seg === "friends"} onClick={() => go(seg === "tours" ? "cup" : "profile")}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
        </button>
      </div>
      {seg === "records" && (
        <div className="h-list">
          {records.length === 0 && <p className="h-empty">{t("homeRecordsNone")}</p>}
          {records.map(([id, tr], i) => (
            <button className="h-it" key={id} onClick={() => go("profile")}>
              <span className={`h-ic${i === 0 ? " on" : ""}`}><FishArt id={id} width={46} /></span>
              <span className="grow">
                <b>{FISH_BY_ID[id]?.name[lang]}</b>
                <small><span>{LOCATION_BY_ID[tr.locationId]?.name[lang]}</span><span>{tr.count} {t("homeTimes")}</span></small>
              </span>
              <span className="h-r"><b className={i === 0 ? "up" : ""}>{tr.kg.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", { maximumFractionDigits: 2 })} {t("kg")}</b><small>{t("trophyRecord").toLowerCase()}</small></span>
            </button>
          ))}
        </div>
      )}
      {seg === "friends" && (
        <div className="h-card h-soon">
          <span className="h-ic"><Icon name="profile" /></span>
          <small>{t("homeFriendsSoon")}</small>
        </div>
      )}
      {seg === "tours" && <div className="h-list">
        {data && tours.length === 0 && <p className="h-empty">{t("homeToursNone")}</p>}
        {tours.map((x) => {
          const ph = phaseOf(x, serverNow);
          const prize = x.rules.prizes.reduce((s, n) => s + n, 0);
          const tl = LOCATION_BY_ID[x.rules.locationId];
          const fishId = x.rules.fishIds?.[0] ?? tl?.spawns[0]?.fishId;
          return (
            <button className="h-it" key={x.id} onClick={() => go("cup")}>
              <span className={`h-ic${ph === "live" ? " on" : ""}`}>{fishId && <FishArt id={fishId} width={46} />}</span>
              <span className="grow">
                <b>{x.title[lang]}</b>
                <small><span><Icon name="profile" />{x.entrants}</span><span>{ph === "live" ? formatLeft(Date.parse(x.endsAt) - serverNow, lang) : ph === "registration" ? t("homeReg") : formatLeft(Date.parse(x.startsAt) - serverNow, lang)}</span></small>
              </span>
              <span className="h-r">
                <b className={x.rules.prizeCurrency === "coins" ? "up" : ""}><span className={`cur ${x.rules.prizeCurrency === "coins" ? "coin" : "pearl"}`} />{money(prize)}</b>
                <small>{t("homePrize")}</small>
              </span>
            </button>
          );
        })}
      </div>}
    </div>
  );
}
