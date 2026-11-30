import { useEffect, useRef, useState } from "react";
import { ECON, FISH_BY_ID, GEAR, dailyDeal, MESSAGES, GEAR_BY_ID, ITEM_SLOTS, LOCATIONS, REGIONS, isStackable, isConsumable, packSize, repairPrice, type Gear, type Lang, type Chum, type ItemSlot, type Landing, type LineType, type MsgKey, type RodKind } from "@bite/shared";
import { api, type Trophy } from "../api";
import type { ScreenProps } from "../App";
import { GearArt } from "../components/GearArt";
import { TabIcon } from "../components/TabIcon";
import { BoatShop } from "./BoatShop";
import { PassShop } from "./PassShop";
import { MarketShop } from "./MarketShop";
import { PearlShop } from "./PearlShop";
import { ConfirmBuy, type BuyAsk } from "../components/ConfirmBuy";
import { FoodShop, SnackArt } from "../components/Tonus";
import { SNACKS } from "@bite/shared";

type T = (k: MsgKey) => string;

function stats(g: Gear, t: T): string {
  switch (g.slot) {
    case "rod": return `≤ ${g.maxKg} ${t("kg")}`;
    case "reel": return `×${g.reelSpeed} · ≤ ${g.maxKg} ${t("kg")}`;
    case "line": return g.breakKg >= NO_SNAP ? t("noSnap") : `${g.breakKg} ${t("kg")}`;
    case "hook": return `${g.minKg}–${g.maxKg} ${t("kg")}`;
    case "bait": return `${g.pack} ${t("pcs")} · ${t(`for_${g.tackle}` as MsgKey)}${g.lure ? ` · ${t("lureNote")}` : ""}`;
    case "landing": return `${g.reachM} ${t("m")} · ${landWeight(g, t)}${g.seaOnly ? ` · ${t("landSeaOnly")}` : ""}`;
    case "chum": return `${g.hours} ${t("hoursShort")} · ${t(g.targets ? "chumEffectCoin" : "chumEffectPearl")}`;
  }
}
/** На какую рыбу прикормка: игрок видит только уже пойманную, остальная числом */
export function chumFish(g: Chum, lang: Lang, known: Record<string, Trophy>): string {
  const m = MESSAGES[lang];
  if (!g.targets) return m.chumAllFish;
  const names = g.targets.filter((id) => known[id]).map((id) => FISH_BY_ID[id]?.name[lang]).filter((n): n is string => !!n);
  const hidden = g.targets.length - names.length;
  return [names.join(", "), hidden > 0 ? `${names.length ? m.chumMore : m.bitesUnknown + ":"} ${hidden}` : ""].filter(Boolean).join(" ");
}
/** Где прикормка работает: регион или любая локация */
export function chumWhere(g: Chum, lang: Lang): string {
  return g.regionId ? REGIONS.find((r) => r.id === g.regionId)?.name[lang] ?? "" : MESSAGES[lang].chumAnyPlace;
}
/** Вес рыбы, которую берёт подхват: «до 8 кг» или «15–220 кг» */
export function landWeight(g: Landing, t: T): string {
  return g.minKg > 0 ? `${g.minKg}–${g.maxKg} ${t("kg")}` : `${t("upTo")} ${g.maxKg} ${t("kg")}`;
}
export { stats as gearStats };

/** Рыба, которая клюёт на наживку: сначала та, что берёт охотнее всего */
/** Игрок видит только ту рыбу, которую уже сам поймал на эту наживку; остальное выясняется на воде */
export function bitesList(g: Gear, lang: Lang, known: Record<string, Trophy>): string[] {
  if (g.slot !== "bait") return [];
  // Трофейная наживка берёт всю рыбу раздела, список был бы на полэкрана
  if (g.trophy) return [lang === "ru" ? "вся рыба, редкая берёт охотнее, вес крупнее" : "all fish, rare ones bite more often and come heavier"];
  const names = Object.entries(g.attracts).sort((a, b) => b[1] - a[1]).filter(([id]) => known[id]?.baits.includes(g.id)).map(([id]) => FISH_BY_ID[id]?.name[lang]).filter((n): n is string => !!n);
  return names.length ? names : [MESSAGES[lang].bitesUnknown];
}

