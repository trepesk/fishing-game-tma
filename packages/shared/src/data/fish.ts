import type { Fish } from "../types";

export const FISH: Fish[] = [
  { id: "crucian", name: { ru: "Карась", en: "Crucian carp" }, minKg: 0.1, maxKg: 1.2, pricePerKg: 18, power: 0.2, rarity: 1 },
  { id: "roach", name: { ru: "Плотва", en: "Roach" }, minKg: 0.05, maxKg: 0.8, pricePerKg: 20, power: 0.2, rarity: 1 },
  { id: "perch", name: { ru: "Окунь", en: "Perch" }, minKg: 0.1, maxKg: 1.5, pricePerKg: 26, power: 0.35, rarity: 1 },
  { id: "rudd", name: { ru: "Краснопёрка", en: "Rudd" }, minKg: 0.1, maxKg: 0.9, pricePerKg: 22, power: 0.25, rarity: 2 },
  { id: "tench", name: { ru: "Линь", en: "Tench" }, minKg: 0.3, maxKg: 3, pricePerKg: 34, power: 0.45, rarity: 3 },
  { id: "chub", name: { ru: "Голавль", en: "Chub" }, minKg: 0.2, maxKg: 3, pricePerKg: 30, power: 0.5, rarity: 2 },
  { id: "ide", name: { ru: "Язь", en: "Ide" }, minKg: 0.3, maxKg: 3.5, pricePerKg: 32, power: 0.5, rarity: 2 },
  { id: "dace", name: { ru: "Елец", en: "Dace" }, minKg: 0.05, maxKg: 0.5, pricePerKg: 24, power: 0.3, rarity: 1 },
  { id: "gudgeon", name: { ru: "Пескарь", en: "Gudgeon" }, minKg: 0.02, maxKg: 0.15, pricePerKg: 40, power: 0.15, rarity: 1 },
  { id: "asp", name: { ru: "Жерех", en: "Asp" }, minKg: 0.5, maxKg: 6, pricePerKg: 38, power: 0.75, rarity: 4 },
  { id: "bream", name: { ru: "Лещ", en: "Bream" }, minKg: 0.3, maxKg: 5, pricePerKg: 28, power: 0.4, rarity: 2 },
  { id: "carp", name: { ru: "Карп", en: "Common carp" }, minKg: 1, maxKg: 15, pricePerKg: 30, power: 0.7, rarity: 3 },
  { id: "silverbream", name: { ru: "Густера", en: "Silver bream" }, minKg: 0.1, maxKg: 1, pricePerKg: 20, power: 0.25, rarity: 1 },
  { id: "pike", name: { ru: "Щука", en: "Pike" }, minKg: 0.5, maxKg: 12, pricePerKg: 36, power: 0.8, rarity: 4 },
  { id: "eel", name: { ru: "Угорь", en: "Eel" }, minKg: 0.3, maxKg: 3, pricePerKg: 70, power: 0.65, rarity: 5 },
  { id: "zander", name: { ru: "Судак", en: "Zander" }, minKg: 0.5, maxKg: 9, pricePerKg: 40, power: 0.6, rarity: 3 },
  { id: "catfish", name: { ru: "Сом", en: "Wels catfish" }, minKg: 3, maxKg: 80, pricePerKg: 24, power: 0.85, rarity: 5 },
  // Морская рыба
  { id: "horse_mackerel", name: { ru: "Ставрида", en: "Horse mackerel" }, minKg: 0.1, maxKg: 1, pricePerKg: 30, power: 0.35, rarity: 1 },
  { id: "mullet", name: { ru: "Кефаль", en: "Mullet" }, minKg: 0.3, maxKg: 4, pricePerKg: 34, power: 0.45, rarity: 1 },
  { id: "garfish", name: { ru: "Сарган", en: "Garfish" }, minKg: 0.2, maxKg: 1.3, pricePerKg: 38, power: 0.5, rarity: 2 },
  { id: "flounder", name: { ru: "Камбала", en: "Flounder" }, minKg: 0.3, maxKg: 6, pricePerKg: 36, power: 0.4, rarity: 2 },
  { id: "mackerel", name: { ru: "Скумбрия", en: "Mackerel" }, minKg: 0.2, maxKg: 2, pricePerKg: 34, power: 0.55, rarity: 1 },
  { id: "sea_bass", name: { ru: "Лаврак", en: "Sea bass" }, minKg: 0.5, maxKg: 10, pricePerKg: 44, power: 0.65, rarity: 3 },
  { id: "bluefish", name: { ru: "Луфарь", en: "Bluefish" }, minKg: 0.5, maxKg: 12, pricePerKg: 40, power: 0.75, rarity: 3 },
  { id: "cod", name: { ru: "Треска", en: "Cod" }, minKg: 1, maxKg: 35, pricePerKg: 30, power: 0.55, rarity: 2 },
  { id: "tuna", name: { ru: "Синий тунец", en: "Bluefin tuna" }, minKg: 25, maxKg: 320, pricePerKg: 16, power: 0.9, rarity: 4 },
  { id: "swordfish", name: { ru: "Меч-рыба", en: "Swordfish" }, minKg: 40, maxKg: 450, pricePerKg: 15, power: 0.9, rarity: 5 },
  { id: "marlin", name: { ru: "Голубой марлин", en: "Blue marlin" }, minKg: 60, maxKg: 750, pricePerKg: 14, power: 0.95, rarity: 5 }
];

export const FISH_BY_ID: Record<string, Fish> = Object.fromEntries(FISH.map((f) => [f.id, f]));
