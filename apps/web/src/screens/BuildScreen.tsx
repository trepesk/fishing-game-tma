import { BUILD, BUILDINGS, BUILDING_BY_ID, MATERIAL_BY_ID, REGIONS, buildingIncome, buildingLevelReq, shiftDone, upgradeCost, type Building, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { MatIcon } from "../components/MatIcon";

/** Экран построек: свои постройки со сменой и накопленным жемчугом, ниже то, что можно построить */
export function BuildScreen({ state, t, run }: ScreenProps) {
  const { lang, level, pearls, coins } = state.player;
  const bs = state.buildings;
  const num = (n: number) => n.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", { maximumFractionDigits: 1 });
  const region = (id: string) => REGIONS.find((r) => r.id === id)?.name[lang] ?? "";
  const pending = bs.list.reduce((s, b) => s + b.pending, 0);
  const owned = (id: string) => bs.list.filter((b) => b.buildingId === id).length;
  const wallet = (b: Building) => (b.currency === "pearls" ? pearls : coins);
  const price = (b: Building, n: number) => <span className={b.currency === "pearls" ? "pearl-price" : "coin-price"}>{num(n)}</span>;
  const shiftText = (b: Building) => {
    const have = bs.today[b.shift.kind];
    return `${t(`shift_${b.shift.kind}` as MsgKey)} ${num(Math.min(have, b.shift.n))}/${b.shift.n}`;
  };
  const catalog = BUILDINGS.filter((b) => owned(b.id) < b.limit);
  const closed = !bs.open.pearls;
  return (
    <div className="list build">
      <section className="build-head">
        <div className="build-k" title={t("buildKTip")}>
          <small>{t("buildK")}</small>
          <b className={bs.k < 1 ? "low" : ""}>{Math.round(bs.k * 100)}%</b>
        </div>
        <div className="build-pending">
          <small>{t("buildPending")}</small>
          <b className="pearl-price">{num(Math.floor(pending * 10) / 10)}</b>
        </div>
        <button className="mini pearl" disabled={pending < 1} onClick={() => run(() => api.collect())}>{t("buildCollect")}</button>
      </section>
      <p className="tip">{t("buildTip")}</p>

      {bs.list.length > 0 && <h3 className="sect">{t("buildMine")}</h3>}
      {bs.list.length > 0 && (
        <section>
          {bs.list.map((row) => {
            const b = BUILDING_BY_ID[row.buildingId];
            if (!b) return null;
            const done = shiftDone(b, bs.today);
            const next = row.level + 1;
            const maxed = row.level >= BUILD.maxLevel;
            const cost = maxed ? null : upgradeCost(b, next);
            const req = maxed ? 0 : buildingLevelReq(b, next);
            const matsOk = !!cost && Object.entries(cost.needs).every(([m, n]) => (state.inventory[m] ?? 0) >= n);
            const can = !!cost && level >= req && matsOk && wallet(b) >= cost.price;
            return (
              <div className="row building mine" key={row.id}>
                <BuildingArt b={b} level={row.level} />
                <span className="grow">
                  <b>{b.name[lang]} <em>{t("buildLvl")} {row.level}</em></b>
                  <small>+{num(buildingIncome(b, row.level))} {t("buildPerDay")} · {t("buildPending")} {num(row.pending)}</small>
                  <small className={`shift ${done ? "done" : ""}`}>
                    <i style={{ width: `${Math.min(100, (bs.today[b.shift.kind] / b.shift.n) * 100)}%` }} />
                    <span>{done ? `✓ ${t("buildShiftDone")}` : shiftText(b)}</span>
                  </small>
                  {cost && (
                    <small className="needs">
                      {Object.entries(cost.needs).map(([m, n]) => (
                        <span key={m} className={(state.inventory[m] ?? 0) >= n ? "have" : "miss"}><MatIcon id={m} size={14} />{MATERIAL_BY_ID[m]?.name[lang]} {state.inventory[m] ?? 0}/{n}</span>
                      ))}
                    </small>
                  )}
                </span>
                <span className="acts">
                  {maxed
                    ? <span className="tagon">{t("buildMaxed")}</span>
                    : level < req
                    ? <span className="lock">{t("buildFromLevel")} {req}</span>
                    : <button className="mini" disabled={!can} onClick={() => run(() => api.upgradeBuilding(row.id))}>{t("buildUpgrade")} {price(b, cost!.price)}</button>}
                </span>
              </div>
            );
          })}
        </section>
      )}

      <h3 className="sect">{t("buildCatalog")}</h3>
      {closed && <p className="tip warn">{t("buildClosed")}</p>}
      <section>
        {catalog.map((b) => {
          const locked = level < b.minLevel;
          const open = bs.open[b.currency];
          return (
            <div className={`row building ${locked ? "misfit" : ""}`} key={b.id}>
              <BuildingArt b={b} level={1} />
              <span className="grow">
                <b>{b.name[lang]}</b>
                <small>{b.about[lang]}</small>
                <small>{region(b.regionId)} · +{num(b.income)} {t("buildPerDay")}{b.currency === "pearls" ? ` · ${t("buildPayback")} ${Math.round(b.price / b.income)} ${t("buildDays")}` : ""}</small>
                <small>{t(`shift_${b.shift.kind}` as MsgKey)}: {b.shift.n} · {t("buildLimit")} {b.limit}{owned(b.id) ? `, ${t("buildOwned")} ${owned(b.id)}` : ""}</small>
              </span>
              <span className="acts">
                {locked
                  ? <span className="lock">{t("buildFromLevel")} {b.minLevel}</span>
                  : <button className={`mini ${b.currency === "pearls" ? "pearl" : ""}`} disabled={!open || wallet(b) < b.price} onClick={() => run(() => api.build(b.id))}>{t("buildBuy")} {price(b, b.price)}</button>}
              </span>
            </div>
          );
        })}
      </section>
    </div>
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
