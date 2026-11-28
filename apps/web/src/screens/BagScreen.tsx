import { GEAR, SLOTS, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { gearStats } from "./ShopScreen";

/** Рюкзак: всё, что есть у игрока, по слотам. Здесь выбирается, чем ловить. */
export function BagScreen({ state, t, run }: ScreenProps) {
  const { lang, loadout } = state.player;
  return (
    <div className="list">
      {SLOTS.map((slot) => {
        const owned = GEAR.filter((g) => g.slot === slot && (state.inventory[g.id] ?? 0) > 0);
        return (
          <section key={slot}>
            <h3>{t(`slot_${slot}` as MsgKey)}</h3>
            {owned.length === 0 && <div className="row"><span className="lock">{t("emptySlot")}</span></div>}
            {owned.map((g) => {
              const equipped = loadout[slot] === g.id;
              return (
                <div className="row" key={g.id}>
                  <GearArt gear={g} />
                  <span className="grow">
                    <b>{g.name[lang]}</b>
                    <small>{slot === "bait" ? `${state.inventory[g.id]} ${t("pcs")}` : gearStats(g, t)}</small>
                  </span>
                  <span className="acts">
                    {equipped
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