const KINDS: RodKind[] = ["float", "spin", "sea"];
/** Лески делятся на вкладки по семействам; тросы лежат вместе с морскими шнурами */
type Fam = "mono" | "fluoro" | "braid" | "sea";
const FAMS: Fam[] = ["mono", "fluoro", "braid", "sea"];
const famOf = (type: LineType): Fam => (type === "cable" ? "sea" : type);
/** Прочность, выше которой леска считается неразрывной (жемчужная «Паутина») */
const NO_SNAP = 10000;
/** Удилища, катушки и приманки делятся на вкладки по виду, остальные снасти общие */
const kindOf = (g: Gear): RodKind | null => (g.slot === "rod" || g.slot === "reel" ? g.kind : g.slot === "bait" ? g.tackle : null);
const money = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US");
/** Крупные суммы коротко: 50.2M, 184K */
const short = (n: number, lang: Lang) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : money(n, lang);

/** Леска и крючки за монеты продаются запасом на несколько обрывов */
const spare = (g: Gear, t: T): [string, string][] => (isConsumable(g) ? [[t("f_spool"), `${ECON.spool} ${t("spoolBreaks")}`]] : []);

/** Характеристики для крупной карточки: подпись и значение */
function facts(g: Gear, t: T): [string, string][] {
  const kg = t("kg");
  switch (g.slot) {
    case "rod": return [[t("f_holds"), `${t("upTo")} ${g.maxKg} ${kg}`]];
    case "reel": return [[t("f_holds"), `${t("upTo")} ${g.maxKg} ${kg}`], [t("f_reelSpeed"), `×${g.reelSpeed}`], [t("f_drag"), `${Math.round(g.drag * 100)}%`], [t("f_fitsRods"), t(`fits_${g.kind}` as MsgKey)]];
    case "line": return [[t("f_break"), g.breakKg >= NO_SNAP ? t("noSnap") : `${t("upTo")} ${g.breakKg} ${kg}`], [t("f_visibility"), `${Math.round(g.visibility * 100)}%`], [t("f_lineFits"), t("fitsAll")], ...spare(g, t)];
    case "hook": return [[t("f_hook"), `${g.minKg}–${g.maxKg} ${kg}`], ...spare(g, t)];
    case "bait": return [[t("f_pack"), `${g.pack} ${t("pcs")}`], [t("f_fits"), t(`for_${g.tackle}` as MsgKey)], ...(g.lure ? [[t("f_lure"), t("lureNote")] as [string, string], [t("f_ownHook"), t("ownHookNote")] as [string, string]] : [])];
    case "chum": return [[t("f_chumHours"), `${g.hours} ${t("hoursShort")}`], [t("f_chumEffect"), t(g.targets ? "chumEffectCoin" : "chumEffectPearl")]];
    case "landing": return [[t("f_reach"), `${g.reachM} ${t("m")}`], [t("f_landWeight"), landWeight(g, t)], [t("f_landWhere"), t(g.seaOnly ? "landSeaOnly" : "landAnywhere")]];
  }
}

