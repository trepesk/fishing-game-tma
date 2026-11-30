import { TabIcon } from "../components/TabIcon";
import { useState } from "react";
import { GEAR, GEAR_BY_ID, ITEM_SLOTS, LOCATION_BY_ID, isConsumable, repairPrice, type Gear, type MsgKey, type ItemSlot, type RodKind } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { ConfirmBuy, type BuyAsk } from "../components/ConfirmBuy";
import { bitesList, chumFish, chumWhere, gearStats } from "./ShopScreen";
import { BagPasses } from "./PassShop";
import { passGroups, SNACKS, snackRestore } from "@bite/shared";
import { SnackArt, TonusChip, useTonus } from "../components/Tonus";
import { MATERIALS, VALUABLES } from "@bite/shared";
import { MaterialsTab } from "./Workshop";
import { KarmaChip, useKarma } from "../components/Karma";
import { KeepnetTab } from "./KeepnetScreen";

/** Рюкзак: всё, что есть у игрока, по вкладкам снастей. Здесь выбирается, чем ловить. */
export function BagScreen(props: ScreenProps & { startTab?: "keepnet" }) {
  const { state, t, run } = props;
  const { lang, loadout } = state.player;
  const rod = GEAR_BY_ID[loadout.rod];
  const rodKind = rod?.slot === "rod" ? rod.kind : "float";
  const [tab, setTab] = useState<ItemSlot | "pass" | "food" | "mat" | "keepnet">(props.startTab ?? (state.keepnet.length ? "keepnet" : "rod"));
  const { tonus, max } = useTonus(state);
  const { karma, max: karmaMax } = useKarma(state);
  const snacks = SNACKS.filter((x) => (state.inventory[x.id] ?? 0) > 0);
  const [ask, setAsk] = useState<BuyAsk | null>(null);
  const passCount = passGroups().filter((g) => g.some((l) => Date.parse(state.passes?.[l.id] ?? "") > Date.now())).length;
  // Удилища, катушки и наживка делятся ещё и по виду ловли; по умолчанию вид удилища в руках
  const [kind, setKind] = useState<RodKind>(rodKind);
  const kindOf = (g: Gear): RodKind | null => (g.slot === "rod" || g.slot === "reel" ? g.kind : g.slot === "bait" ? g.tackle : null);
  const grouped = tab === "rod" || tab === "reel" || tab === "bait";
  const has = (slot: ItemSlot, k?: RodKind) => GEAR.filter((g) => g.slot === slot && (state.inventory[g.id] ?? 0) > 0 && (!k || kindOf(g) === k));
  return (
    <div className="list bag">
      {ask && <ConfirmBuy ask={ask} wallet={state.player.coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
      <div className="pg-head"><h2>{t("tabBag")}</h2><span className="pg-wallet"><span className="cur coin" />{money(state.player.coins, lang)}</span></div>
      <div className="pg-stats">
        <div><small>{t("bagItems")}</small><b>{GEAR.filter((g) => (state.inventory[g.id] ?? 0) > 0).length}</b></div>
        <div><small>{t("tabKeepnet")}</small><b>{state.keepnet.length}</b></div>
        <div><small>{t("tonus")}</small><b className="up">{Math.round((tonus / Math.max(1, max)) * 100)}%</b></div>
      </div>
      <section className="loadout">
        <div className="ld-head"><b>{t("equipped")}</b><span className="ld-kind">{t(`kind_${rodKind}` as MsgKey)}</span></div>
        <div className="ld-slots">
          {(["rod", "reel", "line", "hook", "bait"] as ItemSlot[]).map((s) => {
            const g = GEAR_BY_ID[loadout[s as keyof typeof loadout] ?? ""];
            return (
              <button key={s} className={`ld-slot${g ? " on" : ""}${tab === s ? " sel" : ""}`} onClick={() => setTab(s)}>
                {g && s !== "rod" ? <GearArt gear={g} size={40} /> : <TabIcon slot={s} />}
                <small>{t(`slot_${s}` as MsgKey)}</small>
              </button>
            );
          })}
        </div>
      </section>
      <div className="bag-line" role="tablist">
        <button className={tab === "keepnet" ? "on" : ""} onClick={() => setTab("keepnet")}>{t("tabKeepnet")}<i>{state.keepnet.length}</i></button>
        {ITEM_SLOTS.map((s) => (
          <button key={s} className={tab === s ? "on" : ""} onClick={() => setTab(s)}>
            {t(`slot_${s}` as MsgKey)}<i>{has(s).length}</i>
          </button>
        ))}
        <button className={tab === "pass" ? "on" : ""} onClick={() => setTab("pass")}>{t("slot_pass")}<i>{passCount}</i></button>
        <button className={tab === "food" ? "on" : ""} onClick={() => setTab("food")}>{t("slot_food")}<i>{snacks.length}</i></button>
        <button className={tab === "mat" ? "on" : ""} onClick={() => setTab("mat")}>{t("slot_mat")}<i>{[...MATERIALS, ...VALUABLES].filter((m) => (state.inventory[m.id] ?? 0) > 0).length}</i></button>
      </div>
      {tab === "keepnet" && <KeepnetTab {...props} onWorkshop={() => setTab("mat")} />}
      {tab === "pass" && <BagPasses state={state} t={t} />}
      {tab === "mat" && <MaterialsTab {...props} />}
      {tab === "food" && (
        <section>
          <div className="row"><span className="grow"><b>{t("tonus")}</b><small>{t("tonusRegen")}</small></span><TonusChip value={tonus} max={max} t={t} /></div>
          <div className="row"><span className="grow"><b>{t("karma")}</b><small>{t("karmaRegen")}</small></span><KarmaChip value={karma} max={karmaMax} t={t} /></div>
          {snacks.length === 0 && <div className="row"><span className="lock wrap">{t("snacksNone")}</span></div>}
          {snacks.map((x) => (
            <div className="row" key={x.id}>
              <SnackArt snack={x} />
              <span className="grow"><b>{x.name[lang]}</b><small>{t("tonus")} +{snackRestore(x, state.player.level)} · {state.inventory[x.id]} {t("pcs")}</small></span>
              <span className="acts"><button className="mini" disabled={tonus >= max - 0.5} onClick={() => run(() => api.eat(x.id))}>{t(x.kind === "drink" ? "drink" : "eat")}</button></span>
            </div>
          ))}
        </section>
      )}
      {grouped && (
        <div className="shop-tabs sub bag-kinds">
          {(["float", "spin", "sea"] as RodKind[]).map((k) => (
            <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{t(`kind_${k}` as MsgKey)}<i>{has(tab, k).length}</i></button>
          ))}
        </div>
      )}
      {(tab === "pass" || tab === "food" || tab === "mat" || tab === "keepnet" ? [] : [tab]).map((slot) => {
        // Сверху то, что в руках, потом подходящее к удилищу, неподходящая наживка в конце
        const fits = (g: (typeof GEAR)[number]) => (loadout[slot] === g.id ? 0 : g.slot === "bait" && g.tackle !== rodKind ? 2 : 1);
        const owned = has(slot, grouped ? kind : undefined).sort((a, b) => fits(a) - fits(b));
        return (
          <div key={slot} className="bag-goods">
            {slot === "chum" && <p className="tip">{state.chum && Date.parse(state.chum.until) > Date.now() ? `${t("chumActive")}: ${GEAR_BY_ID[state.chum.id]?.name[lang]}, ${LOCATION_BY_ID[state.chum.locationId]?.name[lang]}, ${chumLeft(state.chum.until, t)}. ${t("chumReplace")}` : t("chumHere")}</p>}
            {owned.length === 0 && !GEAR.some((g) => g.slot === slot && state.broken.includes(g.id) && (!grouped || kindOf(g) === kind)) && <div className="row"><span className="lock">{t("emptySlot")}</span></div>}
            <div className="goods">
              {/* Сломанные снасти: та же карточка, кнопка ремонта */}
              {GEAR.filter((g) => g.slot === slot && state.broken.includes(g.id) && (!grouped || kindOf(g) === kind)).map((g) => (
                <div className="good locked broken" key={g.id}>
                  <i className="good-tag broken">{t("broken")}</i>
                  <div className={`good-art${g.slot === "rod" ? " rod" : ""}`}><GearArt gear={g} size={64} /></div>
                  <b>{g.name[lang]}</b>
                  <small>{gearStats(g, t)}</small>
                  <button className="good-btn dark" disabled={state.player.coins < repairPrice(g)} onClick={() => setAsk({ title: "repairQ", name: g.name[lang], art: <div className={`shop-art ${g.slot === "rod" ? "" : "square"}`}><GearArt gear={g} size={72} /></div>, price: repairPrice(g), currency: "coins", ok: "confirmPay", onOk: () => run(() => api.repair(g.id)) })}>
                    {t("repairFor")} <span className="cur coin" />{repairPrice(g)}
                  </button>
                </div>
              ))}
              {owned.map((g) => {
                const equipped = loadout[slot] === g.id;
                // Приманка к другому виду удилища: поставить нельзя
                const misfit = g.slot === "bait" && g.tackle !== rodKind;
                const n = state.inventory[g.id] ?? 0;
                return (
                  <div className={`good${misfit ? " locked" : ""}${equipped ? " equipped" : ""}`} key={g.id}>
                    {(g.slot === "bait" || g.slot === "chum" || isConsumable(g)) && n > 0 && <i className="good-tag qty">×{n}</i>}
                    <div className={`good-art${g.slot === "rod" ? " rod" : ""}`}><GearArt gear={g} size={64} /></div>
                    <b>{g.name[lang]}</b>
                    <small>{g.slot === "chum" ? `${g.hours} ${t("hoursShort")} · ${chumFish(g, lang, state.trophies)}` : slot === "bait" ? `${bitesList(g, state.player.lang, state.trophies).slice(0, 3).join(", ")}${bitesList(g, state.player.lang, state.trophies).length > 3 ? "…" : ""}` : gearStats(g, t)}</small>
                    {g.slot === "chum"
                      ? (state.chum?.id === g.id && state.chum.locationId === state.player.locationId
                        ? <span className="good-btn on">{chumLeft(state.chum.until, t)}</span>
                        : g.targets && !LOCATION_BY_ID[state.player.locationId]?.spawns.some((s) => g.targets!.includes(s.fishId))
                        ? <span className="good-btn off">{chumWhere(g, lang)}</span>
                        : <button className="good-btn" onClick={() => run(() => api.useChum(g.id))}>{t("chumUse")}</button>)
                      : misfit
                      ? <span className="good-btn off">{t("wrongRodKind")}</span>
                      : equipped
                      ? <span className="good-btn on">{t("equipped")}</span>
                      : <button className="good-btn dark" onClick={() => run(() => api.equip(g.id))}>{t("equip")}</button>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Сколько осталось действовать прикормке: «2 ч 15 мин» или «40 мин» */
export function chumLeft(until: string, t: (k: MsgKey) => string): string {
  const min = Math.max(1, Math.ceil((Date.parse(until) - Date.now()) / 60000));
  return min >= 60 ? `${Math.floor(min / 60)} ${t("hoursShort")} ${min % 60} ${t("minShort")}` : `${min} ${t("minShort")}`;
}

const money = (n: number, lang: string) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
