import { GEAR, SLOTS, type Gear, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";

function stats(g: Gear, t: (k: MsgKey) => string): string {
  switch (g.slot) {
    case "rod": return `≤ ${g.maxKg} ${t("kg")}`;
    case "reel": return `×${g.reelSpeed}`;
    case "line": return `${g.breakKg} ${t("kg")}`;
    case "hook": return `${g.minKg}–${g.maxKg} ${t("kg")}`;
    case "bait": return `${g.pack} ${t("pcs")}`;
  }
}

export { stats as gearStats };

export function ShopScreen({ state, t, run }: ScreenProps) {
  const { lang, level, coins, pearls } = state.player;
  return (
    <div className="list">
      {SLOTS.map((slot) => (
        <section key={slot}>
          <h3>{t(`slot_${slot}` as MsgKey)}</h3>
          {GEAR.filter((g) => g.slot === slot).map((g) => {
            const qty = state.inventory[g.id] ?? 0;
            const isBait = g.slot === "bait";
            const locked = level < g.minLevel;
            const cant = g.premium ? pearls < g.price : coins < g.price;
            return (
              <div className="row" key={g.id}>
                <GearArt gear={g} />
                <span className="grow">
                  <b>{g.name[lang]}</b>{g.premium && <em className="pearl">{t("pearls")}</em>}
                  <small>{stats(g, t)}{isBait && qty > 0 ? ` · ${t("owned")}: ${qty}` : ""}</small>
                </span>
                <span className="acts">
                  {locked
                    ? <span className="lock">{t("needLevel")} {g.minLevel}</span>
                    : !isBait && qty > 0
                      ? <span className="tagon">{t("owned")}</span>
                      : (
                        <button className={`mini ${g.premium ? "pearl" : "coin"}`} disabled={cant} onClick={() => run(() => api.buy(g.id))}>
                          {g.price === 0 ? t("free") : g.price}
                        </button>
                      )}
                </span>
              </div>
            );
          })}
        </section>
      ))}
      <p className="tip">{t("premiumSoon")}</p>
    </div>
  );
}
