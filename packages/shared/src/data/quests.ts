import { ECON, incomePerHour, roundPrice } from "../economy";
import { buildQuest, type CatchFilter, type Quest, type QuestDraft, type QuestGoal } from "../quests";
import type { RodKind, Text } from "../types";
import { FISH_BY_ID } from "./fish";
import { LOCATIONS, LOCATION_BY_ID, REGIONS } from "./locations";

/**
 * Задания по краям. Награды не пишем руками: их считает buildQuest по оценке часов работы и уровню
 * (см. QUEST_ECON в quests.ts). bonus поднимает награду особым заданиям, items добавляют предметы.
 * Новое задание: добавить строку в нужный край. Тест проверит ссылки, уровни и бюджет наград.
 */

const T = (ru: string, en: string): Text => ({ ru, en });

const catchG = (n: number, f: CatchFilter = {}): QuestGoal => ({ kind: "catch", n, ...f });
const weightG = (kg: number, f: CatchFilter = {}): QuestGoal => ({ kind: "weight", kg, ...f });

const drafts: QuestDraft[] = [];
const add = (d: QuestDraft) => drafts.push(d);

/* ------------------------------------------------------------------ */
/* Водоёмы: поездка на каждый новый водоём                              */
/* ------------------------------------------------------------------ */

for (const l of LOCATIONS) {
  if (l.id === LOCATIONS[0]!.id) continue;
  add({
    id: `visit_${l.id}`, region: l.regionId, level: l.minLevel,
    title: T(`Новый водоём: ${l.name.ru}`, `New water: ${l.name.en}`),
    goal: { kind: "visit", loc: l.id }
  });
}

/* ------------------------------------------------------------------ */
/* Водоёмы: своя рыба у каждого                                        */
/* ------------------------------------------------------------------ */

/** Задание водоёма: уровень берём с водоёма, плюс сдвиг */
function sig(loc: string, ru: string, en: string, goal: (loc: string[]) => QuestGoal, extra: Partial<QuestDraft> & { plus?: number } = {}) {
  const l = LOCATION_BY_ID[loc]!;
  const { plus, id, ...rest } = extra;
  add({ ...rest, id: `${loc}_${id ?? "sig"}`, region: l.regionId, level: l.minLevel + (plus ?? 0), title: T(ru, en), goal: goal([loc]) });
}
const fishAt = (n: number, fish: string, f: Omit<CatchFilter, "fish" | "loc"> = {}) => (loc: string[]) => catchG(n, { fish: [fish], loc, ...f });

// Озёрный край
sig("reed_pond", "Первая поклёвка", "First Bite", (loc) => catchG(1, { loc }), { id: "first", items: { bait_worm: 30 } });
sig("reed_pond", "Карасиная пора", "Crucian Season", fishAt(15, "crucian"));
sig("reed_pond", "Линь в камышах", "Tench in the Reeds", fishAt(1, "tench", { minKg: 1.5 }), { id: "tench", plus: 2 });
sig("alder_creek", "Жерех на перекате", "Asp on the Riffle", fishAt(2, "asp", { tackle: "spin" }), { plus: 5 });
sig("village_dam", "Хозяин запруды", "Master of the Dam", fishAt(1, "carp", { minKg: 4 }));
sig("mill_pool", "Ночной угорь", "Night Eel", fishAt(3, "eel"));
sig("mill_deep", "Сом из ямы", "Catfish from the Pit", fishAt(1, "catfish", { minKg: 20 }));
sig("forest_lake", "Налим под корягой", "Burbot under the Snag", fishAt(5, "burbot"));
sig("fish_farm", "Зеркальные карпы", "Mirror Carp", fishAt(10, "carp", { minKg: 5 }));

// Большая река
sig("sand_spit", "Вобла на косе", "Vobla on the Spit", fishAt(60, "vobla"));
sig("oxbow", "Сазан старицы", "Wild Carp of the Oxbow", fishAt(3, "wild_carp", { minKg: 8 }));
sig("river_dam", "Берш у плотины", "Volga Zander at the Dam", fishAt(25, "volga_zander"));
sig("fairway", "Царская рыба", "The Tsar's Fish", fishAt(1, "sturgeon", { minKg: 30 }));
sig("drowned_forest", "Змееголов среди коряг", "Snakehead among the Snags", fishAt(5, "snakehead"));
sig("reed_delta", "Белый амур дельты", "Grass Carp of the Delta", fishAt(2, "grass_carp", { minKg: 12 }));
sig("merchant_wharf", "Стерлядь к купеческому столу", "Sterlet for the Merchants", fishAt(10, "sterlet"));

