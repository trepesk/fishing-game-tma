import { Fragment, useState } from "react";
import { GEAR, GEAR_BY_ID, GEAR_SLOTS, isConsumable, type Gear, type Loadout, type MsgKey, type GearSlot, type RodKind } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { GearArt, RodStrip } from "./GearArt";
import { bitesList, gearStats } from "../screens/ShopScreen";

/**
 * Снасти в руках на экране рыбалки: колонка стеклянных кнопок справа вверху, пока удочка на берегу.
 * Нажатие открывает окно со снастями этого вида из рюкзака, там же их можно сменить.
 * В турнире с выданным комплектом кнопки только показывают снасть.
 */
export function GearDock({ state, t, run, inHands, locked, bad, strip }: Pick<ScreenProps, "state" | "t" | "run"> & {
  inHands: Loadout; locked: boolean; bad: GearSlot | null;
  /** Полоса над кнопкой заброса с подписями вместо колонки справа */
  strip?: boolean;
}) {
  const [open, setOpen] = useState<GearSlot | null>(null);
  const lang = state.player.lang;
  const rod = GEAR_BY_ID[inHands.rod];
  const rodKind: RodKind = rod?.slot === "rod" ? rod.kind : "float";
  const left = (id: string) => state.inventory[id] ?? 0;
  const baitInHands = GEAR_BY_ID[inHands.bait];
  const lureOn = baitInHands?.slot === "bait" && !!baitInHands.lure;

  return <>
    <div className={`gdock${strip ? " strip" : ""}`}>
      {GEAR_SLOTS.map((slot) => {
        const g = GEAR_BY_ID[inHands[slot] ?? ""];
        if (!g) return null;
        // С приманкой крючок не нужен: у неё свой
        if (slot === "hook" && lureOn) return null;
        const n = slot === "bait" || isConsumable(g) ? left(g.id) : null;
        return (
          <button key={slot} className={`gdock-btn ${open === slot ? "on" : ""} ${bad === slot ? "bad" : ""} ${slot === "rod" ? "rod" : ""}`}
            aria-label={`${t(`slot_${slot}` as MsgKey)}: ${g.name[lang]}`} disabled={locked} onClick={() => setOpen(open === slot ? null : slot)}>
            {slot === "rod" && g.slot === "rod" ? <RodStrip look={g.look} /> : <GearArt gear={g} size={44} />}
            {n !== null && !locked && <i className={n <= 3 ? "low" : ""}>{n}</i>}
            {strip && <small>{slot === "bait" ? g.name[lang] : t(`slot_${slot}` as MsgKey)}</small>}
          </button>
        );
      })}
    </div>
    {open && <GearSheet slot={open} state={state} t={t} rodKind={rodKind} current={inHands[open] ?? ""}
      onClose={() => setOpen(null)} onPick={async (id) => { setOpen(null); await run(() => api.equip(id)); }} />}
  </>;
}

