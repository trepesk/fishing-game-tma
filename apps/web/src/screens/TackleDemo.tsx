import { useEffect, useRef } from "react";
import type { BaitLook, HookLook, PearlRole } from "@bite/shared";
import { PearlCard, PearlShelf } from "../components/PearlCard";
import { renderBait, renderHook } from "../tackleArt";

/**
 * Демо крючков, наживок и приманок: открыть /?demo=tackle.
 * Пока только вид и состав. Цены, уровни и какую рыбу привлекает, впишем в данные игры после апрува.
 */
interface Item { id: string; ru: string; en: string; lvl: number; note: string; pearl?: PearlRole; price?: number }
interface HookItem extends Item { look: HookLook }
interface BaitItem extends Item { look: BaitLook }

const BRONZE = "#b07a3a", NICKEL = "#c8ced6", BLACK = "#3a3f47", GOLD = "#d9b25a", RED = "#c8322f", TEFLON = "#5b6472";

const HOOKS: HookItem[] = [
  { id: "hook_small", ru: "Крючок №14", en: "Hook #14", lvl: 1, note: "до 1,5 кг", look: { type: "single", metal: NICKEL, size: 0.55, tier: 0 } },
  { id: "hook_12", ru: "Крючок №12 тонкий", en: "Fine Hook #12", lvl: 2, note: "до 2,5 кг, под опарыша", look: { type: "single", metal: GOLD, size: 0.6, tier: 0, eye: "spade" } },
  { id: "hook_mid", ru: "Крючок №8", en: "Hook #8", lvl: 3, note: "до 5 кг", look: { type: "single", metal: BRONZE, size: 0.7, tier: 0 } },
  { id: "hook_6", ru: "Крючок №6 красный", en: "Red Hook #6", lvl: 6, note: "до 8 кг", look: { type: "single", metal: RED, size: 0.76, tier: 1 } },
  { id: "hook_big", ru: "Крючок №2", en: "Hook #2", lvl: 8, note: "до 20 кг", look: { type: "single", metal: BLACK, size: 0.82, tier: 1 } },
  { id: "hook_carp4", ru: "Карповый №4", en: "Carp Hook #4", lvl: 11, note: "до 24 кг, под бойлы", look: { type: "carp", metal: TEFLON, size: 0.84, tier: 2 } },
  { id: "hook_offset", ru: "Офсетный 2/0", en: "Offset Hook 2/0", lvl: 14, note: "до 28 кг, под силикон", look: { type: "offset", metal: BLACK, size: 0.9, tier: 2 } },
  { id: "hook_1_0", ru: "Крючок №1/0 кованый", en: "Forged Hook #1/0", lvl: 17, note: "до 34 кг", look: { type: "single", metal: NICKEL, size: 0.92, tier: 2 } },
  { id: "hook_carp_pro", ru: "Карповый №2 «Про»", en: "Carp Hook #2 Pro", lvl: 19, note: "до 45 кг", look: { type: "carp", metal: "#2b2f36", size: 0.94, tier: 3 } },
  { id: "hook_xl", ru: "Крючок №6/0", en: "Hook #6/0", lvl: 22, note: "до 80 кг", look: { type: "single", metal: BRONZE, size: 1.0, tier: 2 } },
  { id: "hook_double", ru: "Двойник №1", en: "Double Hook #1", lvl: 24, note: "до 85 кг, под живца", look: { type: "double", metal: NICKEL, size: 0.85, tier: 2 } },
  { id: "hook_treble", ru: "Тройник №1/0", en: "Treble #1/0", lvl: 26, note: "до 95 кг", look: { type: "treble", metal: BLACK, size: 0.85, tier: 2 } },
  { id: "hook_8_0", ru: "Крючок №8/0", en: "Hook #8/0", lvl: 30, note: "до 120 кг", look: { type: "single", metal: TEFLON, size: 1.05, tier: 3 } },
  { id: "hook_cat", ru: "Сомовый №10/0", en: "Catfish Hook #10/0", lvl: 35, note: "до 200 кг", look: { type: "single", metal: BLACK, size: 1.1, tier: 3, eye: "ring" } },
  { id: "hook_circle", ru: "Круглый морской 8/0", en: "Circle Hook 8/0", lvl: 40, note: "до 300 кг", look: { type: "circle", metal: NICKEL, size: 1.05, tier: 3 } },
  { id: "hook_circle12", ru: "Круглый морской 12/0", en: "Circle Hook 12/0", lvl: 46, note: "до 500 кг", look: { type: "circle", metal: BRONZE, size: 1.12, tier: 3 } },
  { id: "hook_sea", ru: "Морской крючок №12/0", en: "Sea Hook #12/0", lvl: 52, note: "до 1000 кг", look: { type: "single", metal: NICKEL, size: 1.18, tier: 4 } },
  { id: "hook_biggame", ru: "Крючок Big Game 20/0", en: "Big Game Hook 20/0", lvl: 80, note: "до 2500 кг", look: { type: "circle", metal: GOLD, size: 1.25, tier: 4 } },
  // за жемчуг
  { id: "hook_claw", ru: "Коготь", en: "Claw", lvl: 8, pearl: "boost", price: 500, note: "до 60 кг, рыба реже сходит, не теряется", look: { type: "single", metal: "#e9e4ff", size: 0.9, tier: 4, paint: "pearl", gem: "#4fd1ff" } },
  { id: "hook_harpoon", ru: "Гарпун", en: "Harpoon", lvl: 45, pearl: "top", price: 3500, note: "до 3000 кг, почти без сходов, не теряется", look: { type: "circle", metal: "#efe6ff", size: 1.15, tier: 4, paint: "pearl", gem: "#b36bff" } }
];