// Горный край
sig("mountain_stream", "Пятнистая форель", "Speckled Trout", fishAt(30, "trout"));
sig("glacier_lake", "Голец ледника", "Glacier Char", fishAt(3, "char", { minKg: 4 }));
sig("rapids_canyon", "Кумжа порогов", "Brown Trout of the Rapids", fishAt(5, "brown_trout"));
sig("taiga_river", "Красный таймень", "The Red Taimen", fishAt(1, "taimen", { minKg: 15 }));
sig("crater_lake", "Форель из кратера", "Crater Trout", fishAt(10, "lake_trout"));
sig("stone_abbey", "Монастырский хариус", "The Abbey's Grayling", fishAt(40, "grayling"));

// Морское побережье
sig("stone_cape", "Луфарь у скал", "Bluefish off the Rocks", fishAt(10, "bluefish"));
sig("fishing_pier", "Бычки с пирса", "Gobies off the Pier", fishAt(50, "goby"));
sig("oyster_shoal", "Калкан на отмели", "Turbot on the Shoal", fishAt(5, "turbot"));
sig("lighthouse_reef", "Морской угорь у маяка", "Conger by the Lighthouse", fishAt(2, "conger", { minKg: 15 }));
sig("north_fjord", "Палтус фьорда", "Fjord Halibut", fishAt(1, "halibut", { minKg: 30 }));
sig("sunken_boat", "Мурены в баркасе", "Morays in the Wreck", fishAt(8, "moray"));
sig("pearl_lagoon", "Дорада лагуны", "Lagoon Gilthead", fishAt(30, "gilthead"));

// Джунгли
sig("muddy_river", "Сотня пираний", "A Hundred Piranhas", fishAt(100, "piranha"));
sig("flooded_jungle", "Живое ископаемое", "The Living Fossil", fishAt(1, "arapaima", { minKg: 100 }));
sig("rainbow_falls", "Золото водопада", "Gold of the Falls", fishAt(5, "golden_dorado"));
sig("black_lake", "Пираиба из чёрной воды", "Piraiba from Black Water", fishAt(1, "piraiba", { minKg: 120 }));
sig("jaguar_temple", "Павлины храма", "Peacocks of the Temple", fishAt(25, "peacock_bass"));
sig("glow_lagoon", "Живые батарейки", "Living Batteries", fishAt(10, "electric_eel"));

// Открытое море
sig("open_sea", "Голубой марлин", "Blue Marlin", fishAt(1, "marlin", { minKg: 300 }));
sig("tuna_bank", "Жёлтые плавники", "Yellow Fins", fishAt(10, "yellowfin"));
sig("sargasso", "Солнце в водорослях", "Sun in the Weed", fishAt(1, "sunfish", { minKg: 200 }));
sig("volcano_isle", "Барракуды вулкана", "Volcano Barracuda", fishAt(15, "barracuda"));
sig("shark_shoal", "Молот и наковальня", "Hammer and Anvil", fishAt(2, "hammerhead"));
sig("ocean_edge", "Меч на краю океана", "Sword at the Ocean's Edge", fishAt(1, "swordfish", { minKg: 150 }));

// Тропики
sig("mangrove_lagoon", "Серебряный король", "The Silver King", fishAt(3, "tarpon"));
sig("coral_atoll", "Наполеон атолла", "Napoleon of the Atoll", fishAt(1, "napoleon", { minKg: 80 }));
sig("marlin_ridge", "Полосатая пятёрка", "The Striped Five", fishAt(5, "striped_marlin"));
sig("galleon_reef", "Луна-рыба галеона", "The Galleon's Moonfish", fishAt(2, "opah"));
sig("sailfish_isle", "Чёрный марлин", "Black Marlin", fishAt(1, "black_marlin", { minKg: 400 }));
sig("sky_falls", "Паруса под водопадом", "Sails under the Falls", fishAt(5, "sailfish"));

