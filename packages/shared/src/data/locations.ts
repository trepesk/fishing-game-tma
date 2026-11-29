import { permitPrice } from "../economy";
import type { Location, Region } from "../types";

/** free: путёвка не нужна. Остальным цену путёвки считает формула от econLevel. */
const RAW: (Omit<Location, "dailyFee"> & { free?: boolean; feeMult?: number })[] = [
  {
    id: "reed_pond",
    free: true,
    name: { ru: "Камышовый пруд", en: "Reed Pond" },
    description: {
      ru: "Тихий деревенский пруд. Здесь все начинают.",
      en: "A quiet village pond where everyone starts out."
    },
    minLevel: 1,
    econLevel: 2,
    reserve: false,
    castDistance: 14,
    water: "fresh",
    bgHorizon: 0.48,
    regionId: "lakeland", mapX: 0.5, mapY: 0.85,
    spawns: [
      { fishId: "crucian", weight: 40 },
      { fishId: "roach", weight: 30 },
      { fishId: "perch", weight: 20 },
      { fishId: "rudd", weight: 12 },
      { fishId: "tench", weight: 5 }
    ]
  },
  {
    id: "alder_creek",
    name: { ru: "Ольховая протока", en: "Alder Creek" },
    description: {
      ru: "Заповедник с течением. Только снасти за монеты, здесь проходят бесплатные турниры.",
      en: "A protected stream with current. Coin gear only; free tournaments are held here."
    },
    minLevel: 3,
    econLevel: 5,
    reserve: true,
    castDistance: 18,
    water: "fresh",
    bgHorizon: 0.64,
    regionId: "lakeland", mapX: 0.33, mapY: 0.71,
    spawns: [
      { fishId: "dace", weight: 30 },
      { fishId: "gudgeon", weight: 25 },
      { fishId: "chub", weight: 20 },
      { fishId: "ide", weight: 15 },
      { fishId: "perch", weight: 15 },
      { fishId: "asp", weight: 3 }
    ]
  },
  {
    id: "village_dam",
    name: { ru: "Деревенская запруда", en: "Village Dam" },
    description: {
      ru: "Запруда за околицей: кувшинки, утки и жирный карась. Попадаются линь и ротан.",
      en: "A dammed pond past the village: lilies, ducks and fat crucians. Tench and Amur sleeper turn up too."
    },
    minLevel: 5,
    econLevel: 9,
    reserve: false,
    castDistance: 16,
    water: "fresh",
    bgHorizon: 0.49,
    regionId: "lakeland", mapX: 0.46, mapY: 0.6,
    spawns: [
      { fishId: "crucian", weight: 34 },
      { fishId: "rudd", weight: 20 },
      { fishId: "tench", weight: 18 },
      { fishId: "rotan", weight: 14 },
      { fishId: "roach", weight: 14 },
      { fishId: "perch", weight: 10 },
      { fishId: "carp", weight: 3 },
      { fishId: "pike", weight: 2 }
    ]
  },
  {
    id: "mill_pool",
    name: { ru: "Мельничный омут", en: "Mill Pool" },
    description: {
      ru: "Глубокий омут у старой мельницы. Лещ, карп и щука.",
      en: "A deep pool by the old mill. Bream, carp and pike."
    },
    minLevel: 8,
    econLevel: 14,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.56,
    regionId: "lakeland", mapX: 0.3, mapY: 0.45,
    bgFocusX: 0.42,
    spawns: [
      { fishId: "bream", weight: 30 },
      { fishId: "silverbream", weight: 25 },
      { fishId: "carp", weight: 14 },
      { fishId: "tench", weight: 12 },
      { fishId: "pike", weight: 6 },
      { fishId: "perch", weight: 8 },
      { fishId: "zander", weight: 6 },
      { fishId: "eel", weight: 2 },
      { fishId: "catfish", weight: 1 }
    ]
  },
  {
    id: "mill_deep",
    boat: 1,
    name: { ru: "Мельничный омут: яма", en: "Mill Pool: The Deep" },
    description: {
      ru: "С лодки над самой ямой, куда с берега не добросить. Карп, судак и сом.",
      en: "From a boat right over the hole no shore cast can reach. Carp, zander and catfish."
    },
    minLevel: 12,
    econLevel: 24,
    reserve: false,
    castDistance: 20,
    water: "fresh",
    bgHorizon: 0.46,
    regionId: "lakeland", mapX: 0.56, mapY: 0.36,
    spawns: [
      { fishId: "carp", weight: 30 },
      { fishId: "bream", weight: 22 },
      { fishId: "zander", weight: 16 },
      { fishId: "pike", weight: 12 },
      { fishId: "tench", weight: 10 },
      { fishId: "eel", weight: 4 },
      { fishId: "catfish", weight: 4 }
    ]
  },
  {
    id: "forest_lake",
    name: { ru: "Лесное озеро", en: "Forest Lake" },
    description: {
      ru: "Тёмная вода среди ельника. Крупный окунь, щука под корягами, налим и ночной угорь.",
      en: "Dark water among the spruces. Big perch, pike under the snags, burbot and eel at night."
    },
    minLevel: 15,
    econLevel: 19,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.44,
    regionId: "lakeland", mapX: 0.34, mapY: 0.21,
    spawns: [
      { fishId: "perch", weight: 30 },
      { fishId: "rudd", weight: 18 },
      { fishId: "pike", weight: 16 },
      { fishId: "roach", weight: 12 },
      { fishId: "tench", weight: 10 },
      { fishId: "bream", weight: 10 },
      { fishId: "burbot", weight: 5 },
      { fishId: "eel", weight: 3 }
    ]
  },
  {
    id: "fish_farm",
    free: true,
    pearlFee: 15,
    name: { ru: "Зеркальные пруды", en: "Mirror Ponds" },
    description: {
      ru: "Платные пруды рыбхоза: ухоженные мостки и откормленный карп. Путёвка за жемчуг.",
      en: "Paid fish-farm ponds: tidy piers and well-fed carp. The permit costs pearls."
    },
    minLevel: 8,
    econLevel: 20,
    reserve: false,
    castDistance: 20,
    water: "fresh",
    bgHorizon: 0.47,
    regionId: "lakeland", mapX: 0.7, mapY: 0.515,
    spawns: [
      { fishId: "carp", weight: 38 },
      { fishId: "crucian", weight: 20 },
      { fishId: "tench", weight: 16 },
      { fishId: "bream", weight: 14 },
      { fishId: "rudd", weight: 6 },
      { fishId: "pike", weight: 4 },
      { fishId: "catfish", weight: 2 }
    ]
  },
  {
    id: "sand_spit",
    name: { ru: "Песчаная коса", en: "Sand Spit" },
    description: {
      ru: "Длинная отмель на быстрой воде. Вобла и чехонь стаями, на струе бьёт жерех.",
      en: "A long shoal in fast water. Shoals of vobla and sabrefish, asp striking in the current."
    },
    minLevel: 18,
    econLevel: 18,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.55,
    regionId: "bigriver", mapX: 0.5, mapY: 0.87,
    spawns: [
      { fishId: "vobla", weight: 26 },
      { fishId: "sabrefish", weight: 20 },
      { fishId: "nase", weight: 14 },
      { fishId: "roach", weight: 12 },
      { fishId: "silverbream", weight: 10 },
      { fishId: "ide", weight: 8 },
      { fishId: "asp", weight: 8 }
    ]
  },
  {
    id: "oxbow",
    name: { ru: "Старица", en: "Oxbow Lake" },
    description: {
      ru: "Старое русло в кувшинках. Тёплая стоячая вода, линь, карп и первый белый амур.",
      en: "An old river bed under water lilies. Warm still water, tench, carp and your first grass carp."
    },
    minLevel: 21,
    econLevel: 21,
    reserve: false,
    castDistance: 20,
    water: "fresh",
    bgHorizon: 0.585,
    regionId: "bigriver", mapX: 0.31, mapY: 0.73,
    spawns: [
      { fishId: "tench", weight: 22 },
      { fishId: "crucian", weight: 14 },
      { fishId: "rudd", weight: 14 },
      { fishId: "carp", weight: 14 },
      { fishId: "pike", weight: 12 },
      { fishId: "grass_carp", weight: 10 },
      { fishId: "rotan", weight: 8 },
      { fishId: "wild_carp", weight: 6 }
    ]
  },
  {
    id: "river_dam",
    name: { ru: "Плотина", en: "The Dam" },
    description: {
      ru: "Бурлящий слив под бетонной плотиной. Судак и берш у дна, жерех в пене.",
      en: "Churning spillway below a concrete dam. Zander and Volga zander near the bottom, asp in the foam."
    },
    minLevel: 24,
    econLevel: 24,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.5,
    regionId: "bigriver", mapX: 0.62, mapY: 0.6,
    spawns: [
      { fishId: "zander", weight: 22 },
      { fishId: "volga_zander", weight: 20 },
      { fishId: "bream", weight: 16 },
      { fishId: "asp", weight: 14 },
      { fishId: "sabrefish", weight: 12 },
      { fishId: "pike", weight: 8 },
      { fishId: "burbot", weight: 4 },
      { fishId: "catfish", weight: 4 }
    ]
  },
  {
    id: "fairway",
    boat: 2,
    name: { ru: "Фарватер", en: "The Fairway" },
    description: {
      ru: "Середина реки у бакенов, только с моторной лодки. Лещ, сазан, стерлядь и редкий осётр.",
      en: "Mid-river by the buoys, motorboat only. Bream, wild carp, sterlet and a rare sturgeon."
    },
    minLevel: 26,
    econLevel: 30,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.55,
    regionId: "bigriver", mapX: 0.4, mapY: 0.46,
    spawns: [
      { fishId: "bream", weight: 22 },
      { fishId: "zander", weight: 18 },
      { fishId: "volga_zander", weight: 14 },
      { fishId: "wild_carp", weight: 12 },
      { fishId: "sterlet", weight: 10 },
      { fishId: "silver_carp", weight: 8 },
      { fishId: "catfish", weight: 8 },
      { fishId: "sturgeon", weight: 2 }
    ]
  },
  {
    id: "drowned_forest",
    boat: 2,
    name: { ru: "Затопленный лес", en: "Drowned Forest" },
    description: {
      ru: "Мёртвые стволы торчат из воды. В корягах щука, сом и змееголов.",
      en: "Dead trunks rise from the water. Pike, catfish and snakehead in the snags."
    },
    minLevel: 29,
    econLevel: 33,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.5,
    regionId: "bigriver", mapX: 0.66, mapY: 0.32,
    spawns: [
      { fishId: "pike", weight: 24 },
      { fishId: "perch", weight: 18 },
      { fishId: "wild_carp", weight: 14 },
      { fishId: "tench", weight: 12 },
      { fishId: "snakehead", weight: 10 },
      { fishId: "catfish", weight: 10 },
      { fishId: "ide", weight: 8 },
      { fishId: "burbot", weight: 4 }
    ]
  },
  {
    id: "reed_delta",
    boat: 2,
    name: { ru: "Камышовая дельта", en: "Reed Delta" },
    description: {
      ru: "Лабиринт проток у устья. Сазан, амур и толстолобик, а в ямах ходит осётр.",
      en: "A maze of channels at the river mouth. Wild carp, grass carp and silver carp, sturgeon in the holes."
    },
    minLevel: 33,
    econLevel: 37,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.53,
    regionId: "bigriver", mapX: 0.46, mapY: 0.17,
    spawns: [
      { fishId: "wild_carp", weight: 20 },
      { fishId: "grass_carp", weight: 14 },
      { fishId: "silver_carp", weight: 12 },
      { fishId: "snakehead", weight: 12 },
      { fishId: "asp", weight: 10 },
      { fishId: "rudd", weight: 10 },
      { fishId: "catfish", weight: 10 },
      { fishId: "vobla", weight: 8 },
      { fishId: "sturgeon", weight: 4 }
    ]
  },
  {
    id: "merchant_wharf",
    free: true,
    pearlFee: 22,
    name: { ru: "Купеческая пристань", en: "Merchant's Wharf" },
    description: {
      ru: "Частная пристань с резным теремом и прикормленными ямами. Стерлядь, сазан и судак. Путёвка за жемчуг.",
      en: "A private wharf with a carved lodge and baited holes. Sterlet, wild carp and zander. The permit costs pearls."
    },
    minLevel: 22,
    econLevel: 32,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.56,
    regionId: "bigriver", mapX: 0.66, mapY: 0.77,
    spawns: [
      { fishId: "wild_carp", weight: 26 },
      { fishId: "sterlet", weight: 22 },
      { fishId: "volga_zander", weight: 18 },
      { fishId: "bream", weight: 14 },
      { fishId: "sabrefish", weight: 10 },
      { fishId: "asp", weight: 8 },
      { fishId: "sturgeon", weight: 2 }
    ]
  },
  {
    id: "mountain_stream",
    name: { ru: "Горная речка", en: "Mountain Stream" },
    description: {
      ru: "Быстрая прозрачная вода между валунами. Форель стоит за камнями, хариус на перекатах.",
      en: "Fast clear water among boulders. Trout hold behind the stones, grayling on the riffles."
    },
    minLevel: 28,
    econLevel: 28,
    reserve: false,
    castDistance: 18,
    water: "fresh",
    bgHorizon: 0.6,
    regionId: "highlands", mapX: 0.5, mapY: 0.86,
    spawns: [
      { fishId: "trout", weight: 28 },
      { fishId: "grayling", weight: 26 },
      { fishId: "minnow", weight: 20 },
      { fishId: "rainbow_trout", weight: 14 },
      { fishId: "chub", weight: 8 },
      { fishId: "burbot", weight: 4 }
    ]
  },
  {
    id: "glacier_lake",
    name: { ru: "Ледниковое озеро", en: "Glacier Lake" },
    description: {
      ru: "Бирюзовая вода у подножия ледника. Сиг ходит стаями, в глубине держится голец.",
      en: "Turquoise water at the foot of a glacier. Shoals of whitefish, char in the depths."
    },
    minLevel: 32,
    econLevel: 32,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.56,
    regionId: "highlands", mapX: 0.32, mapY: 0.7,
    spawns: [
      { fishId: "whitefish", weight: 28 },
      { fishId: "char", weight: 26 },
      { fishId: "trout", weight: 16 },
      { fishId: "rainbow_trout", weight: 14 },
      { fishId: "lake_trout", weight: 8 },
      { fishId: "burbot", weight: 8 }
    ]
  },
  {
    id: "rapids_canyon",
    name: { ru: "Порожистый каньон", en: "Rapids Canyon" },
    description: {
      ru: "Река ревёт между скал. Под порогами в ямах стоят ленок и кумжа.",
      en: "The river roars between the cliffs. Lenok and sea trout hold in the pools below the rapids."
    },
    minLevel: 36,
    econLevel: 36,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.5,
    regionId: "highlands", mapX: 0.64, mapY: 0.57,
    spawns: [
      { fishId: "lenok", weight: 24 },
      { fishId: "grayling", weight: 24 },
      { fishId: "rainbow_trout", weight: 18 },
      { fishId: "trout", weight: 14 },
      { fishId: "brown_trout", weight: 14 },
      { fishId: "char", weight: 6 }
    ]
  },
  {
    id: "taiga_river",
    name: { ru: "Таёжная река", en: "Taiga River" },
    description: {
      ru: "Широкая холодная река в глухой тайге. Здесь живёт таймень, хозяин этих мест.",
      en: "A wide cold river deep in the taiga. Home of the taimen, the master of these waters."
    },
    minLevel: 40,
    econLevel: 40,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.55,
    regionId: "highlands", mapX: 0.36, mapY: 0.42,
    spawns: [
      { fishId: "lenok", weight: 20 },
      { fishId: "grayling", weight: 16 },
      { fishId: "pike", weight: 16 },
      { fishId: "nelma", weight: 14 },
      { fishId: "brown_trout", weight: 12 },
      { fishId: "whitefish", weight: 10 },
      { fishId: "taimen", weight: 8 },
      { fishId: "burbot", weight: 4 }
    ]
  },
  {
    id: "crater_lake",
    boat: 2,
    name: { ru: "Озеро в кратере", en: "Crater Lake" },
    description: {
      ru: "Глубокое синее озеро в старом вулкане, только с моторной лодки. Крупная озёрная форель и голец.",
      en: "A deep blue lake in an old volcano, motorboat only. Big lake trout and char."
    },
    minLevel: 44,
    econLevel: 48,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.5,
    regionId: "highlands", mapX: 0.56, mapY: 0.23,
    spawns: [
      { fishId: "lake_trout", weight: 26 },
      { fishId: "char", weight: 24 },
      { fishId: "whitefish", weight: 18 },
      { fishId: "rainbow_trout", weight: 14 },
      { fishId: "burbot", weight: 10 },
      { fishId: "brown_trout", weight: 8 }
    ]
  },
  {
    id: "stone_abbey",
    free: true,
    pearlFee: 30,
    name: { ru: "Каменная обитель", en: "Stone Hermitage" },
    description: {
      ru: "Древняя обитель, вырубленная в скале у высокого водопада. В чаше под ним стоит крупная форель, голец и хариус. Путёвка за жемчуг.",
      en: "An ancient hermitage carved into the cliff by a tall waterfall. Big trout, char and grayling hold in the pool below. The permit costs pearls."
    },
    minLevel: 34,
    econLevel: 44,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.59,
    regionId: "highlands", mapX: 0.7, mapY: 0.4,
    spawns: [
      { fishId: "rainbow_trout", weight: 26 },
      { fishId: "brown_trout", weight: 20 },
      { fishId: "char", weight: 18 },
      { fishId: "grayling", weight: 14 },
      { fishId: "lake_trout", weight: 12 },
      { fishId: "whitefish", weight: 8 },
      { fishId: "taimen", weight: 2 }
    ]
  },
  {
    id: "stone_cape",
    name: { ru: "Каменный мыс", en: "Stone Cape" },
    description: {
      ru: "Скалистый берег открытого моря. Нужно морское удилище.",
      en: "A rocky shore on the open sea. A sea rod is required."
    },
    minLevel: 30,
    econLevel: 38,
    reserve: false,
    castDistance: 36,
    water: "sea",
    bgHorizon: 0.4,
    regionId: "seaside", mapX: 0.4, mapY: 0.86,
    spawns: [
      { fishId: "horse_mackerel", weight: 30 },
      { fishId: "mullet", weight: 24 },
      { fishId: "mackerel", weight: 20 },
      { fishId: "garfish", weight: 14 },
      { fishId: "flounder", weight: 14 },
      { fishId: "sea_bass", weight: 8 },
      { fishId: "bluefish", weight: 6 },
      { fishId: "cod", weight: 6 }
    ]
  },
  {
    id: "fishing_pier",
    name: { ru: "Рыбацкий пирс", en: "Fishing Pier" },
    description: {
      ru: "Старый деревянный пирс в бухте. Ставрида и скумбрия стаями, под сваями бычок и морской окунь.",
      en: "An old wooden pier in the bay. Shoals of horse mackerel and mackerel, goby and sea perch under the piles."
    },
    minLevel: 42,
    econLevel: 42,
    reserve: false,
    castDistance: 34,
    water: "sea",
    bgHorizon: 0.6,
    regionId: "seaside", mapX: 0.62, mapY: 0.74,
    spawns: [
      { fishId: "horse_mackerel", weight: 26 },
      { fishId: "mackerel", weight: 22 },
      { fishId: "sea_perch", weight: 18 },
      { fishId: "goby", weight: 16 },
      { fishId: "mullet", weight: 8 },
      { fishId: "garfish", weight: 8 },
      { fishId: "bluefish", weight: 6 }
    ]
  },
  {
    id: "oyster_shoal",
    boat: 3,
    name: { ru: "Устричная отмель", en: "Oyster Shoal" },
    description: {
      ru: "Мелководье с устричными банками, только с катера. Камбала, сибас и дорада, изредка калкан.",
      en: "Shallows with oyster beds, cutter only. Flounder, sea bass and gilthead, now and then a turbot."
    },
    minLevel: 46,
    econLevel: 50,
    reserve: false,
    castDistance: 40,
    water: "sea",
    bgHorizon: 0.6,
    regionId: "seaside", mapX: 0.36, mapY: 0.6,
    spawns: [
      { fishId: "flounder", weight: 22 },
      { fishId: "sea_bass", weight: 22 },
      { fishId: "gilthead", weight: 22 },
      { fishId: "mullet", weight: 12 },
      { fishId: "turbot", weight: 10 },
      { fishId: "goby", weight: 8 },
      { fishId: "bluefish", weight: 6 }
    ]
  },
  {
    id: "lighthouse_reef",
    boat: 3,
    name: { ru: "Маячный риф", en: "Lighthouse Reef" },
    description: {
      ru: "Каменная гряда под старым маяком. Треска и сайда над камнями, в расщелинах зубатка и морской угорь.",
      en: "A rocky ridge below an old lighthouse. Cod and pollock over the stones, wolffish and conger in the crevices."
    },
    minLevel: 50,
    econLevel: 54,
    reserve: false,
    castDistance: 44,
    water: "sea",
    bgHorizon: 0.53,
    regionId: "seaside", mapX: 0.63, mapY: 0.47,
    spawns: [
      { fishId: "cod", weight: 24 },
      { fishId: "sea_perch", weight: 18 },
      { fishId: "wolffish", weight: 18 },
      { fishId: "pollock", weight: 16 },
      { fishId: "conger", weight: 12 },
      { fishId: "sea_bass", weight: 8 },
      { fishId: "turbot", weight: 6 }
    ]
  },
  {
    id: "north_fjord",
    boat: 3,
    name: { ru: "Северный фьорд", en: "North Fjord" },
    description: {
      ru: "Глубокая холодная вода между отвесных скал. Треска, сайда и палтус со дна.",
      en: "Deep cold water between sheer cliffs. Cod, pollock and halibut from the bottom."
    },
    minLevel: 54,
    econLevel: 58,
    reserve: false,
    castDistance: 46,
    water: "sea",
    bgHorizon: 0.57,
    regionId: "seaside", mapX: 0.37, mapY: 0.33,
    spawns: [
      { fishId: "cod", weight: 24 },
      { fishId: "pollock", weight: 22 },
      { fishId: "wolffish", weight: 14 },
      { fishId: "sea_perch", weight: 14 },
      { fishId: "halibut", weight: 12 },
      { fishId: "mackerel", weight: 10 },
      { fishId: "conger", weight: 4 }
    ]
  },
  {
    id: "sunken_boat",
    boat: 3,
    name: { ru: "Затонувший баркас", en: "Sunken Trawler" },
    description: {
      ru: "Мачта старого баркаса торчит из воды. В его трюмах живут мурены, групер и морской чёрт.",
      en: "The mast of an old trawler sticks out of the water. Morays, grouper and monkfish live in its holds."
    },
    minLevel: 58,
    econLevel: 62,
    reserve: false,
    castDistance: 46,
    water: "sea",
    bgHorizon: 0.62,
    regionId: "seaside", mapX: 0.6, mapY: 0.19,
    spawns: [
      { fishId: "moray", weight: 20 },
      { fishId: "monkfish", weight: 16 },
      { fishId: "grouper", weight: 14 },
      { fishId: "conger", weight: 14 },
      { fishId: "cod", weight: 14 },
      { fishId: "sea_bass", weight: 12 },
      { fishId: "sea_perch", weight: 10 }
    ]
  },
  {
    id: "pearl_lagoon",
    free: true,
    pearlFee: 38,
    name: { ru: "Жемчужная лагуна", en: "Pearl Lagoon" },
    description: {
      ru: "Скрытая бухта за каменной аркой, где на сваях живут ловцы жемчуга. Дорадо, сибас и групер. Путёвка за жемчуг.",
      en: "A hidden cove behind a stone arch where pearl divers live on stilts. Gilthead, sea bass and grouper. The permit costs pearls."
    },
    minLevel: 48,
    econLevel: 56,
    reserve: false,
    castDistance: 24,
    water: "sea",
    bgHorizon: 0.42,
    regionId: "seaside", mapX: 0.7, mapY: 0.6,
    spawns: [
      { fishId: "gilthead", weight: 26 },
      { fishId: "sea_bass", weight: 22 },
      { fishId: "turbot", weight: 14 },
      { fishId: "bluefish", weight: 12 },
      { fishId: "mullet", weight: 12 },
      { fishId: "grouper", weight: 10 },
      { fishId: "halibut", weight: 4 }
    ]
  },
  {
    id: "muddy_river",
    name: { ru: "Мутная река", en: "Muddy River" },
    description: {
      ru: "Широкая бурая река под стеной джунглей. Пираньи хватают всё, что упало в воду.",
      en: "A wide brown river under a wall of jungle. Piranhas grab anything that hits the water."
    },
    minLevel: 48,
    econLevel: 48,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.358,
    regionId: "jungle", mapX: 0.5, mapY: 0.86,
    spawns: [
      { fishId: "piranha", weight: 30 },
      { fishId: "pacu", weight: 22 },
      { fishId: "peacock_bass", weight: 16 },
      { fishId: "arowana", weight: 12 },
      { fishId: "tiger_catfish", weight: 10 },
      { fishId: "black_piranha", weight: 6 },
      { fishId: "electric_eel", weight: 4 }
    ]
  },
  {
    id: "flooded_jungle",
    boat: 2,
    name: { ru: "Затопленные джунгли", en: "Flooded Jungle" },
    description: {
      ru: "В сезон дождей река заходит в лес. Между стволами охотятся аравана и паяра, только с лодки.",
      en: "In the rainy season the river floods the forest. Arowana and payara hunt between the trunks, boat only."
    },
    minLevel: 55,
    econLevel: 55,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.577,
    regionId: "jungle", mapX: 0.33, mapY: 0.69,
    spawns: [
      { fishId: "arowana", weight: 24 },
      { fishId: "pacu", weight: 18 },
      { fishId: "payara", weight: 16 },
      { fishId: "peacock_bass", weight: 14 },
      { fishId: "piranha", weight: 12 },
      { fishId: "redtail", weight: 10 },
      { fishId: "tiger_catfish", weight: 4 },
      { fishId: "arapaima", weight: 2 }
    ]
  },
  {
    id: "rainbow_falls",
    name: { ru: "Водопад Трёх Радуг", en: "Three Rainbows Falls" },
    description: {
      ru: "Три каскада падают в глубокую чашу, и в брызгах стоят радуги. Под струёй бьёт золотой дорадо.",
      en: "Three cascades drop into a deep bowl with rainbows in the spray. Golden dorado strike under the falls."
    },
    minLevel: 62,
    econLevel: 62,
    reserve: false,
    castDistance: 28,
    water: "fresh",
    bgHorizon: 0.40726159230096237,
    regionId: "jungle", mapX: 0.6, mapY: 0.42,
    spawns: [
      { fishId: "golden_dorado", weight: 22 },
      { fishId: "tiger_catfish", weight: 20 },
      { fishId: "payara", weight: 16 },
      { fishId: "motoro", weight: 16 },
      { fishId: "peacock_bass", weight: 14 },
      { fishId: "pacu", weight: 8 },
      { fishId: "redtail", weight: 4 }
    ]
  },
  {
    id: "black_lake",
    boat: 3,
    name: { ru: "Чёрное озеро", en: "Black Lake" },
    description: {
      ru: "Тёмное, как чай, лесное озеро. В его глубине живут арапайма и огромная пираиба.",
      en: "A forest lake dark as tea. Arapaima and the huge piraiba live in its depths."
    },
    minLevel: 66,
    econLevel: 66,
    reserve: false,
    castDistance: 30,
    water: "fresh",
    bgHorizon: 0.52,
    regionId: "jungle", mapX: 0.36, mapY: 0.24,
    spawns: [
      { fishId: "redtail", weight: 20 },
      { fishId: "tiger_catfish", weight: 18 },
      { fishId: "electric_eel", weight: 16 },
      { fishId: "motoro", weight: 14 },
      { fishId: "black_piranha", weight: 14 },
      { fishId: "arowana", weight: 8 },
      { fishId: "arapaima", weight: 6 },
      { fishId: "piraiba", weight: 4 }
    ]
  },
  {
    id: "jaguar_temple",
    free: true,
    pearlFee: 42,
    name: { ru: "Храм ягуара", en: "Jaguar Temple" },
    description: {
      ru: "Затерянный в джунглях древний храм над изумрудной лагуной. Рыбу здесь не тревожили веками. Путёвка за жемчуг.",
      en: "An ancient temple lost in the jungle above an emerald lagoon. Its fish have been left alone for centuries. The permit costs pearls."
    },
    minLevel: 58,
    econLevel: 70,
    reserve: false,
    castDistance: 28,
    water: "fresh",
    bgHorizon: 0.48214285714285715,
    regionId: "jungle", mapX: 0.7, mapY: 0.62,
    spawns: [
      { fishId: "peacock_bass", weight: 22 },
      { fishId: "arowana", weight: 18 },
      { fishId: "golden_dorado", weight: 18 },
      { fishId: "payara", weight: 14 },
      { fishId: "pacu", weight: 10 },
      { fishId: "redtail", weight: 8 },
      { fishId: "motoro", weight: 6 },
      { fishId: "arapaima", weight: 4 }
    ]
  },
  {
    id: "glow_lagoon",
    free: true,
    pearlFee: 48,
    name: { ru: "Светящаяся лагуна", en: "Glowing Lagoon" },
    description: {
      ru: "Скрытый ночной грот, где вода сама светится бирюзой под гигантскими грибами. На свет выходит редкая рыба. Путёвка за жемчуг.",
      en: "A hidden night grotto where the water glows turquoise under giant mushrooms. Rare fish rise to the light. The permit costs pearls."
    },
    minLevel: 64,
    econLevel: 76,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.5301768990634755,
    regionId: "jungle", mapX: 0.3, mapY: 0.47,
    spawns: [
      { fishId: "electric_eel", weight: 22 },
      { fishId: "arowana", weight: 18 },
      { fishId: "motoro", weight: 16 },
      { fishId: "black_piranha", weight: 14 },
      { fishId: "peacock_bass", weight: 12 },
      { fishId: "golden_dorado", weight: 10 },
      { fishId: "redtail", weight: 5 },
      { fishId: "piraiba", weight: 3 }
    ]
  },
  {
    id: "open_sea",
    name: { ru: "Открытое море", en: "Open Sea" },
    description: {
      ru: "Выход на катере за горизонт. Тунец, меч-рыба и марлин.",
      en: "A boat trip beyond the horizon. Tuna, swordfish and marlin."
    },
    minLevel: 60,
    boat: 4,
    econLevel: 68,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.36,
    regionId: "deepsea", mapX: 0.5, mapY: 0.86,
    spawns: [
      { fishId: "mackerel", weight: 20 },
      { fishId: "bluefish", weight: 20 },
      { fishId: "bonito", weight: 18 },
      { fishId: "cod", weight: 14 },
      { fishId: "tuna", weight: 12 },
      { fishId: "blue_shark", weight: 6 },
      { fishId: "swordfish", weight: 5 },
      { fishId: "marlin", weight: 3 }
    ]
  },
  {
    id: "tuna_bank",
    boat: 4,
    name: { ru: "Тунцовая банка", en: "Tuna Bank" },
    description: {
      ru: "Подводная гора, над которой кипит вода от тунцовых стай.",
      en: "A seamount where the water boils with tuna schools."
    },
    minLevel: 64,
    econLevel: 72,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.38,
    regionId: "deepsea", mapX: 0.33, mapY: 0.71,
    spawns: [
      { fishId: "bonito", weight: 26 },
      { fishId: "albacore", weight: 24 },
      { fishId: "yellowfin", weight: 22 },
      { fishId: "mackerel", weight: 12 },
      { fishId: "tuna", weight: 10 },
      { fishId: "wahoo", weight: 6 }
    ]
  },
  {
    id: "sargasso",
    boat: 4,
    name: { ru: "Море водорослей", en: "Sea of Weeds" },
    description: {
      ru: "Плавучие поля золотых водорослей. Под ними прячутся махи-махи и огромная рыба-луна.",
      en: "Floating fields of golden weed. Mahi-mahi and the huge sunfish hide beneath."
    },
    minLevel: 68,
    econLevel: 76,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.43,
    regionId: "deepsea", mapX: 0.64, mapY: 0.56,
    spawns: [
      { fishId: "flying_fish", weight: 24 },
      { fishId: "mahi", weight: 26 },
      { fishId: "bonito", weight: 16 },
      { fishId: "wahoo", weight: 14 },
      { fishId: "yellowfin", weight: 12 },
      { fishId: "sunfish", weight: 4 },
      { fishId: "blue_shark", weight: 4 }
    ]
  },
  {
    id: "volcano_isle",
    boat: 4,
    name: { ru: "Вулканический остров", en: "Volcano Isle" },
    description: {
      ru: "Чёрные скалы и дымящийся конус. У рифа охотятся каранксы и барракуды.",
      en: "Black rocks and a smoking cone. Trevally and barracuda hunt along the reef."
    },
    minLevel: 72,
    econLevel: 80,
    reserve: false,
    castDistance: 55,
    water: "sea",
    bgHorizon: 0.365,
    regionId: "deepsea", mapX: 0.36, mapY: 0.4,
    spawns: [
      { fishId: "red_snapper", weight: 28 },
      { fishId: "barracuda", weight: 24 },
      { fishId: "trevally", weight: 18 },
      { fishId: "mahi", weight: 12 },
      { fishId: "wahoo", weight: 10 },
      { fishId: "grouper", weight: 8 }
    ]
  },
  {
    id: "shark_shoal",
    boat: 4,
    name: { ru: "Акулья отмель", en: "Shark Shoal" },
    description: {
      ru: "Мелководье посреди океана, куда сходятся акулы со всей округи.",
      en: "A shallow in the middle of the ocean where sharks gather from all around."
    },
    minLevel: 76,
    econLevel: 84,
    reserve: false,
    castDistance: 55,
    water: "sea",
    bgHorizon: 0.43,
    regionId: "deepsea", mapX: 0.6, mapY: 0.22,
    spawns: [
      { fishId: "blue_shark", weight: 26 },
      { fishId: "barracuda", weight: 20 },
      { fishId: "trevally", weight: 16 },
      { fishId: "hammerhead", weight: 14 },
      { fishId: "mako", weight: 12 },
      { fishId: "yellowfin", weight: 8 },
      { fishId: "tiger_shark", weight: 4 }
    ]
  },
  {
    id: "ocean_edge",
    free: true,
    pearlFee: 45,
    name: { ru: "Край океана", en: "Ocean's Edge" },
    description: {
      ru: "Море здесь срывается в бездонный провал, и над ним стоит столб тумана. У самой кромки кружат тунец и ваху. Путёвка за жемчуг.",
      en: "Here the sea pours into a bottomless chasm under a pillar of mist. Tuna and wahoo circle right at the rim. The permit costs pearls."
    },
    minLevel: 66,
    econLevel: 78,
    reserve: false,
    castDistance: 40,
    water: "sea",
    bgHorizon: 0.39,
    regionId: "deepsea", mapX: 0.3, mapY: 0.55,
    spawns: [
      { fishId: "yellowfin", weight: 24 },
      { fishId: "mahi", weight: 20 },
      { fishId: "bonito", weight: 18 },
      { fishId: "wahoo", weight: 14 },
      { fishId: "barracuda", weight: 12 },
      { fishId: "albacore", weight: 8 },
      { fishId: "swordfish", weight: 4 }
    ]
  },
  {
    id: "mangrove_lagoon",
    boat: 3,
    name: { ru: "Мангровая лагуна", en: "Mangrove Lagoon" },
    description: {
      ru: "Тихая тёплая лагуна среди мангровых корней. На мелководье ходят альбула и снук, а в протоках бьёт тарпон.",
      en: "A calm warm lagoon among mangrove roots. Bonefish and snook cruise the flats, tarpon strike in the channels."
    },
    minLevel: 70,
    econLevel: 78,
    reserve: false,
    castDistance: 45,
    water: "sea",
    bgHorizon: 0.395,
    regionId: "tropics", mapX: 0.5, mapY: 0.86,
    spawns: [
      { fishId: "snook", weight: 28 },
      { fishId: "bonefish", weight: 22 },
      { fishId: "permit", weight: 16 },
      { fishId: "barracuda", weight: 12 },
      { fishId: "parrotfish", weight: 10 },
      { fishId: "red_snapper", weight: 6 },
      { fishId: "tarpon", weight: 6 }
    ]
  },
  {
    id: "coral_atoll",
    boat: 4,
    name: { ru: "Коралловый атолл", en: "Coral Atoll" },
    description: {
      ru: "Кольцо белого песка вокруг бирюзовой воды. На рифе живут групер и огромная рыба-наполеон.",
      en: "A ring of white sand around turquoise water. Grouper and the huge Napoleon wrasse live on the reef."
    },
    minLevel: 74,
    econLevel: 82,
    reserve: false,
    castDistance: 50,
    water: "sea",
    bgHorizon: 0.355,
    regionId: "tropics", mapX: 0.32, mapY: 0.7,
    spawns: [
      { fishId: "parrotfish", weight: 26 },
      { fishId: "red_snapper", weight: 20 },
      { fishId: "grouper", weight: 16 },
      { fishId: "barracuda", weight: 14 },
      { fishId: "trevally", weight: 12 },
      { fishId: "permit", weight: 8 },
      { fishId: "napoleon", weight: 4 }
    ]
  },
  {
    id: "marlin_ridge",
    boat: 5,
    name: { ru: "Марлиновая гряда", en: "Marlin Ridge" },
    description: {
      ru: "Подводный хребет на границе синей воды. Здесь проходят марлины, ваху и тунцы.",
      en: "An undersea ridge at the edge of the blue water. Marlin, wahoo and tuna pass through here."
    },
    minLevel: 80,
    econLevel: 88,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.44,
    regionId: "tropics", mapX: 0.64, mapY: 0.54,
    spawns: [
      { fishId: "wahoo", weight: 24 },
      { fishId: "yellowfin", weight: 22 },
      { fishId: "mahi", weight: 18 },
      { fishId: "striped_marlin", weight: 16 },
      { fishId: "tuna", weight: 10 },
      { fishId: "roosterfish", weight: 6 },
      { fishId: "marlin", weight: 4 }
    ]
  },
  {
    id: "galleon_reef",
    boat: 5,
    name: { ru: "Риф затонувшего галеона", en: "Sunken Galleon Reef" },
    description: {
      ru: "Мачты старого галеона торчат из воды над рифом. В трюмах стоит опах и ходит рыба-меч.",
      en: "The masts of an old galleon rise from the water above the reef. Opah hold in its holds and swordfish patrol."
    },
    minLevel: 84,
    econLevel: 92,
    reserve: false,
    castDistance: 55,
    water: "sea",
    bgHorizon: 0.3491921005385996,
    regionId: "tropics", mapX: 0.36, mapY: 0.38,
    spawns: [
      { fishId: "grouper", weight: 22 },
      { fishId: "trevally", weight: 20 },
      { fishId: "roosterfish", weight: 18 },
      { fishId: "tarpon", weight: 14 },
      { fishId: "napoleon", weight: 10 },
      { fishId: "opah", weight: 8 },
      { fishId: "swordfish", weight: 8 }
    ]
  },
  {
    id: "sailfish_isle",
    boat: 5,
    name: { ru: "Остров парусников", en: "Sailfish Isle" },
    description: {
      ru: "Крайний остров архипелага. Парусники гоняют стаи у самой поверхности, а в глубине ходит чёрный марлин.",
      en: "The last island of the archipelago. Sailfish chase bait at the surface and the black marlin hunts in the deep."
    },
    minLevel: 88,
    econLevel: 96,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.525,
    regionId: "tropics", mapX: 0.44, mapY: 0.2,
    spawns: [
      { fishId: "sailfish", weight: 26 },
      { fishId: "wahoo", weight: 20 },
      { fishId: "yellowfin", weight: 18 },
      { fishId: "striped_marlin", weight: 16 },
      { fishId: "roosterfish", weight: 10 },
      { fishId: "marlin", weight: 6 },
      { fishId: "black_marlin", weight: 4 }
    ]
  },
  {
    id: "sky_falls",
    free: true,
    pearlFee: 54,
    name: { ru: "Небесные водопады", en: "Sky Falls" },
    description: {
      ru: "Над морем парят острова, и с них прямо в океан падают водопады. Там, где вода бьёт в море, собирается крупная рыба. Путёвка за жемчуг.",
      en: "Islands float above the sea and their waterfalls pour straight into the ocean. Big fish gather where the water hits the sea. The permit costs pearls."
    },
    minLevel: 78,
    econLevel: 90,
    reserve: false,
    castDistance: 45,
    water: "sea",
    bgHorizon: 0.4375,
    regionId: "tropics", mapX: 0.7, mapY: 0.34,
    spawns: [
      { fishId: "permit", weight: 20 },
      { fishId: "trevally", weight: 18 },
      { fishId: "roosterfish", weight: 16 },
      { fishId: "tarpon", weight: 14 },
      { fishId: "sailfish", weight: 12 },
      { fishId: "napoleon", weight: 10 },
      { fishId: "striped_marlin", weight: 6 },
      { fishId: "opah", weight: 4 }
    ]
  },
  {
    id: "frozen_lake",
    name: { ru: "Замёрзшее озеро", en: "Frozen Lake" },
    description: {
      ru: "Тихое озеро под снегом у домика с дымком из трубы. В полынье берёт ледяной окунь и снежная плотва.",
      en: "A quiet snowbound lake by a cabin with a smoking chimney. Ice perch and snow roach bite in the open water."
    },
    minLevel: 22,
    econLevel: 22,
    reserve: false,
    castDistance: 20,
    water: "fresh",
    bgHorizon: 0.585,
    regionId: "winter", mapX: 0.5, mapY: 0.86,
    spawns: [
      { fishId: "snow_roach", weight: 30 },
      { fishId: "ice_perch", weight: 28 },
      { fishId: "frost_ruffe", weight: 24 },
      { fishId: "perch", weight: 10 },
      { fishId: "snowman_perch", weight: 8 }
    ]
  },
  {
    id: "aurora_hole",
    name: { ru: "Прорубь под сиянием", en: "Aurora Ice Hole" },
    description: {
      ru: "Полярная ночь, над прорубью горит северное сияние. На его свет поднимается сияющий голец.",
      en: "Polar night with the northern lights above the ice hole. Glowing char rise to their light."
    },
    minLevel: 35,
    econLevel: 35,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.6,
    regionId: "winter", mapX: 0.33, mapY: 0.7,
    spawns: [
      { fishId: "moon_smelt", weight: 28 },
      { fishId: "polar_whitefish", weight: 24 },
      { fishId: "glow_char", weight: 22 },
      { fishId: "ice_perch", weight: 14 },
      { fishId: "snowman_perch", weight: 6 },
      { fishId: "aurora_fish", weight: 6 }
    ]
  },
  {
    id: "ice_grotto",
    name: { ru: "Ледяной грот", en: "Ice Grotto" },
    description: {
      ru: "Пещера из голубого льда с подземным озером. Среди сосулек стоит хрустальная щука.",
      en: "A cave of blue ice with an underground lake. The crystal pike waits among the icicles."
    },
    minLevel: 52,
    econLevel: 52,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.54,
    regionId: "winter", mapX: 0.64, mapY: 0.56,
    spawns: [
      { fishId: "icicle_fish", weight: 28 },
      { fishId: "glass_burbot", weight: 22 },
      { fishId: "polar_whitefish", weight: 16 },
      { fishId: "glow_char", weight: 14 },
      { fishId: "crystal_pike", weight: 14 },
      { fishId: "aurora_fish", weight: 6 }
    ]
  },
  {
    id: "stargazer_hole",
    name: { ru: "Полынья Звездочёта", en: "Stargazer's Polynya" },
    description: {
      ru: "Старая башня звездочёта на скале над незамерзающей полыньёй. В воде отражаются созвездия, и по ним ходит звёздный осётр.",
      en: "An old stargazer's tower on a rock above water that never freezes. Constellations reflect in it and the star sturgeon follows them."
    },
    minLevel: 70,
    econLevel: 70,
    refKind: "spin",
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.469,
    regionId: "winter", mapX: 0.38, mapY: 0.38,
    spawns: [
      { fishId: "rime_fish", weight: 28 },
      { fishId: "blizzard_nelma", weight: 24 },
      { fishId: "glass_burbot", weight: 16 },
      { fishId: "crystal_pike", weight: 14 },
      { fishId: "glow_char", weight: 10 },
      { fishId: "star_sturgeon", weight: 8 }
    ]
  },
  {
    id: "sleeping_ice",
    name: { ru: "Озеро Спящего Льда", en: "Lake of Sleeping Ice" },
    description: {
      ru: "Край вечной зимы. Подо льдом дремлет Хозяин льда, а рядом с ним играет снежный кит-малыш.",
      en: "The land of endless winter. The Lord of the Ice sleeps below and a snow whale calf plays beside him."
    },
    minLevel: 90,
    econLevel: 90,
    refKind: "spin",
    reserve: false,
    castDistance: 28,
    water: "fresh",
    bgHorizon: 0.435,
    regionId: "winter", mapX: 0.58, mapY: 0.2,
    spawns: [
      { fishId: "rime_fish", weight: 26 },
      { fishId: "blizzard_nelma", weight: 24 },
      { fishId: "blizzard_taimen", weight: 18 },
      { fishId: "ice_dragon", weight: 16 },
      { fishId: "crystal_pike", weight: 10 },
      { fishId: "snow_whale", weight: 4 },
      { fishId: "ice_lord", weight: 2 }
    ]
  },
  {
    id: "crystal_palace",
    free: true,
    pearlFee: 45,
    name: { ru: "Хрустальный дворец", en: "Crystal Palace" },
    description: {
      ru: "Дворец из чистого льда светится изнутри посреди замёрзшего моря. Во рву под его стенами живёт рыба, которой нет больше нигде. Путёвка за жемчуг.",
      en: "A palace of pure ice glows from within in the middle of a frozen sea. Fish found nowhere else live in the moat under its walls. The permit costs pearls."
    },
    minLevel: 60,
    econLevel: 72,
    refKind: "spin",
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.492,
    regionId: "winter", mapX: 0.66, mapY: 0.37,
    spawns: [
      { fishId: "glow_char", weight: 22 },
      { fishId: "rime_fish", weight: 18 },
      { fishId: "crystal_pike", weight: 16 },
      { fishId: "blizzard_nelma", weight: 14 },
      { fishId: "aurora_fish", weight: 12 },
      { fishId: "snowman_perch", weight: 8 },
      { fishId: "ice_dragon", weight: 6 },
      { fishId: "star_sturgeon", weight: 4 }
    ]
  },
  {
    id: "ghost_town",
    feeMult: 20,
    name: { ru: "Мёртвый город", en: "Dead City" },
    description: {
      ru: "Пустой город на краю Зоны. С набережной видна старая станция за рекой, а в затоне у домов уже клюёт первая рыба-мутант. Путёвка дорогая, зато улов здесь стоит заметно больше.",
      en: "An empty city on the edge of the Zone. The old power station is visible across the river, and the first mutant fish already bite in the backwater by the houses. The permit is expensive, but the catch here is worth far more."
    },
    minLevel: 25,
    econLevel: 35,
    reserve: false,
    castDistance: 20,
    water: "fresh",
    bgHorizon: 0.453,
    regionId: "zone", mapX: 0.7, mapY: 0.68,
    spawns: [
      { fishId: "rust_roach", weight: 30 },
      { fishId: "two_head_ruffe", weight: 26 },
      { fishId: "three_eyed_perch", weight: 24 },
      { fishId: "toothy_crucian", weight: 14 },
      { fishId: "glow_bream", weight: 6 }
    ]
  },
  {
    id: "rusty_canal",
    free: true,
    pearlFee: 30,
    name: { ru: "Ржавый канал", en: "Rusty Canal" },
    description: {
      ru: "Заброшенный канал у старой станции. Из труб течёт тёплая зелёная вода, и рыба в ней выросла не такой, как везде. Вход по пропуску за жемчуг.",
      en: "An abandoned canal by an old station. Warm green water runs from the pipes, and the fish in it grew up unlike anywhere else. Entry by a pearl pass."
    },
    minLevel: 45,
    econLevel: 55,
    reserve: false,
    castDistance: 22,
    water: "fresh",
    bgHorizon: 0.4575,
    regionId: "zone", mapX: 0.5, mapY: 0.84,
    spawns: [
      { fishId: "rust_roach", weight: 28 },
      { fishId: "two_head_ruffe", weight: 24 },
      { fishId: "three_eyed_perch", weight: 22 },
      { fishId: "toothy_crucian", weight: 14 },
      { fishId: "glow_bream", weight: 8 },
      { fishId: "spiky_pike", weight: 4 }
    ]
  },
  {
    id: "drowned_funfair",
    free: true,
    pearlFee: 40,
    refKind: "spin",
    name: { ru: "Затонувшая ярмарка", en: "Drowned Funfair" },
    description: {
      ru: "Парк развлечений ушёл под воду. Между каруселью и ржавыми горками ходит панцирный карп, а в кабинках прячется угорь-гидра. Вход по пропуску за жемчуг.",
      en: "A funfair that sank under water. Armored carp cruise between the carousel and the rusty coaster, and the hydra eel hides in the cabins. Entry by a pearl pass."
    },
    minLevel: 58,
    econLevel: 68,
    reserve: false,
    castDistance: 24,
    water: "fresh",
    bgHorizon: 0.406,
    regionId: "zone", mapX: 0.34, mapY: 0.62,
    spawns: [
      { fishId: "toothy_crucian", weight: 24 },
      { fishId: "glow_bream", weight: 22 },
      { fishId: "shell_carp", weight: 18 },
      { fishId: "spiky_pike", weight: 16 },
      { fishId: "hydra_eel", weight: 12 },
      { fishId: "tentacle_catfish", weight: 8 }
    ]
  },
  {
    id: "meteor_crater",
    free: true,
    pearlFee: 50,
    refKind: "spin",
    name: { ru: "Метеоритный кратер", en: "Meteor Crater" },
    description: {
      ru: "Озеро в воронке от упавшего метеорита. Со дна светят фиолетовые кристаллы, и рыба вокруг них сама стала наполовину камнем. Вход по пропуску за жемчуг.",
      en: "A lake in the crater of a fallen meteorite. Violet crystals glow from the bottom, and the fish around them turned half to stone. Entry by a pearl pass."
    },
    minLevel: 72,
    econLevel: 82,
    reserve: false,
    castDistance: 26,
    water: "fresh",
    bgHorizon: 0.36,
    regionId: "zone", mapX: 0.64, mapY: 0.42,
    spawns: [
      { fishId: "glow_bream", weight: 22 },
      { fishId: "crystal_zander", weight: 22 },
      { fishId: "shell_carp", weight: 16 },
      { fishId: "hydra_eel", weight: 14 },
      { fishId: "tentacle_catfish", weight: 12 },
      { fishId: "neon_sturgeon", weight: 8 },
      { fishId: "meteor_fish", weight: 6 }
    ]
  },
  {
    id: "zone_heart",
    free: true,
    pearlFee: 60,
    refKind: "spin",
    name: { ru: "Сердце Зоны", en: "Heart of the Zone" },
    description: {
      ru: "В самом центре Зоны над водой висит светящаяся аномалия, а камни вокруг неё парят в воздухе. Здесь живёт Левиафан. Вход по пропуску за жемчуг.",
      en: "At the very centre of the Zone a glowing anomaly hangs over the water and the rocks around it float in the air. The Leviathan lives here. Entry by a pearl pass."
    },
    minLevel: 86,
    econLevel: 96,
    reserve: false,
    castDistance: 28,
    water: "fresh",
    bgHorizon: 0.43,
    regionId: "zone", mapX: 0.46, mapY: 0.2,
    spawns: [
      { fishId: "crystal_zander", weight: 24 },
      { fishId: "hydra_eel", weight: 20 },
      { fishId: "tentacle_catfish", weight: 18 },
      { fishId: "neon_sturgeon", weight: 16 },
      { fishId: "meteor_fish", weight: 10 },
      { fishId: "anomaly_fish", weight: 8 },
      { fishId: "zone_leviathan", weight: 4 }
    ]
  },
  {
    id: "storm_cape",
    boat: 5,
    name: { ru: "Мыс Бурь", en: "Cape of Storms" },
    description: {
      ru: "Последний мыс на карте. Чёрные скалы, волны с дом и гроза, которая не кончается. Под скалами стоит палтус и ходит полярная акула.",
      en: "The last cape on the map. Black cliffs, waves as tall as houses and a storm that never ends. Halibut lie under the rocks and the polar shark patrols."
    },
    minLevel: 90,
    econLevel: 98,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.515,
    regionId: "worldsend", mapX: 0.5, mapY: 0.84,
    spawns: [
      { fishId: "cod", weight: 24 },
      { fishId: "wolffish", weight: 22 },
      { fishId: "halibut", weight: 18 },
      { fishId: "tuna", weight: 14 },
      { fishId: "anglerfish", weight: 12 },
      { fishId: "mako", weight: 6 },
      { fishId: "greenland_shark", weight: 4 }
    ]
  },
  {
    id: "whale_graveyard",
    boat: 5,
    name: { ru: "Кладбище китов", en: "Whale Graveyard" },
    description: {
      ru: "Из тумана поднимаются рёбра древних китов размером с собор. Между костями плавает рыба-призрак.",
      en: "Ribs of ancient whales the size of cathedrals rise from the fog. Ghostfish drift between the bones."
    },
    minLevel: 94,
    econLevel: 101,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.476,
    regionId: "worldsend", mapX: 0.34, mapY: 0.66,
    spawns: [
      { fishId: "anglerfish", weight: 24 },
      { fishId: "abyss_eel", weight: 22 },
      { fishId: "ghost_fish", weight: 18 },
      { fishId: "bone_tuna", weight: 16 },
      { fishId: "oarfish", weight: 10 },
      { fishId: "greenland_shark", weight: 6 },
      { fishId: "giant_squid", weight: 4 }
    ]
  },
  {
    id: "last_lighthouse",
    free: true,
    pearlFee: 66,
    name: { ru: "Последний маяк", en: "The Last Lighthouse" },
    description: {
      ru: "Исполинский маяк на скале, за которой карта кончается. Его луч уходит в звёзды и собирает рыбу со всех морей. Вход по пропуску за жемчуг.",
      en: "A colossal lighthouse on the rock where the map ends. Its beam reaches the stars and gathers fish from every sea. Entry by a pearl pass."
    },
    minLevel: 95,
    econLevel: 108,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.4517,
    regionId: "worldsend", mapX: 0.68, mapY: 0.54,
    spawns: [
      { fishId: "star_ray", weight: 22 },
      { fishId: "ghost_fish", weight: 18 },
      { fishId: "bone_tuna", weight: 16 },
      { fishId: "oarfish", weight: 14 },
      { fishId: "swordfish", weight: 12 },
      { fishId: "giant_squid", weight: 8 },
      { fishId: "great_white", weight: 6 },
      { fishId: "lighthouse_keeper", weight: 4 }
    ]
  },
  {
    id: "sunken_colossus",
    boat: 5,
    name: { ru: "Затонувший колосс", en: "The Sunken Colossus" },
    description: {
      ru: "Из океана поднимаются голова и рука с трезубцем: статуя морского бога высотой с гору, поставленная неизвестно кем. В её тени держится каменный групер и большая белая акула.",
      en: "A head and a hand with a trident rise from the ocean: a statue of a sea god as tall as a mountain, raised by no one knows whom. Stone grouper and the great white keep to its shadow."
    },
    minLevel: 97,
    econLevel: 104,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.508,
    regionId: "worldsend", mapX: 0.38, mapY: 0.4,
    spawns: [
      { fishId: "ember_fish", weight: 26 },
      { fishId: "lava_grouper", weight: 24 },
      { fishId: "swordfish", weight: 16 },
      { fishId: "tuna", weight: 14 },
      { fishId: "mako", weight: 10 },
      { fishId: "tiger_shark", weight: 6 },
      { fishId: "great_white", weight: 4 }
    ]
  },
  {
    id: "the_abyss",
    boat: 5,
    name: { ru: "Бездна", en: "The Abyss" },
    description: {
      ru: "Гигантский водоворот в конце всех морей. Тот, кто живёт в его глубине, топил корабли ещё до первых карт.",
      en: "A giant maelstrom at the end of all seas. What lives in its depths sank ships before the first maps were drawn."
    },
    minLevel: 100,
    econLevel: 107,
    reserve: false,
    castDistance: 60,
    water: "sea",
    bgHorizon: 0.417,
    regionId: "worldsend", mapX: 0.56, mapY: 0.2,
    spawns: [
      { fishId: "abyss_eel", weight: 24 },
      { fishId: "ghost_fish", weight: 20 },
      { fishId: "oarfish", weight: 18 },
      { fishId: "giant_squid", weight: 14 },
      { fishId: "swordfish", weight: 12 },
      { fishId: "great_white", weight: 8 },
      { fishId: "kraken", weight: 4 }
    ]
  }
];

