/**
 * Цены в жемчуге высокие: жемчуг дают только турниры, задания (понемногу) и донат, а за него же продаётся часть наживок.
 * Удилища за жемчуг для демо: по два на вид, буст и топ. «Серая цапля» уже есть в игре (data/rods.ts),
 * здесь она получает необычную раскраску, остальные пять новые. Пары удилище + катушка носят одно имя
 * и одну раскраску: «Зимородок», «Булат», «Мурена», «Кракен», «Перламутр».
 */
import { RODS, type Rod, type RodKind } from "@bite/shared";
import type { PaintedRodLook } from "../rodArt";
import type { PearlRole } from "./reels";

export interface PearlRod extends Rod { role: PearlRole; look: PaintedRodLook }

const GOLD = "#d9b25a";
const base = { seat: true, gripLen: 1, guideSize: 1 } as const;

const rod = (id: string, kind: RodKind, role: PearlRole, ru: string, en: string, minLevel: number, price: number, maxKg: number, look: PaintedRodLook): PearlRod =>
  ({ id, slot: "rod", kind, role, name: { ru, en }, price, premium: true, minLevel, maxKg, look });

const heron = RODS.find((r) => r.id === "rod_heron")!;

export const PEARL_RODS: PearlRod[] = [
  { ...heron, price: 400, role: "boost", look: { ...heron.look, paint: "gradient", second: "#c9d6e2" } },
  rod("rod_nacre", "float", "top", "Удилище «Перламутр»", "“Nacre” Rod", 40, 2200, 26,
    { ...base, blank: "#f4f1ec", pattern: "plain", grip: "wood", gripColor: "#3a2418", wraps: GOLD, metal: GOLD, guides: 8, thick: 0.98, guideSize: 0.75, gripLen: 1.2, split: true, tip: "#7fd0ff", paint: "pearl" }),
  rod("spin_kingfisher", "spin", "boost", "Спиннинг «Зимородок»", "Spinning “Kingfisher”", 10, 600, 12,
    { ...base, blank: "#1f8fd0", pattern: "plain", grip: "cork", gripColor: "#d6ad72", wraps: "#ff8a2b", metal: "#e9eef2", guides: 6, thick: 1.1, guideSize: 1.25, gripLen: 1.4, split: true, tip: "#ff8a2b", paint: "gradient", second: "#ff8a2b" }),
  rod("spin_bulat", "spin", "top", "Спиннинг «Булат»", "Spinning “Bulat”", 58, 3600, 120,
    { ...base, blank: "#6d7480", pattern: "plain", grip: "wood", gripColor: "#2a1a12", wraps: "#c8322f", metal: GOLD, guides: 8, thick: 1.42, guideSize: 1.35, gripLen: 1.8, foreLen: 1.4, split: true, butt: "ball", tip: "#c8322f", paint: "damascus" }),
  rod("sea_moray", "sea", "boost", "Морское «Мурена»", "Sea “Moray”", 32, 900, 60,
    { ...base, blank: "#3d6b2a", pattern: "plain", grip: "eva", gripColor: "#1a2a14", wraps: "#ffd23a", metal: "#d5dae0", guides: 6, thick: 1.45, guideSize: 1.3, gripLen: 1.7, foreLen: 1.6, guideType: "roller", butt: "gimbal", tip: "#ffd23a", paint: "scales", second: "#1f3315" }),
  rod("sea_kraken", "sea", "top", "Морское «Кракен»", "Sea “Kraken”", 85, 5500, 1000,
    { ...base, blank: "#3b1a6b", pattern: "plain", grip: "eva", gripColor: "#0d0f12", wraps: "#37d6a0", metal: GOLD, guides: 6, thick: 1.95, guideSize: 1.4, gripLen: 2.1, foreLen: 2.3, guideType: "roller", butt: "gimbal", tip: "#37d6a0", paint: "gradient", second: "#0f8a8a" })
];
