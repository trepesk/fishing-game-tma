import { useState } from "react";
import { RODS, type Rod, type RodKind } from "@bite/shared";
import { RodStrip } from "../components/GearArt";

/**
 * Демо магазина удилищ в двух вариантах: открыть /?demo=shop. Данные игрока здесь условные,
 * покупка меняет только состояние страницы.
 */
const KINDS: { kind: RodKind; title: string }[] = [
  { kind: "float", title: "Поплавочные" }, { kind: "spin", title: "Спиннинги" }, { kind: "sea", title: "Морские" }
];
const LEVEL = 14;
const money = (n: number) => n.toLocaleString("ru-RU");
/** Полоска силы: веса растут в сотни раз, поэтому шкала логарифмическая */
const power = (r: Rod) => Math.round((Math.log(r.maxKg + 1) / Math.log(801)) * 100);

interface Wallet { coins: number; owned: string[]; inHands: string }
type Variant = "list" | "showcase";

export function ShopDemo() {
  return (
    <div className="rodsdemo">
      <header>
        <h1>Магазин удилищ: два варианта</h1>
        <p>Оба кликабельны. Условный игрок: уровень {LEVEL}, 3 000 монет, два удилища уже куплены.</p>
      </header>
      <div className="shop-grid">
        <Phone variant="list" title="1. Вкладки и карточки" note="Вкладки по видам, у каждого удилища своя кнопка «Купить». Подтверждение выезжает снизу." />
        <Phone variant="showcase" title="2. Витрина" note="Сверху крупно выбранное удилище с характеристиками и кнопкой, ниже лента всей линейки по уровням." />
      </div>
    </div>
  );
}

function Phone({ variant, title, note }: { variant: Variant; title: string; note: string }) {
  const [w, setW] = useState<Wallet>({ coins: 3000, owned: ["rod_hazel", "rod_glass"], inHands: "rod_glass" });
  const [kind, setKind] = useState<RodKind>("float");
  const [confirm, setConfirm] = useState<Rod | null>(null);
  const rods = RODS.filter((r) => r.kind === kind && !r.premium);
  const buy = (r: Rod) => { setW((x) => ({ coins: x.coins - r.price, owned: [...x.owned, r.id], inHands: r.id })); setConfirm(null); };
  const take = (r: Rod) => setW((x) => ({ ...x, inHands: r.id }));

  return (
    <figure className="shop-fig">
      <div className={`phone shop-${variant}`}>
        <div className="shop-top">
          <b>Удилища</b>
          <span className="pill coin">{money(w.coins)}</span>
        </div>
        <div className="shop-tabs">
          {KINDS.map((k) => <button key={k.kind} className={kind === k.kind ? "on" : ""} onClick={() => setKind(k.kind)}>{k.title}</button>)}
        </div>
        {variant === "list"
          ? <ListView rods={rods} w={w} onBuy={setConfirm} onTake={take} />
          : <Showcase key={kind} rods={rods} w={w} onBuy={setConfirm} onTake={take} />}
        {confirm && <Confirm rod={confirm} coins={w.coins} sheet={variant === "list"} onYes={() => buy(confirm)} onNo={() => setConfirm(null)} />}
      </div>
      <figcaption>{title}<small>{note}</small></figcaption>
    </figure>
  );
}

/** Что показать справа от удилища: в руках, взять, купить, не хватает монет или уровня */
function Action({ rod, w, onBuy, onTake, big }: { rod: Rod; w: Wallet; onBuy: (r: Rod) => void; onTake: (r: Rod) => void; big?: boolean }) {
  const cls = big ? "shop-cta" : "mini";
  if (w.inHands === rod.id) return <span className={big ? "shop-cta done" : "tagon"}>В руках</span>;
  if (w.owned.includes(rod.id)) return <button className={`${cls} ghost`} onClick={() => onTake(rod)}>Взять в руки</button>;
  if (LEVEL < rod.minLevel) return <span className={big ? "shop-cta locked" : "lock"}>Нужен уровень {rod.minLevel}</span>;
  if (w.coins < rod.price) return <span className={big ? "shop-cta locked" : "lock"}>Не хватает {money(rod.price - w.coins)}</span>;
  return <button className={cls} onClick={() => onBuy(rod)}>Купить{big ? ` за ${money(rod.price)}` : ""}</button>;
}