// Зимняя сказка
sig("frozen_lake", "Окуни-снеговики", "Snowman Perch", fishAt(3, "snowman_perch"));
sig("aurora_hole", "Поймать сияние", "Catch the Aurora", fishAt(3, "aurora_fish"));
sig("ice_grotto", "Хрустальные щуки", "Crystal Pike", fishAt(5, "crystal_pike"));
sig("stargazer_hole", "Звёздный осётр", "The Star Sturgeon", fishAt(1, "star_sturgeon", { minKg: 50 }));
sig("sleeping_ice", "Хозяин льда", "Lord of the Ice", fishAt(1, "ice_lord", { minKg: 120 }));
sig("crystal_palace", "Дракончики дворца", "Dragons of the Palace", fishAt(3, "ice_dragon"));

// Запретная зона
sig("ghost_town", "Три глаза лучше двух", "Three Eyes Beat Two", fishAt(30, "three_eyed_perch"));
sig("rusty_canal", "Колючки канала", "Spikes of the Canal", fishAt(5, "spiky_pike"));
sig("drowned_funfair", "Головы гидры", "Heads of the Hydra", fishAt(5, "hydra_eel"));
sig("meteor_crater", "Осколки метеорита", "Meteor Shards", fishAt(5, "meteor_fish"));
sig("zone_heart", "Левиафан Зоны", "Leviathan of the Zone", fishAt(1, "zone_leviathan", { minKg: 100 }));

// Край света
sig("storm_cape", "Полярная акула", "The Greenland Shark", fishAt(1, "greenland_shark", { minKg: 350 }));
sig("whale_graveyard", "Щупальца в тумане", "Tentacles in the Fog", fishAt(1, "giant_squid", { minKg: 250 }));
sig("last_lighthouse", "Хранитель маяка", "Keeper of the Light", fishAt(1, "lighthouse_keeper", { minKg: 300 }));
sig("sunken_colossus", "Белая смерть", "White Death", fishAt(1, "great_white", { minKg: 500 }));
sig("the_abyss", "Кракен", "The Kraken", fishAt(1, "kraken", { minKg: 600 }));

/* ------------------------------------------------------------------ */
/* Края: общие задания с названиями под каждый край                     */
/* ------------------------------------------------------------------ */

type Pair = [string, string];
interface RegionPlan {
  /** Названия: первые шаги, много рыбы, вес, заработок, все виды, редкие, легендарные, прикормка, снасть */
  names: { first: Pair; many: Pair; weight: Pair; earn: Pair; all: Pair; rare: Pair; legend: Pair; chum: Pair; tackle: Pair };
  /** Сколько килограммов на задание «вес» */
  kg: number;
  /** Задание на снасть: вид удилища и число рыб (для морских краёв: рыба от редкой и выше) */
  tackle: { kind: RodKind; n: number; rarity?: number };
  chum: string;
}