const FLOAT: BaitItem[] = [
  { id: "bait_worm", ru: "Червь", en: "Worm", lvl: 1, note: "окунь, карась, линь, угорь", look: { type: "worm", body: "#d98a7a", accent: "#7a2f2a", belly: "#e7a090", size: 1 } },
  { id: "bait_bread", ru: "Хлебный мякиш", en: "Bread", lvl: 1, note: "карась, плотва, краснопёрка", look: { type: "bread", body: "#f2dfb6", belly: "#c98f4a", size: 1 } },
  { id: "bait_bloodworm", ru: "Мотыль", en: "Bloodworm", lvl: 2, note: "плотва, ёрш, окунь, зимой всё", look: { type: "bloodworm", body: "#c62828", size: 1 } },
  { id: "bait_maggot", ru: "Опарыш", en: "Maggots", lvl: 3, note: "плотва, елец, язь, хариус", look: { type: "maggot", body: "#f3ead0", size: 1 } },
  { id: "bait_dough", ru: "Тесто с анисом", en: "Anise Dough", lvl: 4, note: "карась, лещ, густера", look: { type: "dough", body: "#f0c96a", accent: "#b07a3a", size: 1 } },
  { id: "bait_corn", ru: "Кукуруза", en: "Sweetcorn", lvl: 6, note: "карп, сазан, лещ, амур", look: { type: "corn", body: "#f6c530", size: 1 } },
  { id: "bait_pea", ru: "Горох", en: "Peas", lvl: 7, note: "лещ, язь, голавль", look: { type: "pea", body: "#d9c36a", size: 1 } },
  { id: "bait_livebait", ru: "Живец", en: "Live bait", lvl: 8, note: "щука, судак, налим, форель", look: { type: "livefish", body: "#7d97a5", belly: "#e9f2f7", accent: "#c8322f", pattern: "scales", size: 1 } },
  { id: "bait_crawler", ru: "Выползок", en: "Nightcrawler", lvl: 10, note: "крупный лещ, сом, налим", look: { type: "crawler", body: "#9a4a42", accent: "#4a1f1a", belly: "#c47a6a", size: 1 } },
  { id: "bait_boilie", ru: "Бойлы «Клубника»", en: "Strawberry Boilies", lvl: 14, note: "карп, сазан, амур", look: { type: "boilie", body: "#d94a5a", belly: "#f2c94c", accent: "#7a1f2a", pattern: "dots", size: 1 } },
  { id: "bait_pellet", ru: "Пеллетс халибут", en: "Halibut Pellets", lvl: 18, note: "карп, толстолобик, осётр", look: { type: "pellet", body: "#7a4a2a", size: 1 } },
  { id: "bait_crayfish", ru: "Раковая шейка", en: "Crayfish Tail", lvl: 24, note: "голавль, сом, налим, угорь", look: { type: "crayfish", body: "#d9704a", belly: "#f6e0c8", size: 1 } },
  { id: "bait_frog", ru: "Лягушка", en: "Frog", lvl: 28, note: "сом, змееголов, щука", look: { type: "frog", body: "#5f8f3a", belly: "#e6e0a8", accent: "#f2c94c", pattern: "dots", size: 1 } },
  // за жемчуг
  { id: "bait_goldworm", ru: "Золотой мотыль", en: "Golden Bloodworm", lvl: 4, pearl: "boost", price: 300, note: "клюёт почти вся мирная рыба, поклёвки чаще", look: { type: "bloodworm", body: "#f2b63a", size: 1, glow: true, gem: "#ffd86b" } },
  { id: "bait_pearlboilie", ru: "Бойл «Жемчужина»", en: "Pearl Boilie", lvl: 30, pearl: "top", price: 2000, note: "трофейные карп, сазан, осётр", look: { type: "boilie", body: "#f4efe8", belly: "#e9ddff", paint: "pearl", size: 1, gem: "#c9b8ff", tier: 4 } }
];