function ListView({ rods, w, onBuy, onTake }: { rods: Rod[]; w: Wallet; onBuy: (r: Rod) => void; onTake: (r: Rod) => void }) {
  return (
    <div className="shop-scroll">
      {rods.map((r) => {
        const locked = LEVEL < r.minLevel;
        return (
          <article className={`shop-card ${locked ? "locked" : ""} ${w.inHands === r.id ? "on" : ""}`} key={r.id}>
            <RodStrip look={r.look} />
            <div className="shop-card-row">
              <div>
                <b>{r.name.ru}</b>
                <small>до {r.maxKg} кг · уровень {r.minLevel}</small>
              </div>
              <div className="shop-card-buy">
                {!w.owned.includes(r.id) && <span className="shop-price">{r.price === 0 ? "Бесплатно" : money(r.price)}</span>}
                <Action rod={r} w={w} onBuy={onBuy} onTake={onTake} />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Showcase({ rods, w, onBuy, onTake }: { rods: Rod[]; w: Wallet; onBuy: (r: Rod) => void; onTake: (r: Rod) => void }) {
  // Сразу показываем лучшее из доступного по уровню
  const start = [...rods].reverse().find((r) => LEVEL >= r.minLevel) ?? rods[0]!;
  const [selId, setSelId] = useState(start.id);
  const sel = rods.find((r) => r.id === selId) ?? rods[0]!;
  return (
    <div className="shop-scroll">
      <article className="shop-hero">
        <RodStrip look={sel.look} />
        <h3>{sel.name.ru}</h3>
        <dl>
          <div><dt>Выдержит рыбу</dt><dd>до {sel.maxKg} кг</dd></div>
          <div className="shop-bar"><i style={{ width: `${power(sel)}%` }} /></div>
          <div><dt>Доступно с уровня</dt><dd>{sel.minLevel}</dd></div>
          <div><dt>Цена</dt><dd className="shop-price">{sel.price === 0 ? "Бесплатно" : money(sel.price)}</dd></div>
        </dl>
        <Action rod={sel} w={w} onBuy={onBuy} onTake={onTake} big />
      </article>
      <div className="shop-ladder">
        {rods.map((r) => {
          const locked = LEVEL < r.minLevel, owned = w.owned.includes(r.id);
          return (
            <button key={r.id} className={`shop-step ${sel.id === r.id ? "sel" : ""} ${locked ? "locked" : ""}`} onClick={() => setSelId(r.id)}>
              <RodStrip look={r.look} />
              <span>{r.name.ru}</span>
              <small>{owned ? (w.inHands === r.id ? "В руках" : "Куплено") : locked ? `Уровень ${r.minLevel}` : money(r.price)}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Confirm({ rod, coins, sheet, onYes, onNo }: { rod: Rod; coins: number; sheet: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div className="shop-dim" onClick={onNo}>
      <div className={`shop-confirm ${sheet ? "sheet" : "modal"}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Купить удилище?</h3>
        <RodStrip look={rod.look} />
        <b>{rod.name.ru}</b>
        <dl>
          <div><dt>Цена</dt><dd className="shop-price">{money(rod.price)}</dd></div>
          <div><dt>Останется монет</dt><dd>{money(coins - rod.price)}</dd></div>
        </dl>
        <div className="shop-confirm-btns">
          <button className="mini ghost" onClick={onNo}>Отмена</button>
          <button className="mini" onClick={onYes}>Купить за {money(rod.price)}</button>
        </div>
      </div>
    </div>
  );
}
