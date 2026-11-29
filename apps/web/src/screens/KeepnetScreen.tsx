import { useMemo, useState } from "react";
import { FISH, FISH_BY_ID, LOCATIONS, REGIONS, sellPrice, type Fish, type Location } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { FishArt } from "../components/FishArt";

/** Где водится каждая рыба и к какому краю она относится (по первой локации, где встречается) */
const HOME: Record<string, Location[]> = {};
for (const l of LOCATIONS) for (const sp of l.spawns) (HOME[sp.fishId] ??= []).push(l);
const BY_REGION: { id: string; fish: Fish[] }[] = REGIONS.map((r) => ({
  id: r.id,
  fish: FISH.filter((f) => HOME[f.id]?.[0]?.regionId === r.id)
})).filter((g) => g.fish.length > 0);

export function KeepnetScreen(props: ScreenProps) {
  const [view, setView] = useState<"keepnet" | "trophies">("keepnet");
  const { t } = props;
  return (
    <div className="list">
      <div className="seg">
        <button className={view === "keepnet" ? "on" : ""} onClick={() => setView("keepnet")}>{t("segKeepnet")}</button>
        <button className={view === "trophies" ? "on" : ""} onClick={() => setView("trophies")}>{t("segTrophies")}</button>
      </div>
      {view === "keepnet" ? <Keepnet {...props} /> : <Trophies {...props} />}
    </div>
  );
}

function Keepnet({ state, t, run }: ScreenProps) {
  const lang = state.player.lang;
  if (!state.keepnet.length) return <div className="empty inlist">{t("emptyKeepnet")}</div>;

  // Цена с учётом «насыщения» скупщика: считаем в том же порядке, что и сервер (от тяжёлых к лёгким)
  const sold = { ...state.soldToday };
  const priced = [...state.keepnet].sort((a, b) => b.weightKg - a.weightKg).map((c) => {
    const fish = FISH_BY_ID[c.fishId]!;
    const n = sold[c.fishId] ?? 0;
    sold[c.fishId] = n + 1;
    return { ...c, fish, price: sellPrice(fish, c.weightKg, c.locationId, n) };
  });
  const total = priced.reduce((s, c) => s + c.price, 0);

  return <>
    <button className="big" onClick={() => run(() => api.sell("all"))}>{t("sellAll")} · {total}</button>
    {priced.map((c) => (
      <div className="row" key={c.id}>
        <FishArt id={c.fishId} width={64} />
        <span style={{ flex: 1 }}><b>{c.fish.name[lang]}</b><small>{c.weightKg.toFixed(2)} {t("kg")}</small></span>
        <button className="mini" onClick={() => run(() => api.sell([c.id]))}>{t("sell")} · {c.price}</button>
      </div>
    ))}
  </>;
}

/** Трофеи: рекорд по каждому виду. Непойманная рыба показана чёрным силуэтом без названия, но видно, где её искать. */
function Trophies({ state, t }: ScreenProps) {
  const lang = state.player.lang;
  const got = useMemo(() => FISH.filter((f) => state.trophies[f.id]).length, [state.trophies]);
  return <>
    <div className="trophy-total"><b>{t("trophyCount")}: {got} {t("of")} {FISH.length}</b><i><u style={{ width: `${(got / FISH.length) * 100}%` }} /></i></div>
    {BY_REGION.map((g) => {
      const region = REGIONS.find((r) => r.id === g.id)!;
      const have = g.fish.filter((f) => state.trophies[f.id]).length;
      return (
        <section className="trophy-region" key={g.id}>
          <h3>{region.name[lang]}<small>{have} {t("of")} {g.fish.length}</small></h3>
          {g.fish.map((f) => {
            const tr = state.trophies[f.id];
            const places = (HOME[f.id] ?? []).map((l) => l.name[lang]).join(", ");
            return (
              <div className={`row trophy ${tr ? "" : "locked"}`} key={f.id}>
                <FishArt id={f.id} width={72} hidden={!tr} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{tr ? f.name[lang] : t("trophyUnknown")}</b>
                  {tr && <small className="rec">{t("trophyRecord")}: {tr.kg.toFixed(2)} {t("kg")} · {t("trophyCaught")}: {tr.count}</small>}
                  <small>{t("trophyWhere")}: {places}</small>
                </span>
              </div>
            );
          })}
        </section>
      );
    })}
  </>;
}
