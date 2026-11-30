import { useState } from "react";
import { BUILD, BUILDINGS, BUILDING_BY_ID, MATERIAL_BY_ID, REGIONS, buildingIncome, buildingLevelReq, shiftDone, upgradeCost, type Building, type MsgKey } from "@bite/shared";
import { api, type GameState } from "../api";
import type { ScreenProps } from "../App";
import { MatIcon } from "../components/MatIcon";
import { PageHead } from "../components/PageHead";

type Row = GameState["buildings"]["list"][number];

/**
 * Экран построек. Сверху: сколько накопилось и кнопка «Забрать».
 * Карточка своей постройки отвечает на два вопроса: сколько она приносит и что сделать сегодня (смена).
 * Улучшение спрятано в раскрывающуюся панель, чтобы не мешать.
 */
export function BuildScreen(props: ScreenProps) {
  const { state, t, run } = props;
  const { lang } = state.player;
  const bs = state.buildings;
  const num = useNum(lang);
  const pending = bs.list.reduce((s, b) => s + b.pending, 0);
  const owned = (id: string) => bs.list.filter((b) => b.buildingId === id).length;
  const catalog = BUILDINGS.filter((b) => owned(b.id) < b.limit);
  return (
    <div className="list build">
      <PageHead title={t("tabBuild")} coins={state.player.coins} pearls={state.player.pearls} lang={lang} onPearls={props.toPearls} />
      <section className="bank">
        <div className="bank-top">
          <span className="grow">
            <small>{t("buildPending")}</small>
            <b className="bank-big"><span className="cur pearl" />{num(Math.floor(pending * 10) / 10)}</b>
          </span>
          <button className="bank-btn" disabled={pending < 1} onClick={() => run(() => api.collect())}>{t("buildCollect")}</button>
        </div>
        <div className="bank-k" title={t("buildKTip")}>
          <div><span>{t("buildK")}</span><b className={bs.k < 1 ? "low" : ""}>{Math.round(bs.k * 100)}%</b></div>
          <i><b style={{ width: `${Math.min(100, bs.k * 100)}%` }} /></i>
        </div>
        {bs.list.length > 0 && (
          <div className="bank-row"><span>{t("buildIncome")}</span><b><span className="cur pearl" />+{num(bs.list.reduce((s, r) => { const b = BUILDING_BY_ID[r.buildingId]; return s + (b ? buildingIncome(b, r.level) : 0); }, 0))}</b></div>
        )}
        <p>{t("buildTip")}</p>
      </section>

      {bs.list.length > 0 && (
        <>
          <h3 className="sect">{t("buildMine")}</h3>
          <section className="bcards">
            {bs.list.map((row) => <MyBuilding key={row.id} row={row} {...props} />)}
          </section>
        </>
      )}

      <h3 className="sect">{t("buildCatalog")}</h3>
      {!bs.open.pearls && <p className="tip warn">{t("buildClosed")}</p>}
      <section className="bcards">
        {catalog.map((b) => <NewBuilding key={b.id} b={b} have={owned(b.id)} {...props} />)}
      </section>
    </div>
  );
}