const PLANS: Record<string, RegionPlan> = {
  lakeland: {
    names: {
      first: ["Озёрный новичок", "Lake Rookie"], many: ["Рыбак Озёрного края", "Lake Country Angler"], weight: ["Центнер улова", "A Hundredweight of Fish"],
      earn: ["Деревенская ярмарка", "Village Fair"], all: ["Всё о здешних водах", "Every Fish of the Lakes"], rare: ["Хищники заводей", "Backwater Predators"],
      legend: ["Легенды Озёрного края", "Legends of the Lakes"], chum: ["Озёрная прикормка", "Lake Groundbait"], tackle: ["Спиннинг на озёрах", "Spinning the Lakes"]
    },
    kg: 100, tackle: { kind: "spin", n: 40 }, chum: "chum_lakeland"
  },
  bigriver: {
    names: {
      first: ["Первые дни на реке", "First Days on the River"], many: ["Речной волк", "River Wolf"], weight: ["Полные лодки", "Boats Full of Fish"],
      earn: ["Купеческий барыш", "Merchant's Profit"], all: ["Летопись Большой реки", "Chronicle of the Big River"], rare: ["Речные исполины", "River Giants"],
      legend: ["Царская уха", "The Tsar's Fish Soup"], chum: ["Речная прикормка", "River Groundbait"], tackle: ["Джиг на бровке", "Jigging the Drop-off"]
    },
    kg: 300, tackle: { kind: "spin", n: 80 }, chum: "chum_bigriver"
  },
  highlands: {
    names: {
      first: ["Горный воздух", "Mountain Air"], many: ["Следопыт", "Pathfinder"], weight: ["Тяжёлый рюкзак", "A Heavy Pack"],
      earn: ["Золото гор", "Mountain Gold"], all: ["Атлас Горного края", "Highlands Atlas"], rare: ["Пятнистые красавцы", "Spotted Beauties"],
      legend: ["Хозяева порогов", "Masters of the Rapids"], chum: ["Горная прикормка", "Mountain Groundbait"], tackle: ["Блесна в потоке", "Spoon in the Current"]
    },
    kg: 400, tackle: { kind: "spin", n: 100 }, chum: "chum_highlands"
  },
  seaside: {
    names: {
      first: ["Солёный ветер", "Salt Wind"], many: ["Береговой рыбак", "Shore Angler"], weight: ["Улов на ящики", "Crates of Catch"],
      earn: ["Рыбный рынок", "Fish Market"], all: ["Морской атлас", "Sea Atlas"], rare: ["Добыча рифов", "Reef Prizes"],
      legend: ["Гиганты побережья", "Coastal Giants"], chum: ["Прибрежная прикормка", "Coastal Groundbait"], tackle: ["Серьёзная рыба", "Serious Fish"]
    },
    kg: 800, tackle: { kind: "sea", n: 100, rarity: 3 }, chum: "chum_seaside"
  },
  jungle: {
    names: {
      first: ["Зелёный ад", "Green Hell"], many: ["Проводник по сельве", "Jungle Guide"], weight: ["Тонны сельвы", "Tons of Jungle Fish"],
      earn: ["Каучуковый барыш", "Rubber Baron"], all: ["Энциклопедия сельвы", "Jungle Encyclopedia"], rare: ["Зубастые и опасные", "Toothy and Dangerous"],
      legend: ["Чудовища чёрной воды", "Blackwater Monsters"], chum: ["Прикормка джунглей", "Jungle Groundbait"], tackle: ["Воблер в джунглях", "Wobblers in the Jungle"]
    },
    kg: 2000, tackle: { kind: "spin", n: 150 }, chum: "chum_jungle"
  },
  deepsea: {
    names: {
      first: ["Земли не видно", "No Land in Sight"], many: ["Капитан", "Captain"], weight: ["Трюм полон", "A Full Hold"],
      earn: ["Океанский контракт", "Ocean Contract"], all: ["Лоция открытого моря", "Open Sea Pilot Book"], rare: ["Синие гиганты", "Blue Giants"],
      legend: ["Повелитель океана", "Ocean Master"], chum: ["Океанская прикормка", "Ocean Groundbait"], tackle: ["Большая игра", "Big Game"]
    },
    kg: 10000, tackle: { kind: "sea", n: 150, rarity: 3 }, chum: "chum_deepsea"
  },
  tropics: {
    names: {
      first: ["Райские острова", "Paradise Islands"], many: ["Тропический бродяга", "Tropical Drifter"], weight: ["Тропический улов", "Tropical Haul"],
      earn: ["Кокосовые миллионы", "Coconut Millions"], all: ["Атлас тропиков", "Tropics Atlas"], rare: ["Короли флэтов", "Kings of the Flats"],
      legend: ["Марлиновая лихорадка", "Marlin Fever"], chum: ["Тропическая прикормка", "Tropical Groundbait"], tackle: ["Троллинг у рифа", "Reef Trolling"]
    },
    kg: 6000, tackle: { kind: "sea", n: 150, rarity: 3 }, chum: "chum_tropics"
  },
  winter: {
    names: {
      first: ["Первый лёд", "First Ice"], many: ["Зимовщик", "Winterer"], weight: ["Санки улова", "A Sledful"],
      earn: ["Зимняя ярмарка", "Winter Fair"], all: ["Снежная летопись", "Snow Chronicle"], rare: ["Ледяные чудеса", "Ice Wonders"],
      legend: ["Сказочные создания", "Fairy-tale Creatures"], chum: ["Зимняя прикормка", "Winter Groundbait"], tackle: ["Мормышка во льду", "Jig under the Ice"]
    },
    kg: 300, tackle: { kind: "float", n: 150 }, chum: "chum_winter"
  },
  zone: {
    names: {
      first: ["За периметром", "Beyond the Fence"], many: ["Ходок", "Zone Walker"], weight: ["Тяжёлые мутанты", "Heavy Mutants"],
      earn: ["Чёрный рынок", "Black Market"], all: ["Каталог аномалий", "Anomaly Catalogue"], rare: ["Опасные мутации", "Dangerous Mutations"],
      legend: ["Порождения Зоны", "Spawn of the Zone"], chum: ["Аномальная прикормка", "Anomalous Groundbait"], tackle: ["Счётчик трещит", "The Counter Crackles"]
    },
    kg: 400, tackle: { kind: "spin", n: 150 }, chum: "chum_zone"
  },
  worldsend: {
    names: {
      first: ["На краю карты", "Edge of the Map"], many: ["Последний рыбак", "The Last Angler"], weight: ["Тонны бездны", "Tons from the Abyss"],
      earn: ["Сокровища края", "Treasures of the End"], all: ["Бестиарий края света", "World's End Bestiary"], rare: ["Чудовища глубин", "Monsters of the Deep"],
      legend: ["Легенды края света", "Legends of World's End"], chum: ["Прикормка края света", "World's End Groundbait"], tackle: ["Большая игра на краю", "Big Game at the Edge"]
    },
    kg: 40000, tackle: { kind: "sea", n: 150, rarity: 3 }, chum: "chum_worldsend"
  }
};