export const LOCATIONS: Location[] = RAW.map(({ free, feeMult, ...l }) => ({ ...l, dailyFee: free ? 0 : permitPrice(l.econLevel) * (feeMult ?? 1) }));

export const LOCATION_BY_ID: Record<string, Location> = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));

/** Регионы карты мира. Новый регион: добавить сюда и указать его regionId у локаций. Картинка карты: apps/web/public/maps/<id>.jpg */
/** Регионы на карте мира (ширина карты вдвое больше высоты экрана). С soon: в планах, локаций пока нет. */
export const REGIONS: Region[] = [
  { id: "lakeland", name: { ru: "Озёрный край", en: "Lake Country" }, worldX: 0.2, worldY: 0.68 },
  { id: "bigriver", name: { ru: "Большая река", en: "Big River" }, worldX: 0.335, worldY: 0.51 },
  { id: "highlands", name: { ru: "Горный край", en: "Highlands" }, worldX: 0.235, worldY: 0.33, tint: "#8d8f86" },
  { id: "seaside", name: { ru: "Морское побережье", en: "Sea Coast" }, worldX: 0.455, worldY: 0.38, tint: "#4f97b6" },
  { id: "jungle", name: { ru: "Джунгли", en: "Jungle" }, worldX: 0.7, worldY: 0.72, tint: "#3f8a4e" },
  { id: "deepsea", name: { ru: "Открытое море", en: "Open Sea" }, worldX: 0.555, worldY: 0.62, tint: "#2a5f8a" },
  { id: "tropics", name: { ru: "Тропики", en: "Tropics" }, worldX: 0.81, worldY: 0.44, tint: "#e0b45a" },
  { id: "winter", name: { ru: "Зимняя сказка", en: "Winter Tale" }, worldX: 0.6, worldY: 0.3, tint: "#bfe0f2" },
  { id: "zone", name: { ru: "Запретная зона", en: "Forbidden Zone" }, worldX: 0.085, worldY: 0.47, tint: "#7a8a52" },
  { id: "worldsend", name: { ru: "Край света", en: "World's End" }, worldX: 0.915, worldY: 0.7, tint: "#5a4a6a" }
];