function useNum(lang: "ru" | "en") {
  return (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", { maximumFractionDigits: 1 });
}

function Price({ b, n, lang }: { b: Building; n: number; lang: "ru" | "en" }) {
  return <span className={b.currency === "pearls" ? "b-pearl" : "b-coin"}>{useNum(lang)(n)}</span>;
}

/** Смена на сегодня: полоска прогресса и что именно наловить */
function Shift({ b, today, t, lang }: { b: Building; today: GameState["buildings"]["today"]; t: ScreenProps["t"]; lang: "ru" | "en" }) {
  const num = useNum(lang);
  const have = today[b.shift.kind];
  const done = shiftDone(b, today);
  return (
    <div className={`bshift ${done ? "done" : ""}`}>
      <i style={{ width: `${Math.min(100, (have / b.shift.n) * 100)}%` }} />
      <span>{done ? `✓ ${t("buildShiftDone")}` : `${t("buildShiftToday")}: ${t(`shift_${b.shift.kind}` as MsgKey).toLowerCase()} ${num(Math.min(have, b.shift.n))} / ${b.shift.n}`}</span>
    </div>
  );
}

function MyBuilding({ row, state, t, run }: ScreenProps & { row: Row }) {
  const [open, setOpen] = useState(false);
  const { lang, level, pearls, coins } = state.player;
  const num = useNum(lang);
  const b = BUILDING_BY_ID[row.buildingId];
  if (!b) return null;
  const income = buildingIncome(b, row.level);
  const maxed = row.level >= BUILD.maxLevel;
  const next = row.level + 1;
  const cost = maxed ? null : upgradeCost(b, next);
  const req = maxed ? 0 : buildingLevelReq(b, next);
  const wallet = b.currency === "pearls" ? pearls : coins;
  const missing = cost ? Object.entries(cost.needs).filter(([m, n]) => (state.inventory[m] ?? 0) < n) : [];
  const can = !!cost && level >= req && !missing.length && wallet >= cost.price;
  return (
    <article className="bcard">
      <div className="bcard-top">
        <BuildingArt b={b} level={row.level} />
        <div className="bcard-name">
          <b>{b.name[lang]}</b>
          <small>{t("buildLvl")} {row.level} / {BUILD.maxLevel}</small>
        </div>
        <div className="bcard-income">
          <b className="b-pearl">+{num(income)}</b>
          <small>{t("buildPerDay")}</small>
        </div>
      </div>
      <Shift b={b} today={state.buildings.today} t={t} lang={lang} />
      {!maxed && (
        <button className={`bcard-more ${open ? "on" : ""}`} onClick={() => setOpen(!open)}>
          {t("buildUpgrade")} {t("buildLvl")} {next}: +{num(buildingIncome(b, next))} {t("buildPerDay")}
          <span className="chev">{open ? "▴" : "▾"}</span>
        </button>
      )}
      {maxed && <div className="bcard-maxed">{t("buildMaxed")}</div>}
      {open && cost && (
        <div className="bcard-up">
          <small>{t("buildNeed")}</small>
          <div className="bneeds">
            <span className={wallet >= cost.price ? "have" : "miss"}><Price b={b} n={cost.price} lang={lang} /></span>
            {Object.entries(cost.needs).map(([m, n]) => (
              <span key={m} className={(state.inventory[m] ?? 0) >= n ? "have" : "miss"}>
                <MatIcon id={m} size={16} />{MATERIAL_BY_ID[m]?.name[lang]} {state.inventory[m] ?? 0}/{n}
              </span>
            ))}
            <span className={level >= req ? "have" : "miss"}>{t("buildFromLevel")} {req}</span>
          </div>
          <button className="mini wide" disabled={!can} onClick={() => run(() => api.upgradeBuilding(row.id))}>{t("buildUpgrade")}</button>
        </div>
      )}
    </article>
  );
}

function NewBuilding({ b, have, state, t, run }: ScreenProps & { b: Building; have: number }) {
  const { lang, level, pearls, coins } = state.player;
  const num = useNum(lang);
  const locked = level < b.minLevel;
  const wallet = b.currency === "pearls" ? pearls : coins;
  const open = state.buildings.open[b.currency];
  const region = REGIONS.find((r) => r.id === b.regionId)?.name[lang] ?? "";
  return (
    <article className={`bcard ${locked ? "misfit" : ""}`}>
      <div className="bcard-top">
        <BuildingArt b={b} level={1} />
        <div className="bcard-name">
          <b>{b.name[lang]}</b>
          <small>{region}{have ? ` · ${t("buildOwned")} ${have}/${b.limit}` : b.limit > 1 ? ` · ${t("buildLimit")} ${b.limit}` : ""}</small>
        </div>
        <div className="bcard-income">
          <b className="b-pearl">+{num(b.income)}</b>
          <small>{t("buildPerDay")}</small>
        </div>
      </div>
      <p className="bcard-about">{b.about[lang]}</p>
      <ul className="bfacts">
        <li><span>{t("buildShiftEveryDay")}</span><b>{t(`shift_${b.shift.kind}` as MsgKey).toLowerCase()} {b.shift.n}</b></li>
        {b.currency === "pearls" && <li><span>{t("buildPayback")}</span><b>~{Math.round(b.price / b.income)} {t("buildDays")}</b></li>}
      </ul>
      {locked
        ? <div className="bcard-lock">{t("buildFromLevel")} {b.minLevel}</div>
        : <button className={`mini wide ${b.currency === "pearls" ? "pearl" : ""}`} disabled={!open || wallet < b.price} onClick={() => run(() => api.build(b.id))}>
            {t("buildBuy")} <Price b={b} n={b.price} lang={lang} />
          </button>}
    </article>
  );
}

/** Картинка постройки: домик в цвете края, с каждым уровнем выше и с флажком */
function BuildingArt({ b, level }: { b: Building; level: number }) {
  const floors = Math.min(BUILD.maxLevel, level);
  const h = 10 + floors * 3;
  const top = 34 - h;
  return (
    <svg className="buildart" width="48" height="48" viewBox="0 0 40 40" aria-hidden>
      <rect x="2" y="34" width="36" height="3" rx="1.5" fill="rgba(0,0,0,.25)" />
      <rect x="9" y={top} width="22" height={h} rx="1.5" fill={b.tint} stroke="rgba(0,0,0,.3)" strokeWidth="1" />
      <path d={`M6 ${top + 1} 20 ${top - 8} 34 ${top + 1}z`} fill="rgba(0,0,0,.35)" />
      {Array.from({ length: floors }, (_, i) => (
        <g key={i} fill="rgba(255,255,255,.75)">
          <rect x="13" y={top + 3 + i * 3} width="3" height="2" />
          <rect x="24" y={top + 3 + i * 3} width="3" height="2" />
        </g>
      ))}
      <rect x="18" y="28" width="4" height="6" fill="rgba(0,0,0,.4)" />
      <path d={`M20 ${top - 8}v-6l5 2-5 2`} stroke="#fff" strokeWidth="1" fill={b.currency === "pearls" ? "#b9c7ff" : "#f0b429"} />
    </svg>
  );
}
