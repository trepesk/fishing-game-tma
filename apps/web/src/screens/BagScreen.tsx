import { GEAR, GEAR_BY_ID, SLOTS, isConsumable, repairPrice, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { bitesList, gearStats } from "./ShopScreen";

/** Рюкзак: всё, что есть у игрока, по слотам. Здесь выбирается, чем ловить. */
export function BagScreen({ state, t, run }: ScreenProps) {
  const { lang, loadout } = state.player;
  const rod = GEAR_BY_ID[loadout.rod];
  const rodKind = rod?.slot === "rod" ? rod.kind : "float";
  return (
    <div className="list">
      {SLOTS.map((slot) => {
        const owned = GEAR.filter((g) => g.slot === slot && (state.inventory[g.id] ?? 0) > 0);
        return (
          <section key={slot}>
            <h3>{t(`slot_${slot}` as MsgKey)}</h3>
            {GEAR.filter((g) => g.slot === slot && state.broken.includes(g.id)).map((g) => (
              <div className="row misfit" key={g.id}>
                <GearArt gear={g} />
                <span className="grow"><b>{g.name[lang]}</b><small>{t("broken")}</small></span>
                <span className="acts">
                  <button className="mini" disabled={state.player.coins < repairPrice(g)} onClick={() => run(() => api.repair(g.id))}>{t("repairFor")} {repairPrice(g)}</button>
                </span>
              </div>
            ))}
            {owned.length === 0 && <div className="row"><span className="lock">{t("emptySlot")}</span></div>}
            {owned.map((g) => {
              const equipped = loadout[slot] === g.id;
              // Приманка к другому виду удилища: поставить нельзя
              const misfit = g.slot === "bait" && g.tackle !== rodKind;
              return (
                <div className={`row ${misfit ? "misfit" : ""}`} key={g.id}>
                  <GearArt gear={g} />
                  <span className="grow">
                    <b>{g.name[lang]}</b>
                    <small>{slot === "bait" ? `${state.inventory[g.id]} ${t("pcs")} · ${bitesList(g, state.player.lang).slice(0, 3).join(", ")}${bitesList(g, state.player.lang).length > 3 ? "…" : ""}` : isConsumable(g) ? `${gearStats(g, t)} · ${state.inventory[g.id]} ${t("pcs")}` : gearStats(g, t)}</small>
                  </span>
                  <span className="acts">
                    {misfit
                      ? <span className="lock">{t("wrongRodKind")}</span>
                      : equipped
                      ? <span className="tagon">{t("equipped")}</span>
                      : <button className="mini ghost" onClick={() => run(() => api.equip(g.id))}>{t("equip")}</button>}
                  </span>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
