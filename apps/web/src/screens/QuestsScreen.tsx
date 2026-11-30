import { useMemo, useState } from "react";
import {
  BOAT_BY_ID, FISH_BY_ID, GEAR_BY_ID, LOCATION_BY_ID, QUESTS, REGIONS, questTarget, questVisible,
  type Lang, type MsgKey, type Quest, type QuestGoal
} from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { FishArt } from "../components/FishArt";
import { LocImg } from "../components/WorldMap";
import { PageHead } from "../components/PageHead";

/** Куда отправить игрока из задания: край и, если есть, водоём */
export interface MapGoal { region: string; loc?: string }

const money = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang === "ru" ? "ru-RU" : "en-US");

/** Название предмета награды или покупки: снасть или лодка */
function itemName(id: string, lang: Lang): string {
  return GEAR_BY_ID[id]?.name[lang] ?? BOAT_BY_ID[id]?.name[lang] ?? id;
}

/** Цель задания: глагол и уточнения (рыба, вес, редкость, снасть, место) без склонений */
export function goalParts(g: QuestGoal, lang: Lang, t: (k: MsgKey) => string): { verb: string; chips: string[] } {
  const chips: string[] = [];
  const where = (locs?: string[], region?: string) => {
    if (locs) chips.push(...locs.map((l) => LOCATION_BY_ID[l]?.name[lang] ?? l));
    else if (region) chips.push(REGIONS.find((r) => r.id === region)?.name[lang] ?? region);
  };
  if (g.kind === "catch" || g.kind === "weight") {
    if (g.fish) chips.push(...g.fish.map((f) => FISH_BY_ID[f]?.name[lang] ?? f));
    else if (!g.rarity) chips.push(t("q_anyFish"));
    if (g.rarity) chips.push(`${t(`rarity${g.rarity}` as MsgKey)}${g.rarity < 5 ? ` ${t("q_andUp")}` : ""}`);
    if (g.minKg) chips.push(`${t("q_from")} ${g.minKg} ${t("kg")}`);
    if (g.tackle) chips.push(t(`q_tackle_${g.tackle}` as MsgKey));
    where(g.loc, g.region);
  } else if (g.kind === "species") {
    where(g.loc ? [g.loc] : undefined, g.region);
  } else if (g.kind === "visit") {
    where([g.loc]);
  } else if (g.kind === "own") {
    chips.push(...g.items.map((id) => itemName(id, lang)));
  } else if (g.kind === "earn" || g.kind === "chum") {
    where(undefined, g.region);
  }
  return { verb: t(`g_${g.kind}` as MsgKey), chips };
}

/** «3 / 5», «12,4 / 100 кг», «1 200 / 5 000» */
function progressText(g: QuestGoal, p: number, lang: Lang, t: (k: MsgKey) => string): string {
  const target = questTarget(g);
  if (g.kind === "weight") return `${(Math.floor(p * 10) / 10).toLocaleString(lang === "ru" ? "ru-RU" : "en-US")} / ${money(target, lang)} ${t("kg")}`;
  return `${money(Math.floor(p), lang)} / ${money(target, lang)}`;
}

function Reward({ q, lang, t }: { q: Quest; lang: Lang; t: (k: MsgKey) => string }) {
  const r = q.reward;
  return (
    <span className="q-reward">
      {r.coins > 0 && <b className="q-coin">{money(r.coins, lang)}</b>}
      {r.pearls > 0 && <b className="q-pearl">{r.pearls}</b>}
      {Object.entries(r.items ?? {}).map(([id, n]) => <b key={id} className="q-item">{itemName(id, lang)}{n > 1 ? ` ×${n}` : ""}</b>)}
      {r.exclusive && <b className="q-item excl">{t("q_exclusive")}</b>}
    </span>
  );
}

/** Картинка задания: рыба цели, водоём или ничего */
function QuestArt({ q, known }: { q: Quest; known: Record<string, unknown> }) {
  const g = q.goal;
  const fish = (g.kind === "catch" || g.kind === "weight") && g.fish?.length === 1 ? g.fish[0]! : null;
  if (fish) return <FishArt id={fish} width={64} hidden={!known[fish]} />;
  const loc = q.loc ? LOCATION_BY_ID[q.loc] : undefined;
  if (loc) return <LocImg id={loc.art ?? loc.id} className="q-loc" small />;
  return <i className={`q-ico k-${g.kind}`} />;
}