/** Две значащие цифры для круглых чисел в заданиях */
const nice = (x: number) => roundPrice(x);

for (const r of REGIONS) {
  const plan = PLANS[r.id];
  const locs = LOCATIONS.filter((l) => l.regionId === r.id);
  if (!plan || !locs.length) continue;
  const lo = Math.min(...locs.map((l) => l.minLevel));
  const hi = Math.max(...locs.map((l) => l.minLevel));
  const mid = Math.round(lo + (hi - lo) * 0.4);
  const n = plan.names;
  const q = (id: string, level: number, name: Pair, goal: QuestGoal, extra: Partial<QuestDraft> = {}) =>
    add({ id: `${r.id}_${id}`, region: r.id, level, title: T(name[0], name[1]), goal, ...extra });
  q("first", lo, n.first, catchG(40, { region: r.id }), r.id === "lakeland" ? { items: { chum_lakeland: 2 } } : {});
  q("many", mid, n.many, catchG(r.id === "worldsend" ? 300 : 400, { region: r.id }));
  q("weight", mid, n.weight, weightG(plan.kg, { region: r.id }));
  // Заработок: около четырёх часов дохода на среднем уровне края
  q("earn", mid, n.earn, { kind: "earn", coins: nice(incomePerHour(mid) * ECON.fishShare * ECON.humanEfficiency * 4), region: r.id });
  const rareN = r.id === "lakeland" ? 15 : 30;
  q("rare", mid, n.rare, catchG(rareN, { region: r.id, rarity: 4 }));
  q("legend", hi, n.legend, catchG(10, { region: r.id, rarity: 5 }), { items: hi >= 30 ? { chum_royal: 1 } : { chum_pearl: 1 } });
  q("all", hi, n.all, { kind: "species", n: [...new Set(locs.flatMap((l) => l.spawns.map((s) => s.fishId)))].length, region: r.id }, { items: { chum_pearl: 2 } });
  q("chum", Math.max(lo, 5), n.chum, { kind: "chum", n: 5, region: r.id }, { items: { [plan.chum]: 3 } });
  // Легендарные: полторы тысячи рыб в крае и рекордный экземпляр самой крупной легендарной рыбы края
  q("veteran", hi, [`Ветеран: ${r.name.ru}`, `Veteran: ${r.name.en}`], catchG(1500, { region: r.id }), { items: { chum_royal: 2 } });
  const top = [...new Set(locs.flatMap((l) => l.spawns.map((s) => s.fishId)))].map((id) => FISH_BY_ID[id]!)
    .filter((f) => f.rarity === 5).sort((x, y) => y.maxKg - x.maxKg)[0];
  if (top) {
    const kg = nice(top.minKg + (top.maxKg - top.minKg) * 0.6);
    q("record", hi, [`Рекорд края: ${top.name.ru} от ${kg} кг`, `Regional record: ${top.name.en} over ${kg} kg`], catchG(3, { region: r.id, fish: [top.id], minKg: kg }));
  }
  q("tackle", Math.max(lo, plan.tackle.kind === "spin" ? 8 : lo), n.tackle, catchG(plan.tackle.n, { region: r.id, tackle: plan.tackle.kind, ...(plan.tackle.rarity ? { rarity: plan.tackle.rarity } : {}) }));
}

