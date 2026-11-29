import { FISH_BY_ID, LOCATION_BY_ID, REGIONS, t as tr, type MsgKey } from "@bite/shared";
import type { ReactNode } from "react";
import { Icon, type IconName } from "../components/Icon";

/**
 * Демо загрузок: /?demo=loading&s=splash|shop|bag|fish&theme=light|dark
 * Экран запуска, скелетоны меню и загрузка локации на рыбалке. Данные ненастоящие.
 */
const T = (k: MsgKey) => tr("ru", k);
const TABS: [IconName, MsgKey][] = [["fish", "tabFish"], ["keepnet", "tabKeepnet"], ["bag", "tabBag"], ["shop", "tabShop"], ["cup", "tabCup"], ["profile", "tabProfile"]];

/** Экран запуска: поплавок качается на воде, под ним полоска загрузки и совет */
export function Splash({ progress, step, tip }: { progress: number; step: string; tip: string }) {
  return (
    <div className="splash2">
      <div className="splash2-scene" aria-hidden="true">
        <div className="splash2-float">
          <svg viewBox="0 0 40 120" width="48" height="144">
            <line x1="20" y1="0" x2="20" y2="22" stroke="currentColor" strokeWidth="1.2" opacity=".5" />
            <path d="M20 22c6 10 9 22 9 32 0 8-4 13-9 13s-9-5-9-13c0-10 3-22 9-32Z" fill="#ff5a4d" />
            <path d="M11 54c0 8 4 13 9 13s9-5 9-13Z" fill="#fff" />
            <rect x="19" y="67" width="2" height="16" rx="1" fill="#2b2b2b" />
          </svg>
        </div>
        <i className="splash2-ring" /><i className="splash2-ring r2" /><i className="splash2-ring r3" />
        <svg className="splash2-water" viewBox="0 0 800 60" preserveAspectRatio="none"><path d="M0 20 Q50 8 100 20 T200 20 T300 20 T400 20 T500 20 T600 20 T700 20 T800 20 V60 H0Z" /></svg>
      </div>
      <h1>{T("appName")}</h1>
      <div className="splash2-bar"><i style={{ width: `${progress}%` }} /></div>
      <p className="splash2-step">{step} · {progress}%</p>
      <p className="splash2-tip"><b>Совет</b>{tip}</p>
    </div>
  );
}

/** Каркас приложения: верхняя полоса и меню, как в игре */
function Shell({ tab, top = true, children }: { tab: string; top?: boolean; children: ReactNode }) {
  return (
    <div className="app" data-tab={tab}>
      <header className="top">
        {top ? <>
          <span className="pill">{T("level")} 18</span>
          <span className="xpbar"><i style={{ width: "62%" }} /></span>
          <span className="pill coin">12 480</span>
          <span className="pill pearl">35</span>
        </> : <>
          <span className="sk" style={{ width: 82, height: 26, borderRadius: 999 }} />
          <span className="xpbar" />
          <span className="sk" style={{ width: 70, height: 26, borderRadius: 999 }} />
          <span className="sk" style={{ width: 50, height: 26, borderRadius: 999 }} />
        </>}
      </header>
      <main className="screen">{children}</main>
      <nav className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? "on" : ""}><span className="ico"><Icon name={id} /></span>{T(label)}</button>
        ))}
      </nav>
    </div>
  );
}

const Sk = ({ w, h, r, style }: { w?: number | string; h: number; r?: number; style?: React.CSSProperties }) =>
  <span className="sk" style={{ width: w ?? "100%", height: h, borderRadius: r, ...style }} />;

/** Скелетон магазина: вкладки, крупная карточка снасти, сетка линейки */
export function ShopSkeleton() {
  return (
    <div className="shop sk-wrap">
      <div className="shop-tabs six">{["Удилище", "Катушка", "Леска", "Крючок", "Наживка", "Лодки"].map((x, i) => <button key={x} className={i === 0 ? "on" : ""}>{x}</button>)}</div>
      <div className="shop-tabs sub"><button className="on">Поплавочные</button><button>Спиннинги</button><button>Морские</button></div>
      <article className="shop-hero">
        <Sk h={46} r={14} />
        <Sk w="62%" h={22} r={8} style={{ marginTop: 4 }} />
        <div className="sk-rows">{[0, 1, 2].map((i) => <div key={i}><Sk w={`${34 + i * 8}%`} h={13} /><Sk w={44} h={13} /></div>)}</div>
        <Sk h={52} r={999} />
      </article>
      <div className="shop-ladder">
        {[0, 1, 2, 3].map((i) => (
          <div className="shop-step" key={i}><Sk h={20} r={8} /><Sk w="80%" h={13} /><Sk w="40%" h={11} /></div>
        ))}
      </div>
    </div>
  );
}

/** Скелетон рюкзака: вкладки снастей и строки с картинкой, названием и кнопкой */
export function BagSkeleton() {
  return (
    <div className="list bag sk-wrap">
      <div className="shop-tabs bag-tabs">{["Удилище", "Катушка", "Леска", "Крючок", "Наживка"].map((x, i) => <button key={x} className={i === 4 ? "on" : ""}>{x}<i>·</i></button>)}</div>
      <section>
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="row" key={i}>
            <Sk w={44} h={44} r={16} />
            <span className="grow sk-lines"><Sk w={`${48 + (i % 3) * 12}%`} h={14} /><Sk w={`${70 - (i % 2) * 18}%`} h={11} /></span>
            <Sk w={64} h={32} r={999} />
          </div>
        ))}
      </section>
    </div>
  );
}

/** Загрузка локации на рыбалке: размытая миниатюра сразу, по центру стеклянная карточка с названием и полоской */
export function LocationLoading({ id, progress }: { id: string; progress: number }) {
  const loc = LOCATION_BY_ID[id]!;
  const region = REGIONS.find((r) => r.id === loc.regionId);
  const fish = [...loc.spawns].sort((a, b) => b.weight - a.weight).slice(0, 4).map((s) => FISH_BY_ID[s.fishId]?.name.ru).filter(Boolean);
  return (
    <div className="fishing">
      <div className="locload-bg" style={{ backgroundImage: `url(/locations/${loc.art ?? loc.id}.thumb.jpg)`, backgroundPositionY: `${Math.round((loc.bgHorizon ?? 0.4) * 100)}%` }} />
      <div className="locload-card">
        <small>{region?.name.ru}</small>
        <h2>{loc.name.ru}</h2>
        <p>Здесь клюёт: {fish.join(", ")}</p>
        <div className="locload-bar"><i style={{ width: `${progress}%` }} /></div>
        <span>Загружаем локацию · {progress}%</span>
      </div>
      <div className="overlay">
        <p className="hint">&nbsp;</p>
        <button className="big" disabled>Загрузка…</button>
      </div>
    </div>
  );
}

export function LoadingDemo() {
  const s = new URLSearchParams(location.search).get("s") ?? "splash";
  if (s === "splash") return <Splash progress={64} step="Готовим снасти" tip="Подсекайте, когда поплавок уходит под воду, а не когда он только дрогнул." />;
  if (s === "shop") return <Shell tab="shop"><ShopSkeleton /></Shell>;
  if (s === "bag") return <Shell tab="bag"><BagSkeleton /></Shell>;
  if (s === "boot") return <Shell tab="bag" top={false}><BagSkeleton /></Shell>;
  return <Shell tab="fish"><LocationLoading id={new URLSearchParams(location.search).get("loc") ?? "reed_pond"} progress={58} /></Shell>;
}
