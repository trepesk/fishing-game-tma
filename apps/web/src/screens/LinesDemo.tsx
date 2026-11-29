import { LINES as DEMO_LINES, type Line as DemoLine, type LineType } from "@bite/shared";
import { LineCanvas } from "../components/GearArt";
import { PearlCard, PearlShelf } from "../components/PearlCard";

const FAMILIES: { types: LineType[]; title: string; note: string }[] = [
  { types: ["mono"], title: "Монолеска", note: "Дешёвая и простая, для старта и поплавка. Средняя заметность." },
  { types: ["fluoro"], title: "Флюорокарбон", note: "Почти невидим в воде: осторожная и редкая рыба клюёт охотнее и быстрее. Но слабее шнура того же уровня." },
  { types: ["braid"], title: "Плетёный шнур", note: "Самый прочный на своём уровне, но рыба замечает его чаще." },
  { types: ["sea", "cable"], title: "Морские шнуры и тросы", note: "Для крупной морской рыбы: сотни килограммов на разрыв." }
];
const price = (g: DemoLine) => (g.price === 0 ? "бесплатно" : `${g.price.toLocaleString("ru-RU")} ${g.premium ? "жемчуга" : "монет"}`);
const kg = (g: DemoLine) => (g.breakKg >= 10000 ? "не рвётся" : `${g.breakKg} кг`);
const vis = (g: DemoLine) => `заметность ${Math.round(g.visibility * 100)}%`;

/** Все лески, как они выглядят в магазине и крупно: открыть /?demo=lines */
export function LinesDemo() {
  const coin = DEMO_LINES.filter((g) => !g.premium);
  const pearls = DEMO_LINES.filter((g) => g.premium);
  return (
    <div className="rodsdemo">
      <header>
        <h1>Лески: {DEMO_LINES.length}</h1>
        <p>{coin.length} за монеты и {pearls.length} за жемчуг. Подходят на любое удилище. Нарисованы кодом, как катушки.</p>
      </header>
      <section className="demo-kind">
        <h2>За жемчуг</h2>
        <PearlShelf>
          {pearls.map((g) => (
            <PearlCard key={g.id} role={g.role!} name={g.name.ru} en={g.name.en} level={g.minLevel} price={g.price}
              stats={`не рвётся · не кончается · ${vis(g)}`} art={<LineCanvas look={g.look} size={96} />} />
          ))}
        </PearlShelf>
      </section>
      {FAMILIES.map(({ types, title, note }) => {
        const lines = coin.filter((g) => types.includes(g.look.type)).sort((a, b) => a.minLevel - b.minLevel);
        return (
          <section className="demo-kind" key={title}>
            <h2>{title} · {lines.length}</h2>
            <p className="demo-note">{note}</p>
            <div className="list demo-list">
              <section>
                {lines.map((g) => (
                  <div className="row demo-row reel-row" key={g.id}>
                    <span className="gearart reel-icon"><LineCanvas look={g.look} size={64} /></span>
                    <span className="grow">
                      <b>{g.name.ru}</b>
                      <small className="demo-en">{g.name.en}</small>
                      <small>уровень {g.minLevel} · на разрыв {kg(g)} · {vis(g)}</small>
                    </span>
                    <span className="demo-price">{price(g)}</span>
                  </div>
                ))}
              </section>
            </div>
            <div className="reel-grid">
              {lines.map((g) => (
                <figure key={g.id}>
                  <LineCanvas look={g.look} size={150} />
                  <figcaption>{g.name.ru}<small>уровень {g.minLevel} · класс {g.look.tier}</small></figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
