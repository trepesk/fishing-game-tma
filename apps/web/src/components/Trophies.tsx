import { useMemo } from "react";
import { FISH, LOCATIONS, REGIONS, type Fish, type Location } from "@bite/shared";
import type { ScreenProps } from "../App";
import { FishArt } from "./FishArt";

/** Где водится каждая рыба и к какому краю она относится (по первой локации, где встречается) */
const HOME: Record<string, Location[]> = {};
for (const l of LOCATIONS) for (const sp of l.spawns) (HOME[sp.fishId] ??= []).push(l);
const BY_REGION: { id: string; fish: Fish[] }[] = REGIONS.map((r) => ({
  id: r.id,
  fish: FISH.filter((f) => HOME[f.id]?.[0]?.regionId === r.id)
})).filter((g) => g.fish.length > 0);

/** Трофеи: рекорд по каждому виду. Непойманная рыба показана чёрным силуэтом без названия, но видно, где её искать. */
export function Trophies({ state, t }: ScreenProps) {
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
