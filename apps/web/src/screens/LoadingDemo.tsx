import { LOCATION_BY_ID, t as tr, type MsgKey } from "@bite/shared";
import { LocationLoading, Sk, Splash } from "../components/Loading";
import type { ReactNode } from "react";
import { Icon, type IconName } from "../components/Icon";

/**
 * Демо загрузок: /?demo=loading&s=splash|shop|bag|fish&theme=light|dark
 * Экран запуска, скелетоны меню и загрузка локации на рыбалке. Данные ненастоящие, проценты застывшие.
 */
const T = (k: MsgKey) => tr("ru", k);
const TABS: [IconName, MsgKey][] = [["fish", "tabFish"], ["keepnet", "tabKeepnet"], ["bag", "tabBag"], ["shop", "tabShop"], ["cup", "tabCup"], ["profile", "tabProfile"]];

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

export function LoadingDemo() {
  const s = new URLSearchParams(location.search).get("s") ?? "splash";
  if (s === "splash") return <Splash title={T("appName")} tagline={T("splashTag")} tipIndex={0} progress={64} step={T("loadLocation")} tipLabel={T("tipLabel")} tip={T("tip1")} />;
  if (s === "shop") return <Shell tab="shop"><ShopSkeleton /></Shell>;
  if (s === "bag") return <Shell tab="bag"><BagSkeleton /></Shell>;
  if (s === "boot") return <Shell tab="bag" top={false}><BagSkeleton /></Shell>;
  const loc = LOCATION_BY_ID[new URLSearchParams(location.search).get("loc") ?? "reed_pond"]!;
  return (
    <Shell tab="fish">
      <div className="fishing">
        <LocationLoading loc={loc} lang="ru" progress={58} t={T} bg />
        <div className="overlay"><p className="hint">&nbsp;</p><button className="big" disabled>{T("loadingShort")}</button></div>
      </div>
    </Shell>
  );
}