export function QuestsScreen({ state, t, run, onGo, toPearls }: ScreenProps & { onGo: (goal: MapGoal) => void }) {
  const lang = state.player.lang;
  const level = state.player.level;
  const here = LOCATION_BY_ID[state.player.locationId]?.regionId ?? REGIONS[0]!.id;
  const claimed = useMemo(() => new Set(state.quests.claimed), [state.quests.claimed]);
  const visible = useMemo(() => QUESTS.filter((q) => questVisible(q, level)), [level]);
  const isDone = (q: Quest) => (state.quests.progress[q.id] ?? 0) >= questTarget(q.goal);
  /** Края, где есть видимые задания, по порядку карты; у каждого число готовых к награде */
  const regions = REGIONS.map((r) => {
    const qs = visible.filter((q) => q.region === r.id);
    return { r, qs, ready: qs.filter((q) => !claimed.has(q.id) && isDone(q)).length };
  }).filter((x) => x.qs.length > 0);
  const [regionId, setRegionId] = useState(() => (regions.some((x) => x.r.id === here) ? here : regions[0]?.r.id ?? here));
  const [openId, setOpenId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const cur = regions.find((x) => x.r.id === regionId);
  const active = (cur?.qs ?? []).filter((q) => !claimed.has(q.id))
    .sort((a, b) => Number(isDone(b)) - Number(isDone(a)) || a.level - b.level || a.tier - b.tier);
  const finished = (cur?.qs ?? []).filter((q) => claimed.has(q.id));
  // Сколько заданий края откроется дальше и с какого уровня ближайшее (содержание не показываем)
  const next = QUESTS.filter((q) => q.region === regionId && q.level > level && questVisible(q, 999)).sort((a, b) => a.level - b.level)[0];
  const open = openId ? QUESTS.find((q) => q.id === openId) : undefined;

  return (
    <div className="list quests">
      <PageHead title={t("questsTitle")} coins={state.player.coins} pearls={state.player.pearls} lang={lang} onPearls={toPearls} />
      {(() => {
        const c = questCounts(state);
        return (
          <div className="pg-stats">
            <div><small>{t("statDone")}</small><b>{claimed.size}</b></div>
            <div><small>{t("statReady")}</small><b className={c.ready ? "up" : ""}>{c.ready}</b></div>
            <div><small>{t("statActive")}</small><b>{c.active}</b></div>
          </div>
        );
      })()}
      <div className="segs q-regions">
        {regions.map(({ r, ready }) => (
          <button key={r.id} className={r.id === regionId ? "on" : ""} onClick={() => { setRegionId(r.id); setShowDone(false); }}>
            {r.name[lang]}{ready > 0 && <em>{ready}</em>}
          </button>
        ))}
      </div>

      <section className="q-list">
        {!active.length && <p className="q-empty">{t("q_none")}</p>}
        {active.map((q) => {
          const p = state.quests.progress[q.id] ?? 0;
          const done = p >= questTarget(q.goal);
          const { verb, chips } = goalParts(q.goal, lang, t);
          return (
            <div key={q.id} role="button" tabIndex={0} className={`q-row tier${q.tier} ${done ? "done" : ""}`} onClick={() => setOpenId(q.id)} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(q.id); }}>
              <QuestArt q={q} known={state.trophies} />
              <span className="q-body">
                <span className="q-title"><b>{q.title[lang]}</b><em className={`q-tier t${q.tier}`}>{t(`q_tier${q.tier}` as MsgKey)}</em></span>
                <small>{verb}{chips.length ? `: ${chips.join(" · ")}` : ""}</small>
                <span className="q-bar"><i style={{ width: `${Math.min(100, (p / questTarget(q.goal)) * 100)}%` }} /></span>
                <span className="q-foot">
                  <small>{done ? t("q_ready") : progressText(q.goal, p, lang, t)}</small>
                  <Reward q={q} lang={lang} t={t} />
                </span>
                {done && <button className="q-claimbtn" onClick={(e) => { e.stopPropagation(); void run(() => api.claimQuest(q.id)); }}>{t("q_claim")}</button>}
              </span>
            </div>
          );
        })}
        {next && <p className="q-next">{t("q_more")} {next.level}</p>}
      </section>

      {finished.length > 0 && (
        <section className="q-list">
          <button className="q-donehead" onClick={() => setShowDone(!showDone)}>{t("q_claimed")}: {finished.length} {showDone ? "▴" : "▾"}</button>
          {showDone && finished.map((q) => (
            <div key={q.id} className="q-row claimed"><span className="q-body"><span className="q-title"><b>{q.title[lang]}</b></span></span><span className="q-check">✓</span></div>
          ))}
        </section>
      )}

      {open && (() => {
        const p = state.quests.progress[open.id] ?? 0;
        const done = !claimed.has(open.id) && p >= questTarget(open.goal);
        const { verb, chips } = goalParts(open.goal, lang, t);
        const loc = open.loc ? LOCATION_BY_ID[open.loc] : undefined;
        const region = REGIONS.find((r) => r.id === open.region)!;
        return (
          <div className="shop-dim" onClick={() => setOpenId(null)}>
            <div className={`shop-confirm modal q-card tier${open.tier}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              {loc && <LocImg id={loc.art ?? loc.id} className="q-cardimg" posY={Math.round((loc.bgHorizon ?? 0.4) * 100)} />}
              <div className="q-cardhead">
                <em className={`q-tier t${open.tier}`}>{t(`q_tier${open.tier}` as MsgKey)}</em>
                <h3>{open.title[lang]}</h3>
              </div>
              <p className="q-goal">{verb}</p>
              {chips.length > 0 && <div className="q-chips">{chips.map((c) => <span key={c}>{c}</span>)}</div>}
              <dl>
                <div><dt>{t("q_where")}</dt><dd>{loc ? `${region.name[lang]} · ${loc.name[lang]}` : region.name[lang]}</dd></div>
                <div><dt>{t("q_progress")}</dt><dd>{claimed.has(open.id) ? t("q_claimed") : progressText(open.goal, p, lang, t)}</dd></div>
              </dl>
              <span className="q-bar thick"><i style={{ width: `${Math.min(100, (p / questTarget(open.goal)) * 100)}%` }} /></span>
              <div className="q-rewardbox"><small>{t("q_reward")}</small><Reward q={open} lang={lang} t={t} /></div>
              <div className="q-btns">
                {done && <button className="mini" onClick={async () => { const r = await run(() => api.claimQuest(open.id)); if (r) setOpenId(null); }}>{t("q_claim")}</button>}
                <button className="mini ghost" onClick={() => { setOpenId(null); onGo({ region: open.region, ...(loc ? { loc: loc.id } : {}) }); }}>
                  {t(loc ? "q_goLoc" : "q_goRegion")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/** Сколько видимых заданий выполнено и ждут награды, и сколько ещё в работе */
export function questCounts(state: ScreenProps["state"]): { ready: number; active: number } {
  const claimed = new Set(state.quests.claimed);
  const open = QUESTS.filter((q) => questVisible(q, state.player.level) && !claimed.has(q.id));
  const ready = open.filter((q) => (state.quests.progress[q.id] ?? 0) >= questTarget(q.goal)).length;
  return { ready, active: open.length - ready };
}

/** Кнопка заданий в колонке слева на экране рыбалки, под турнирами */
export function QuestChip({ state, t, onClick }: { state: ScreenProps["state"]; t: (k: MsgKey) => string; onClick: () => void }) {
  const { ready, active } = questCounts(state);
  return (
    <button className={`tchip quest-chip${ready ? " ready" : ""}`} onClick={onClick}>
      <span className="tchip-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h6m-6 4h3m1.5 3 1.5 1.5 3-3.5" />
        </svg>
        {ready > 0 && <b className="badge">{ready}</b>}
      </span>
      <span className="tchip-txt">
        <b>{t("questsTitle")}</b>
        <small>{ready > 0 ? <span className="q-readytxt">{t("q_rewardsReady")}: {ready}</span> : <span>{t("q_active")}: {active}</span>}</small>
      </span>
    </button>
  );
}