/* ------------------------------------------------------------------ */
/* Снасти и лодки                                                       */
/* ------------------------------------------------------------------ */

const own = (id: string, region: string, level: number, ru: string, en: string, items: string[], loc?: string) =>
  add({ id: `own_${id}`, region, level, title: T(ru, en), goal: { kind: "own", items }, ...(loc ? { loc } : {}) });

own("net", "lakeland", 3, "Подсачек под рукой", "A Net at Hand", ["net_basic"]);
own("spin", "lakeland", 8, "Первый спиннинг", "First Spinning Rod", ["spin_start", "reel_start"]);
own("boat1", "lakeland", 12, "Своя лодка", "A Boat of Your Own", ["boat_inflatable"], "mill_deep");
own("boat2", "bigriver", 25, "Мотор на корме", "Outboard Motor", ["boat_motor"]);
own("pike", "bigriver", 29, "Щучий комплект", "Pike Kit", ["spin_pike", "reel_pike"]);
own("gaff", "bigriver", 20, "Багорик для сазана", "A Gaff for the Carp", ["gaff_short"]);
own("asp", "highlands", 40, "Дальний заброс", "Long Cast", ["spin_asp", "reel_asp"]);
own("seakit", "seaside", 32, "Морской старт", "Sea Starter Kit", ["sea_pier", "reel_dock"]);
own("boat3", "seaside", 40, "Катер для рифа", "A Boat for the Reef", ["boat_coastal"]);
own("harpoon", "jungle", 45, "Гарпун наготове", "Harpoon at the Ready", ["harp_hand"]);
own("taimen", "jungle", 52, "Тяжёлый спиннинг", "Heavy Spinning", ["spin_taimen", "reel_taimen"]);
own("boat4", "deepsea", 60, "Морское судно", "A Seagoing Vessel", ["boat_sea"], "open_sea");
own("troll", "deepsea", 67, "Кильватерный след", "In the Wake", ["sea_troll", "reel_wake"]);
own("marlin", "tropics", 74, "Снасть на марлина", "Marlin Tackle", ["sea_marlin", "reel_marlin"]);
own("boat5", "tropics", 80, "Яхта мечты", "Dream Yacht", ["boat_yacht"], "marlin_ridge");
own("winter", "winter", 36, "Длинный багор", "The Long Gaff", ["gaff_long"]);
own("zone", "zone", 33, "Карбон для Зоны", "Carbon for the Zone", ["rod_carbon"]);
own("deep", "worldsend", 89, "Снасть для бездны", "Tackle for the Abyss", ["sea_deep", "reel_abyss"]);
own("boat6", "worldsend", 100, "Экспедиция", "The Expedition", ["boat_expedition"]);

/* ------------------------------------------------------------------ */
/* Тонус, турниры, отпуск рыбы, починка                                 */
/* ------------------------------------------------------------------ */

add({ id: "lakeland_eat", region: "lakeland", level: 2, title: T("Перекус на берегу", "A Snack on the Bank"), goal: { kind: "eat", n: 3 } });
add({ id: "lakeland_release", region: "lakeland", level: 4, title: T("Плыви, малёк", "Swim Away, Little One"), goal: { kind: "release", n: 5 } });
add({ id: "lakeland_cup", region: "lakeland", level: 5, title: T("Первый турнир", "First Tournament"), goal: { kind: "tournament", n: 1 }, loc: "alder_creek" });
add({ id: "bigriver_repair", region: "bigriver", level: 18, title: T("Руки из нужного места", "Handy with Tools"), goal: { kind: "repair", n: 1 } });
add({ id: "bigriver_eat", region: "bigriver", level: 20, title: T("Уха на костре", "Fish Soup on the Fire"), goal: { kind: "eat", n: 20 } });
add({ id: "bigriver_cup", region: "bigriver", level: 22, title: T("Завсегдатай турниров", "Tournament Regular"), goal: { kind: "tournament", n: 5 } });
add({ id: "highlands_eat", region: "highlands", level: 35, title: T("Горный термос", "Mountain Thermos"), goal: { kind: "eat", n: 50 } });
add({ id: "seaside_cup", region: "seaside", level: 40, title: T("Боец турниров", "Tournament Fighter"), goal: { kind: "tournament", n: 20 } });
add({ id: "zone_release", region: "zone", level: 30, title: T("Пусть мутируют дальше", "Let Them Keep Mutating"), goal: { kind: "release", n: 30 } });