const SPIN: BaitItem[] = [
  { id: "lure_spinner", ru: "Вращающаяся блесна", en: "Spinner", lvl: 8, note: "окунь, голавль, форель", look: { type: "spinner", body: "#c8ced6", accent: "#c8322f", size: 1, tier: 1 } },
  { id: "lure_micro", ru: "Микроколебалка", en: "Micro Spoon", lvl: 9, note: "форель, окунь, хариус", look: { type: "spoon", body: "#e8b04a", belly: "#3aa66b", size: 0.8, tier: 1 } },
  { id: "lure_vibrotail", ru: "Виброхвост", en: "Paddle Tail", lvl: 11, note: "судак, окунь, щука", look: { type: "vibrotail", body: "#9be15d", belly: "#f6f9c8", accent: "#f2c94c", pattern: "glitter", size: 1 } },
  { id: "lure_spoon", ru: "Колеблющаяся блесна", en: "Spoon", lvl: 12, note: "щука, жерех, кумжа", look: { type: "spoon", body: "#c8ced6", accent: "#c8322f", size: 1, tier: 1 } },
  { id: "lure_popper", ru: "Поппер", en: "Popper", lvl: 14, note: "жерех, голавль, щука сверху", look: { type: "popper", body: "#2e7d32", belly: "#f2f2f2", accent: "#f2c94c", pattern: "dots", size: 1, tier: 1 } },
  { id: "lure_crank", ru: "Крэнк", en: "Crankbait", lvl: 16, note: "окунь, голавль, судак", look: { type: "crank", body: "#e65100", belly: "#f6d34a", accent: "#2b2b2b", pattern: "stripes", size: 1, tier: 1 } },
  { id: "lure_twister", ru: "Силиконовый твистер", en: "Soft Twister", lvl: 17, note: "судак, окунь, берш", look: { type: "twister", body: "#f2d24a", belly: "#ffffff", accent: "#e65100", pattern: "glitter", size: 1 } },
  { id: "lure_softworm", ru: "Червь на офсете", en: "Texas Worm", lvl: 19, note: "окунь, щука в траве", look: { type: "softworm", body: "#5b2a6e", accent: "#f2c94c", pattern: "glitter", size: 1 } },
  { id: "lure_spinnerbait", ru: "Спиннербейт", en: "Spinnerbait", lvl: 20, note: "щука, окунь в коряжнике", look: { type: "spinnerbait", body: "#f2f2f2", belly: "#4fc3f7", metal: GOLD, accent: "#c8322f", size: 1 } },
  { id: "lure_wobbler", ru: "Воблер-минноу", en: "Minnow Wobbler", lvl: 22, note: "щука, жерех, голавль", look: { type: "minnow", body: "#3d6b4a", belly: "#f2f2f2", accent: "#f2c94c", pattern: "scales", size: 1, tier: 2 } },
  { id: "lure_jerk", ru: "Джеркбейт", en: "Jerkbait", lvl: 25, note: "щука, судак, таймень", look: { type: "minnow", body: "#1e3a5f", belly: "#d8e6ef", accent: "#ff7043", pattern: "holo", size: 1.1, tier: 2 } },
  { id: "lure_rattlin", ru: "Раттлин", en: "Rattlin", lvl: 28, note: "судак, щука, окунь", look: { type: "rattlin", body: "#c8ced6", belly: "#ffffff", accent: "#c8322f", pattern: "holo", size: 1, tier: 2 } },
  { id: "lure_frog", ru: "Лягушка-незацепляйка", en: "Hollow Frog", lvl: 31, note: "щука, змееголов в кувшинках", look: { type: "softfrog", body: "#4e7a2a", belly: "#f2efc8", accent: "#f2c94c", size: 1, tier: 2 } },
  { id: "lure_swimbait", ru: "Свимбейт", en: "Swimbait", lvl: 34, note: "крупная щука, сом, таймень", look: { type: "swimbait", body: "#6b7a3a", belly: "#efe6c8", accent: "#f2c94c", pattern: "scales", size: 1.05, tier: 3 } },
  { id: "lure_walker", ru: "Уокер", en: "Walker", lvl: 37, note: "жерех, щука, змееголов", look: { type: "walker", body: "#e8e8e8", belly: "#ffffff", accent: "#c8322f", pattern: "firetiger", size: 1, tier: 3 } },
  { id: "lure_mouse", ru: "Мышь", en: "Mouse", lvl: 40, note: "таймень, ленок, щука ночью", look: { type: "mouse", body: "#6b5a4a", belly: "#c99a8a", size: 1, tier: 3 } },
  { id: "lure_firetiger", ru: "Крэнк «Огненный тигр»", en: "Firetiger Crank", lvl: 44, note: "щука, судак, сом", look: { type: "crank", body: "#9be15d", belly: "#ff7043", accent: "#1d1f24", pattern: "firetiger", size: 1.1, tier: 3 } },
  { id: "lure_glide", ru: "Глайдбейт", en: "Glide Bait", lvl: 50, note: "трофейная щука, таймень", look: { type: "glide", body: "#8a6a3f", belly: "#f6efe0", accent: "#e65100", pattern: "scales", size: 1.1, tier: 4 } },
  // за жемчуг
  { id: "lure_pearlspinner", ru: "Перламутровая вертушка", en: "Mother-of-Pearl Spinner", lvl: 9, pearl: "boost", price: 400, note: "окунь, щука, форель, голавль: почти вся хищная мелочь", look: { type: "spinner", body: "#f4efe8", accent: "#7fe3ff", metal: GOLD, paint: "pearl", size: 1, tier: 4, gem: "#7fe3ff" } },
  { id: "lure_phoenix", ru: "Воблер «Феникс»", en: "Phoenix Wobbler", lvl: 45, pearl: "top", price: 3000, note: "трофейная щука, таймень, сом, нельма", look: { type: "minnow", body: "#ff7043", belly: "#ffe27a", accent: "#ffd86b", paint: "gradient", second: "#c2185b", pattern: "scales", size: 1.15, tier: 4, gem: "#ff3d00", glow: true } }
];