function GearSheet({ slot, state, t, rodKind, current, onClose, onPick }: {
  slot: GearSlot; state: ScreenProps["state"]; t: ScreenProps["t"]; rodKind: RodKind; current: string; onClose: () => void; onPick: (id: string) => void;
}) {
  const lang = state.player.lang;
  const kindOf = (g: Gear): RodKind | null => (g.slot === "rod" || g.slot === "reel" ? g.kind : g.slot === "bait" ? g.tackle : null);
  // Катушки и наживка: сначала то, что подходит к удилищу в руках
  const fits = (g: Gear) => slot === "rod" || kindOf(g) === null || kindOf(g) === rodKind;
  const owned = GEAR.filter((g) => g.slot === slot && (state.inventory[g.id] ?? 0) > 0 && !state.broken.includes(g.id))
    .sort((a, b) => (a.id === current ? -1 : b.id === current ? 1 : Number(fits(b)) - Number(fits(a)) || b.minLevel - a.minLevel));
  // Удилища: сначала то, что в руках, остальные группами по виду (вид в руках первым)
  const kindRank = (g: Gear) => (g.id === current ? -1 : kindOf(g) === rodKind ? 0 : (["float", "spin", "sea"] as const).indexOf(kindOf(g) as RodKind) + 1);
  if (slot === "rod") owned.sort((a, b) => kindRank(a) - kindRank(b) || b.minLevel - a.minLevel);
  const KINDS = (["float", "spin", "sea"] as RodKind[]).filter((k) => owned.some((g) => kindOf(g) === k));
  // Удилища разных видов: вкладки по виду, открыта вкладка удилища в руках
  const [tab, setTab] = useState<RodKind>(rodKind);
  const tabs = slot === "rod" && KINDS.length > 1;
  const shown = tabs ? owned.filter((g) => kindOf(g) === tab) : owned;
  /** Другой вид удилища: сервер сам поставит подходящие катушку и наживку из рюкзака, говорим какие */
  const swapNote = (k: RodKind) => {
    const own = (g: Gear) => (state.inventory[g.id] ?? 0) > 0 && !state.broken.includes(g.id);
    const reel = GEAR.filter((x) => x.slot === "reel" && x.kind === k && own(x)).sort((a, b) => b.minLevel - a.minLevel)[0];
    const bait = GEAR.find((x) => x.slot === "bait" && x.tackle === k && own(x));
    if (!reel || !bait) return { miss: true, text: t(!reel ? "swapNeedReel" : "swapNeedBait") };
    return { miss: false, text: `+ ${reel.name[lang]}, ${bait.name[lang]}` };
  };
  const note = (g: Gear) => g.slot === "bait"
    ? `${state.inventory[g.id]} ${t("pcs")} · ${bitesList(g, lang, state.trophies).slice(0, 3).join(", ")}`
    : isConsumable(g) ? `${gearStats(g, t)} · ${state.inventory[g.id]} ${t("pcs")}` : gearStats(g, t);
  return (
    <div className="gsheet-dim" onClick={onClose}>
      <div className="gsheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header><b>{t(`slot_${slot}` as MsgKey)}</b><button className="gsheet-x" onClick={onClose} aria-label={t("close")}>✕</button></header>
        {tabs && (
          <div className="gsheet-tabs">
            {KINDS.map((k) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                {t(`kind_${k}` as MsgKey)}{k === rodKind && <i className="gsheet-here" />}
              </button>
            ))}
          </div>
        )}
        {tabs && tab !== rodKind && (() => {
          // Другой вид удилища: сервер сам поставит подходящие катушку и наживку, говорим какие
          const sw = swapNote(tab);
          return <p className={`gsheet-swapbar ${sw.miss ? "miss" : ""}`}>{sw.miss ? sw.text : `${t("swapWith")} ${sw.text.slice(2)}`}</p>;
        })()}
        <div className="gsheet-list">
          {shown.map((g) => {
            const on = g.id === current, ok = fits(g);
            const swap = !tabs && slot === "rod" && g.slot === "rod" && g.kind !== rodKind ? swapNote(g.kind) : null;
            return (<Fragment key={g.id}>
              <button className={`gsheet-row ${on ? "on" : ""} ${ok ? "" : "misfit"}`} disabled={on || !ok} onClick={() => onPick(g.id)}>
                <GearArt gear={g} size={44} />
                <span className="grow"><b>{g.name[lang]}</b><small>{ok ? note(g) : t("wrongRodKind")}</small>{swap && <small className={`gsheet-swap ${swap.miss ? "miss" : ""}`}>{swap.text}</small>}</span>
                {on ? <span className="tagon">{t("equipped")}</span> : ok && <span className="gsheet-take">{t("equip")}</span>}
              </button>
            </Fragment>);
          })}
          {owned.length <= 1 && <p className="gsheet-empty">{t("gearOnlyOne")}</p>}
        </div>
      </div>
    </div>
  );
}