/* ------------------------------------------------------------------ */
/* Будущие системы: скрыты, пока не включены (QUEST_FEATURES)           */
/* ------------------------------------------------------------------ */

const build = (id: string, region: string, level: number, ru: string, en: string, n: number, building?: string) =>
  add({ id: `build_${id}`, region, level, title: T(ru, en), goal: { kind: "build", n, feature: "buildings", ...(building ? { building } : {}) } });
build("stall", "lakeland", 3, "Свой прилавок", "A Stall of Your Own", 1, "b_bait_stall");
build("rowboats", "lakeland", 5, "Лодки напрокат", "Boats for Hire", 1, "b_rowboats");
build("smokehouse", "lakeland", 8, "Дымок над прудом", "Smoke over the Pond", 1, "b_smokehouse");
build("boat_station", "bigriver", 15, "Лодочная станция", "The Boat Station", 1, "b_boat_station");
build("tackle_shop", "bigriver", 20, "Свой магазин снастей", "Your Own Tackle Shop", 1, "b_tackle_shop");
build("warehouse", "bigriver", 25, "Купеческий склад", "The Merchant Warehouse", 1, "b_warehouse");
build("inn", "highlands", 30, "Горный приют", "Mountain Lodge", 1, "b_inn");
build("lighthouse", "seaside", 32, "Свой маяк", "A Lighthouse of Your Own", 1, "b_lighthouse");
build("trawler", "seaside", 35, "Рыболовное судно", "The Trawler", 1, "b_trawler");
build("restaurant", "winter", 40, "Рыбный ресторан", "The Fish Restaurant", 1, "b_restaurant");
build("plantation", "jungle", 48, "Плантация у реки", "Riverside Plantation", 1, "b_plantation");
build("cannery", "deepsea", 50, "Рыбзавод", "The Cannery", 1, "b_cannery");
build("lab", "zone", 60, "Научная станция", "The Research Station", 1, "b_lab");
build("resort", "tropics", 70, "Тропический курорт", "Tropical Resort", 1, "b_resort");
build("observatory", "worldsend", 90, "Обсерватория на краю света", "Observatory at World's End", 1, "b_observatory");
build("fleet", "deepsea", 65, "Деловой человек", "A Business Mind", 5);
build("empire", "worldsend", 95, "Рыбная империя", "Fish Empire", 10);

add({ id: "craft_butcher1", region: "lakeland", level: 6, title: T("Разделка улова", "Cleaning the Catch"), goal: { kind: "butcher", n: 10, feature: "crafting" } });
add({ id: "craft_first", region: "bigriver", level: 20, title: T("Мастерская", "The Workshop"), goal: { kind: "craft", n: 3, feature: "crafting" } });
add({ id: "craft_butcher2", region: "highlands", level: 35, title: T("Нож не тупится", "The Knife Stays Sharp"), goal: { kind: "butcher", n: 100, feature: "crafting" } });
add({ id: "craft_master", region: "seaside", level: 45, title: T("Мастер на все руки", "Jack of All Trades"), goal: { kind: "craft", n: 20, feature: "crafting" } });
add({ id: "craft_zone", region: "zone", level: 60, title: T("Артефакты своими руками", "Handmade Artefacts"), goal: { kind: "craft", n: 50, feature: "crafting" } });

add({ id: "orders_first", region: "lakeland", level: 7, title: T("Заказ для соседа", "An Order for the Neighbour"), goal: { kind: "order", n: 3, feature: "orders" } });
add({ id: "orders_river", region: "bigriver", level: 22, title: T("Поставщик пристани", "Supplier to the Wharf"), goal: { kind: "order", n: 15, feature: "orders" } });
add({ id: "orders_jungle", region: "jungle", level: 50, title: T("Экспедиционный снабженец", "Expedition Supplier"), goal: { kind: "order", n: 50, feature: "orders" } });
add({ id: "orders_tropics", region: "tropics", level: 75, title: T("Поставщик курортов", "Resort Supplier"), goal: { kind: "order", n: 80, feature: "orders" } });
add({ id: "orders_end", region: "worldsend", level: 92, title: T("Легенда доски заказов", "Legend of the Order Board"), goal: { kind: "order", n: 150, feature: "orders" } });

export const QUESTS: Quest[] = drafts.map(buildQuest);
export const QUEST_BY_ID: Record<string, Quest> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