const SEA: BaitItem[] = [
  { id: "bait_seaworm", ru: "Морской червь", en: "Ragworm", lvl: 27, note: "камбала, бычок, кефаль", look: { type: "seaworm", body: "#b5523b", accent: "#f2a65a", size: 1 } },
  { id: "bait_mussel", ru: "Мидия", en: "Mussel", lvl: 29, note: "дорада, бычок, морской окунь", look: { type: "mussel", body: "#f2c08a", accent: "#e98a3a", size: 1 } },
  { id: "bait_shrimp", ru: "Креветка", en: "Shrimp", lvl: 30, note: "ставрида, кефаль, камбала", look: { type: "shrimp", body: "#f2a28a", size: 1 } },
  { id: "lure_sabiki", ru: "Самодур", en: "Sabiki Rig", lvl: 33, note: "ставрида, скумбрия, сарган", look: { type: "sabiki", body: "#ff8a80", belly: "#ffffff", accent: "#c8322f", pattern: "holo", size: 1 } },
  { id: "bait_squid", ru: "Кальмар", en: "Squid", lvl: 36, note: "треска, мурена, палтус", look: { type: "squid", body: "#efe2e8", accent: "#a0522d", size: 1 } },
  { id: "lure_seajig", ru: "Морской виброхвост", en: "Sea Paddle Tail", lvl: 39, note: "лаврак, луфарь, треска", look: { type: "vibrotail", body: "#f2f2f2", belly: "#4fc3f7", accent: "#c8322f", metal: "#9aa3ad", pattern: "holo", size: 1.1 } },
  { id: "lure_pilker", ru: "Пилькер", en: "Pilker Jig", lvl: 42, note: "треска, сайда, скумбрия", look: { type: "pilker", body: "#c8ced6", accent: "#c8322f", size: 1, tier: 1 } },
  { id: "lure_squidjig", ru: "Кальмарница", en: "Squid Jig", lvl: 47, note: "кальмар для живца, луфарь", look: { type: "squidjig", body: "#ff7043", belly: "#ffe0b2", accent: "#4fc3f7", pattern: "glitter", size: 1, tier: 2 } },
  { id: "bait_livemackerel", ru: "Живая скумбрия", en: "Live Mackerel", lvl: 55, note: "тунец, групер, меч-рыба", look: { type: "livefish", body: "#2f6f8f", belly: "#f2f6f8", accent: "#5a7a8a", pattern: "stripes", size: 1.1 } },
  { id: "lure_troll", ru: "Троллинговый «Октопус»", en: "Trolling “Octopus”", lvl: 60, note: "тунец, марлин, меч-рыба", look: { type: "octopus", body: "#e91e63", belly: "#ffeb3b", accent: "#f2c94c", pattern: "glitter", size: 1, tier: 2 } },
  { id: "lure_trollminnow", ru: "Троллинговый воблер", en: "Trolling Minnow", lvl: 66, note: "тунец, луфарь, групер", look: { type: "minnow", body: "#1565c0", belly: "#e3f2fd", accent: "#f2c94c", pattern: "holo", size: 1.2, tier: 3 } },
  { id: "lure_skirt", ru: "Тиза «Марлин»", en: "Marlin Skirt Lure", lvl: 75, note: "голубой марлин, меч-рыба", look: { type: "skirt", body: "#1e88e5", belly: "#d8eef7", accent: "#f2f2f2", pattern: "holo", size: 1.2, tier: 3 } },
  // за жемчуг
  { id: "lure_pearlpilker", ru: "Жемчужный пилькер", en: "Pearl Pilker", lvl: 34, pearl: "boost", price: 900, note: "треска, сайда, палтус, групер", look: { type: "pilker", body: "#f4efe8", accent: "#4fd1ff", paint: "pearl", size: 1, tier: 4, gem: "#4fd1ff" } },
  { id: "lure_kraken", ru: "Тиза «Кракен»", en: "Kraken Skirt Lure", lvl: 80, pearl: "top", price: 5000, note: "марлин, меч-рыба, тунец: самые крупные", look: { type: "skirt", body: "#6a1b9a", belly: "#efe6ff", accent: "#ffd86b", paint: "pearl", size: 1.25, tier: 4, gem: "#b36bff", glow: true } }
];