/** Магазин-витрина: сверху крупно выбранная снасть с кнопкой, ниже вся линейка. Покупка всегда с подтверждением. */
export function ShopScreen(props: ScreenProps & { startTab?: "food" | "pearls" }) {
  const { state, t, run } = props;
  const { lang, level, coins, pearls, loadout } = state.player;
  const inHandsRod = GEAR_BY_ID[loadout.rod];
  const [tab, setTab] = useState<ItemSlot | "boat" | "pass" | "food" | "market" | "pearls">(props.startTab ?? "rod");
  const slot: ItemSlot = tab === "boat" || tab === "pass" || tab === "food" || tab === "market" || tab === "pearls" ? "rod" : tab;
  const setSlot = setTab;
  const [kind, setKind] = useState<RodKind>(inHandsRod?.slot === "rod" ? inHandsRod.kind : "float");
  const inHandsLine = GEAR_BY_ID[loadout.line];
  const [fam, setFam] = useState<Fam>(inHandsLine?.slot === "line" && !inHandsLine.premium ? famOf(inHandsLine.look.type) : "mono");
  const [selId, setSelId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Gear | null>(null);
  const [ask, setAsk] = useState<BuyAsk | null>(null);
  // Открыли сразу на дальней вкладке (еда из шкалы тонуса): прокручиваем полоску вкладок к ней
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { tabsRef.current?.querySelector<HTMLElement>("button.on")?.scrollIntoView({ inline: "nearest", block: "nearest" }); }, []);

  const grouped = slot === "rod" || slot === "reel" || slot === "bait";
  // Жемчужная леска одна на все семейства: она на полке в каждой вкладке
  const items = GEAR.filter((g) => g.slot === slot && !(g.slot === "chum" && g.craftOnly) && (!grouped || kindOf(g) === kind) && (g.slot !== "line" || g.premium || famOf(g.look.type) === fam))
    .sort((a, b) => a.minLevel - b.minLevel);
  // Снасти за жемчуг стоят на отдельной подсвеченной полке над обычной линейкой
  const pearlItems = items.filter((g) => g.premium), coinItems = items.filter((g) => !g.premium);
  // Если ничего не выбрано, показываем лучшее из доступного по уровню
  // Подробности открываются по нажатию на карточку (или на акцию)
  const sel = selId ? GEAR_BY_ID[selId] ?? null : null;
  // Акция дня: одна снасть за жемчуг со скидкой, своя у каждого игрока (сервер считает так же)
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const deal = dailyDeal(state.player.id, level, now);
  const priceOf = (g: Gear) => (deal && deal.gear.id === g.id ? deal.price : g.price);
  const priceText = (g: Gear) => (priceOf(g) === 0 ? t("free") : money(priceOf(g), lang));
  const qty = (g: Gear) => state.inventory[g.id] ?? 0;

  const cta = (g: Gear) => {
    const have = qty(g) > 0, isBait = g.slot === "bait" || g.slot === "chum";
    const wallet = g.premium ? pearls : coins;
    // Леску и крючки докупают: пока надеты, кнопка предлагает купить ещё запас
    const more = isConsumable(g) && loadout[g.slot] === g.id;
    // Сломанное удилище чинится за полцены
    if (state.broken.includes(g.id)) {
      const fix = repairPrice(g);
      return coins < fix
        ? <span className="shop-cta locked">{t("notEnough")} {money(fix - coins, lang)}</span>
        : <button className="shop-cta" onClick={() => setAsk({ title: "repairQ", name: g.name[lang], art: <div className={`shop-art ${g.slot === "rod" ? "" : "square"}`}><GearArt gear={g} size={72} /></div>, price: fix, currency: "coins", ok: "confirmPay", onOk: () => run(() => api.repair(g.id)) })}>{t("repairFor")} {money(fix, lang)}</button>;
    }
    if (!isBait && !more && loadout[g.slot] === g.id) return <span className="shop-cta done">{t("equipped")}</span>;
    if (!isBait && !more && have) return <button className="shop-cta ghost" onClick={() => run(() => api.equip(g.id))}>{t("equip")}</button>;
    if (level < g.minLevel) return <span className="shop-cta locked">{t("needLevel")} {g.minLevel}</span>;
    if (wallet < priceOf(g)) return <span className="shop-cta locked">{t("notEnough")} {money(priceOf(g) - wallet, lang)}</span>;
    if (more) return <button className="shop-cta" onClick={() => setConfirm(g)}>{t("buyMore")} {money(priceOf(g), lang)}</button>;
    return <button className="shop-cta" onClick={() => setConfirm(g)}>{priceOf(g) === 0 ? `${t("buy")} · ${t("free")}` : `${t("buyFor")} ${money(priceOf(g), lang)}`}</button>;
  };
  /** Кнопка на карточке товара: цена с монетой или жемчужиной, либо состояние (в руках, взять, уровень) */
  const cardBtn = (g: Gear) => {
    const have = qty(g) > 0, isBait = g.slot === "bait" || g.slot === "chum";
    const more = isConsumable(g) && loadout[g.slot] === g.id;
    const stop = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f(); };
    if (state.broken.includes(g.id)) return <button className="good-btn dark" onClick={stop(() => setSelId(g.id))}>{t("shopRepair")}</button>;
    if (!isBait && !more && loadout[g.slot] === g.id) return <span className="good-btn on">{t("equipped")}</span>;
    if (!isBait && !more && have) return <button className="good-btn dark" onClick={stop(() => run(() => api.equip(g.id)))}>{t("equip")}</button>;
    if (level < g.minLevel) return <span className="good-btn off">{t("lvlShort")} {g.minLevel}</span>;
    const wallet = g.premium ? pearls : coins;
    const cur = <span className={`cur ${g.premium ? "pearl" : "coin"}`} />;
    if (wallet < priceOf(g)) return <span className="good-btn off">{cur}{priceText(g)}</span>;
    return <button className="good-btn" onClick={stop(() => setConfirm(g))}>{cur}{priceText(g)}</button>;
  };
  const card = (g: Gear) => (
    <div key={g.id} className={`good${level < g.minLevel ? " locked" : ""}${g.premium ? " pearl" : ""}`} role="button" tabIndex={0} onClick={() => setSelId(g.id)}>
      {g.role ? <i className={`good-tag pearl-role role-${g.role}`}>{t(`role_${g.role}` as MsgKey)}</i> : deal?.gear.id === g.id ? <i className="good-tag deal">−{deal.pct}%</i> : null}
      <div className={`good-art${g.slot === "rod" ? " rod" : ""}`}><GearArt gear={g} size={64} /></div>
      <b>{g.name[lang]}</b>
      <small>{g.slot === "bait" || g.slot === "chum" ? (qty(g) > 0 ? `${t("owned")} ${qty(g)}` : stats(g, t)) : stats(g, t)}</small>
      {cardBtn(g)}
    </div>
  );
  const left = deal ? Math.max(0, deal.until - now) : 0;
  const hms = `${String(Math.floor(left / 3_600_000)).padStart(2, "0")}:${String(Math.floor(left / 60_000) % 60).padStart(2, "0")}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`;
  const dealOwned = deal ? !isStackable(deal.gear) && qty(deal.gear) > 0 : false;

  return (
    <div className="shop">
      <div className="pg-head"><h2>{t("tabShop")}</h2>
        <span className="pg-wallets">
          <span className="pg-wallet"><span className="cur coin" />{short(state.player.coins, lang)}</span>
          <button className="pg-wallet" onClick={() => { setSlot("pearls"); setSelId(null); }}><span className="cur pearl" />{money(state.player.pearls, lang)}</button>
        </span>
      </div>
      {deal && (
        <div className="deal" onClick={() => setSelId(deal.gear.id)}>
          <span className="deal-timer"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>{t("dealTitle")} · {hms}</span>
          <h3>{deal.gear.name[lang]}</h3>
          <p><b>−{deal.pct}%</b> <s>{money(deal.gear.price, lang)}</s> · {stats(deal.gear, t)}</p>
          {dealOwned
            ? <span className="good-btn off">{t("dealOwned")}</span>
            : pearls < deal.price
            ? <button className="good-btn lime" onClick={(e) => { e.stopPropagation(); setSlot("pearls"); setSelId(null); }}><span className="cur pearl" />{money(deal.price, lang)} · {t("dealGetPearls")}</button>
            : <button className="good-btn lime" onClick={(e) => { e.stopPropagation(); setConfirm(deal.gear); }}><span className="cur pearl" />{money(deal.price, lang)} · {t("dealBuy")}</button>}
          <div className={`deal-art${deal.gear.slot === "rod" ? " rod" : ""}`}><GearArt gear={deal.gear} size={130} /></div>
        </div>
      )}
      <div className="cat-tiles" ref={tabsRef} role="tablist">
        {([...ITEM_SLOTS, "boat", "pass", "food", "market", "pearls"] as const).map((s) => <button key={s} role="tab" aria-selected={tab === s} className={tab === s ? "on" : ""} onClick={() => { setSlot(s); setSelId(null); }}><TileArt slot={s} /><span>{t(`slot_${s}` as MsgKey)}</span></button>)}
      </div>
      {tab === "pearls" ? <PearlShop {...props} /> : tab === "market" ? <MarketShop {...props} /> : tab === "boat" ? <BoatShop {...props} /> : tab === "pass" ? <PassShop {...props} /> : tab === "food" ? <FoodShop {...props} onAsk={setAsk} /> : <>
      {grouped && (
        <div className="shop-tabs sub">
          {KINDS.map((k) => <button key={k} className={kind === k ? "on" : ""} onClick={() => { setKind(k); setSelId(null); }}>{t(`kind_${k}` as MsgKey)}</button>)}
        </div>
      )}
      {slot === "line" && <>
        <div className="shop-tabs sub">
          {FAMS.map((f) => <button key={f} className={fam === f ? "on" : ""} onClick={() => { setFam(f); setSelId(null); }}>{t(`fam_${f}` as MsgKey)}</button>)}
        </div>
        <p className="tip fam-note">{t(`famNote_${fam}` as MsgKey)}</p>
      </>}

      {pearlItems.length > 0 && <>
        <div className="shop-sect"><span><span className="cur pearl" />{t("pearlShelf")}</span><small>{t(slot === "chum" ? "chumPearlNote" : "noBreak")}</small></div>
        <div className="goods">{pearlItems.map(card)}</div>
      </>}
      {coinItems.length > 0 && <>
        <div className="shop-sect"><span><span className="cur coin" />{t("shopCoinShelf")}</span></div>
        <div className="goods">{coinItems.map(card)}</div>
      </>}
      {slot === "line" && <p className="tip">{t("lineStrongNote")}</p>}
      {slot === "chum" && <p className="tip">{t("chumHere")} {t("chumReplace")}</p>}
      {slot !== "chum" && <p className="tip">{t("premiumSoon")}</p>}
      </>}

      {sel && !confirm && !ask && (
        <div className="shop-dim" onClick={() => setSelId(null)}>
          <article className={`shop-hero modal ${sel.premium ? "pearl" : ""}`} data-role={sel.role} onClick={(e) => e.stopPropagation()}>
            <div className={`shop-art ${sel.slot === "rod" ? "" : "square"}`}><GearArt gear={sel} size={sel.slot === "reel" ? 120 : 92} /></div>
            <h3>{sel.name[lang]}{sel.premium && <em className="pearl">{t("pearls")}</em>}{sel.role && <em className={`pearl-role role-${sel.role}`}>{t(`role_${sel.role}` as MsgKey)}</em>}</h3>
            <dl>
              {facts(sel, t).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              {sel.slot === "bait" && <div className="bites"><dt>{t("f_bites")}</dt><dd>{bitesList(sel, lang, state.trophies).join(", ")}</dd></div>}
              {sel.slot === "chum" && <div className="bites"><dt>{t("f_chumFish")}</dt><dd>{chumFish(sel, lang, state.trophies)}</dd></div>}
              {sel.slot === "chum" && <div><dt>{t("f_chumWhere")}</dt><dd>{chumWhere(sel, lang)}</dd></div>}
              <div><dt>{t("f_fromLevel")}</dt><dd>{sel.minLevel}</dd></div>
              {isStackable(sel) && qty(sel) > 0 && <div><dt>{t("f_have")}</dt><dd>{qty(sel)} {t("pcs")}</dd></div>}
              <div><dt>{t("price")}</dt><dd className={`shop-price ${sel.premium ? "pearl" : ""}`}>{deal?.gear.id === sel.id && <s className="was">{money(sel.price, lang)}</s>}{priceText(sel)}</dd></div>
            </dl>
            {cta(sel)}
            <button className="shop-cta ghost" onClick={() => setSelId(null)}>{t("cancel")}</button>
          </article>
        </div>
      )}
      {ask && <ConfirmBuy ask={ask} wallet={coins} lang={lang} t={t} onClose={() => setAsk(null)} />}
      {confirm && (() => {
        const wallet = confirm.premium ? pearls : coins;
        return (
          <div className="shop-dim" onClick={() => setConfirm(null)}>
            <div className="shop-confirm modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <h3>{t("buyQ")}</h3>
              <div className={`shop-art ${confirm.slot === "rod" ? "" : "square"}`}><GearArt gear={confirm} size={72} /></div>
              <b>{confirm.name[lang]}{packSize(confirm) > 1 ? ` · ${packSize(confirm)} ${t("pcs")}` : ""}</b>
              <dl>
                <div><dt>{t("price")}</dt><dd className={`shop-price ${confirm.premium ? "pearl" : ""}`}>{priceText(confirm)}</dd></div>
                <div><dt>{t(confirm.premium ? "pearlsLeft" : "coinsLeft")}</dt><dd>{money(wallet - priceOf(confirm), lang)}</dd></div>
              </dl>
              <div className="shop-confirm-btns">
                <button className="mini ghost" onClick={() => setConfirm(null)}>{t("cancel")}</button>
                <button className="mini" onClick={async () => { const g = confirm; setConfirm(null); setSelId(null); await run(() => api.buy(g.id)); }}>{t("buy")}</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/** Картинка плитки категории: самые нарядные снасти раздела крупно */
const TILE_IMG: Record<string, string> = {
  hook: "/gear/hook_carp_pro.png", bait: "/gear/bait_boilie.png", landing: "/gear/net_pearl.png", chum: "/gear/chum_lakeland.png",
  boat: "/gear/boat_motor.png", pass: "/gear/pass_crystal_palace.png"
};
const TILE_GEAR: Record<string, string> = { rod: "rod_nacre", reel: "", line: "line_fluoro" };
function TileArt({ slot }: { slot: string }) {
  if (TILE_IMG[slot]) return <img className="tile-art" src={TILE_IMG[slot]} alt="" draggable={false} />;
  if (slot in TILE_GEAR) {
    const g = GEAR_BY_ID[TILE_GEAR[slot]!] ?? GEAR.find((x) => x.slot === slot && x.premium) ?? GEAR.find((x) => x.slot === slot);
    return g ? <span className={`tile-art gear ${slot}`}><GearArt gear={g} size={52} /></span> : null;
  }
  if (slot === "food" && SNACKS[0]) return <span className="tile-art gear"><SnackArt snack={SNACKS[SNACKS.length > 3 ? 3 : 0]!} size={52} /></span>;
  if (slot === "pearls") return <span className="tile-art pearls"><span className="cur pearl" /><span className="cur pearl" /><span className="cur pearl" /></span>;
  return <span className="tile-art"><TabIcon slot={slot} /></span>;
}