function Art({ make, size }: { make: (px: number) => HTMLCanvasElement; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const px = Math.round(size * Math.min(3, window.devicePixelRatio || 1));
    const cv = ref.current!; cv.width = px; cv.height = px;
    cv.getContext("2d")!.drawImage(make(px), 0, 0);
  }, [make, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

const SECTIONS: { title: string; note: string; items: (HookItem | BaitItem)[] }[] = [
  { title: "Крючки", note: "Подходят на любое удилище. Номер задаёт, какую рыбу крючок удержит: мелкий для плотвы, морской для тунца. Вид разный: обычный, карповый, офсетный, двойник, тройник, круглый морской.", items: HOOKS },
  { title: "Наживки для поплавка", note: "Натуральные: тратятся по штуке на заброс. Каждая привлекает свою рыбу.", items: FLOAT },
  { title: "Приманки для спиннинга", note: "Искусственные: не тратятся на заброс, теряются только при обрыве. Металл, силикон и воблеры.", items: SPIN },
  { title: "Морские наживки и приманки", note: "Для моря: от червя и мидии у берега до тизы на марлина.", items: SEA }
];
const HOOK_IDS = new Set(HOOKS.map((h) => h.id));
const isHook = (i: HookItem | BaitItem): i is HookItem => HOOK_IDS.has(i.id);
const make = (i: HookItem | BaitItem) => (px: number) => (isHook(i) ? renderHook(i.look, px) : renderBait(i.look as BaitLook, px));

/** Все крючки, наживки и приманки: открыть /?demo=tackle */
export function TackleDemo() {
  const all = SECTIONS.flatMap((s) => s.items);
  const pearls = all.filter((i) => i.pearl).length;
  return (
    <div className="rodsdemo">
      <header>
        <h1>Крючки, наживки, приманки: {all.length}</h1>
        <p>{all.length - pearls} за монеты и {pearls} за жемчуг (по 2 в каждом разделе: буст и топ). Нарисованы кодом, как удилища и катушки.</p>
      </header>
      {SECTIONS.map(({ title, note, items }) => {
        const coin = items.filter((i) => !i.pearl), pearl = items.filter((i) => i.pearl);
        const fns = new Map(items.map((i) => [i.id, make(i)]));
        return (
          <section className="demo-kind" key={title}>
            <h2>{title} · {coin.length} + {pearl.length} за жемчуг</h2>
            <p className="demo-note">{note}</p>
            <PearlShelf>
              {pearl.map((i) => (
                <PearlCard key={i.id} role={i.pearl!} name={i.ru} en={i.en} level={i.lvl} price={i.price!} stats={i.note} art={<Art make={fns.get(i.id)!} size={96} />} />
              ))}
            </PearlShelf>
            <div className="reel-grid">
              {[...pearl, ...coin].map((i) => (
                <figure key={i.id} className={i.pearl ? "pearl-fig" : ""}>
                  <Art make={fns.get(i.id)!} size={150} />
                  <figcaption>{i.ru}<small>уровень {i.lvl} · {i.note}</small></figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
