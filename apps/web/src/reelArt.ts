/**
 * Катушки, нарисованные кодом, как и удилища (rodArt.ts). Вид задаётся параметрами ReelLook:
 * тип катушки, цвета корпуса, акцента, металла и шпули, ручка, размер.
 *
 * Дорогие катушки отличаются не только цветом: класс отделки (tier) добавляет детали и меняет форму.
 *
 * Вид сбоку, удилище лежит горизонтально, вершинка вправо. Проводочная и безынерционная
 * висят под удилищем, мультипликаторы (кастинговые и морские) стоят сверху.
 */

export type ReelType =
  /** Проводочная (инерционная): круглый барабан, ось поперёк удилища, видна щека с ручками */
  | "pin"
  /** Безынерционная: корпус, ротор с дужкой лесоукладывателя, шпуля вдоль удилища */
  | "spin"
  /** Кастинговый мультипликатор: низкий профиль, звезда фрикциона, двойная ручка */
  | "bait"
  /** Морской мультипликатор: круглые щёки, звезда фрикциона, одна большая ручка */
  | "multi"
  /** Троллинговая катушка с рычажным фрикционом */
  | "lever";

import { paintSurface, type PaintSpec } from "./paintArt";

export interface ReelLook extends PaintSpec {
  type: ReelType;
  body: string;
  accent: string;
  metal: string;
  /** Цвет лески на шпуле */
  line: string;
  /** Цвет ручки (кноба) */
  knob: string;
  /** Размер, 1 = обычный */
  size: number;
  /** Деревянная щека (для проводочных) */
  wood?: boolean;
  /** Отверстия в щеке или шпуле, штук */
  holes?: number;
  /** Ручка: шар, Т-образная, плоская лопасть */
  knobShape?: "ball" | "t" | "paddle";
  /** Круглый корпус вместо низкого профиля (для bait) */
  round?: boolean;
  /** Длинная конусная шпуля дальнего заброса */
  longCast?: boolean;
  /** Задний фрикцион (для spin) */
  rearDrag?: boolean;
  /**
   * Класс отделки 0..4: чем дороже катушка, тем больше деталей. 0 штампованная и простая,
   * 2 точёная (отверстия, винты, фрезерованная рукоятка), 4 премиум (карбон, гравировка, золото, камень).
   */
  tier?: number;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Смешивает цвет с белым (t > 0) или чёрным (t < 0) */
function tone(hex: string, t: number): string {
  const [r, g, b] = rgb(hex);
  const to = t > 0 ? 255 : 0, k = Math.abs(t);
  const f = (v: number) => Math.round(v + (to - v) * k);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/** Размер холста. Рисунок строится в квадрате 200×200 и масштабируется. */
const S = 200;
const cache = new Map<string, HTMLCanvasElement>();

/** px: сторона холста. stub: показать кусок удилища, к которому крепится катушка. Результат кэшируется. */
export function renderReel(spec: ReelLook, px = 200, stub = true): HTMLCanvasElement {
  const key = JSON.stringify(spec) + px + stub;
  let cv = cache.get(key);
  if (!cv) cache.set(key, (cv = paint(spec, px, stub)));
  return cv;
}

type Ctx = CanvasRenderingContext2D;

function paint(spec: ReelLook, px: number, stub: boolean): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d")!;
  ctx.scale(px / S, px / S);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const top = spec.type === "pin" || spec.type === "spin";
  // Удилище: сверху для висящих катушек, снизу для стоящих
  const rodY = top ? 22 : 178;
  if (stub) drawStub(ctx, rodY);
  // Размер катушки: масштаб вокруг точки крепления
  ctx.save();
  const k = Math.min(1.12, 0.78 + 0.22 * spec.size);
  ctx.translate(100, rodY); ctx.scale(k, k); ctx.translate(-100, -rodY);
  switch (spec.type) {
    case "pin": drawPin(ctx, spec); break;
    case "spin": drawSpin(ctx, spec); break;
    case "bait": drawBait(ctx, spec); break;
    case "multi": drawMulti(ctx, spec, false); break;
    case "lever": drawMulti(ctx, spec, true); break;
  }
  ctx.restore();
  return cv;
}

// ── общие детали ────────────────────────────────────────────

/** Горизонтальный цилиндр со светом сверху */
function hcyl(ctx: Ctx, x0: number, x1: number, y: number, d: number, color: string) {
  const g = ctx.createLinearGradient(0, y - d / 2, 0, y + d / 2);
  g.addColorStop(0, tone(color, -0.35)); g.addColorStop(0.25, color); g.addColorStop(0.4, tone(color, 0.35));
  g.addColorStop(0.6, color); g.addColorStop(1, tone(color, -0.55));
  ctx.fillStyle = g; ctx.fillRect(x0, y - d / 2, x1 - x0, d);
}
/** Вертикальный цилиндр (свет слева) */
function vcyl(ctx: Ctx, x: number, y0: number, y1: number, d: number, color: string) {
  const g = ctx.createLinearGradient(x - d / 2, 0, x + d / 2, 0);
  g.addColorStop(0, tone(color, -0.35)); g.addColorStop(0.3, tone(color, 0.35)); g.addColorStop(0.55, color); g.addColorStop(1, tone(color, -0.55));
  ctx.fillStyle = g; ctx.fillRect(x - d / 2, y0, d, y1 - y0);
}
/** Диск с объёмом: свет сверху слева */
function disc(ctx: Ctx, x: number, y: number, r: number, color: string, ry = r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - ry * 0.4, r * 0.05, x, y, Math.max(r, ry) * 1.05);
  g.addColorStop(0, tone(color, 0.35)); g.addColorStop(0.55, color); g.addColorStop(1, tone(color, -0.5));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); ctx.fill();
}
/** Металлическое кольцо-ободок */
function rim(ctx: Ctx, x: number, y: number, r: number, color: string, w = 3, ry = r) {
  ctx.lineWidth = w;
  const g = ctx.createLinearGradient(x - r, y - ry, x + r, y + ry);
  g.addColorStop(0, tone(color, 0.5)); g.addColorStop(0.5, color); g.addColorStop(1, tone(color, -0.5));
  ctx.strokeStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); ctx.stroke();
}
function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}

/** Кусок удилища с катушкодержателем */
function drawStub(ctx: Ctx, y: number) {
  hcyl(ctx, 0, 200, y, 9, "#2a2e35");
  hcyl(ctx, 52, 148, y, 15, "#4a5059");
  hcyl(ctx, 52, 60, y, 18, "#8d949e");
  hcyl(ctx, 140, 148, y, 18, "#8d949e");
}

/** Кноб ручки в точке (x, y) */
function knob(ctx: Ctx, x: number, y: number, s: ReelLook, scale = 1) {
  const c = s.knob;
  const shape = s.knobShape ?? "ball";
  if (shape === "t") {
    ctx.save(); ctx.translate(x, y);
    const g = ctx.createLinearGradient(-14 * scale, 0, 14 * scale, 0);
    g.addColorStop(0, tone(c, -0.4)); g.addColorStop(0.35, tone(c, 0.3)); g.addColorStop(1, tone(c, -0.5));
    ctx.fillStyle = g; rrect(ctx, -15 * scale, -6 * scale, 30 * scale, 12 * scale, 6 * scale); ctx.fill();
    ctx.restore();
  } else if (shape === "paddle") {
    disc(ctx, x, y, 8 * scale, c, 11 * scale);
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.ellipse(x - 2 * scale, y - 3 * scale, 3 * scale, 5 * scale, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    disc(ctx, x, y, 8.5 * scale, c, 10 * scale);
  }
}

/** Рукоятка: стержень от оси к кнобу */
function crank(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, metal: string, w = 4.5) {
  ctx.strokeStyle = tone(metal, -0.45); ctx.lineWidth = w + 1.6;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = metal; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, y0 - w / 3); ctx.lineTo(x1, y1 - w / 3); ctx.stroke();
}

/** Лапка катушки: планка на катушкодержателе и стойка до корпуса */
function foot(ctx: Ctx, y: number, y1: number, color: string, dir: 1 | -1, x = 100) {
  // планка
  ctx.fillStyle = tone(color, -0.2);
  rrect(ctx, x - 34, dir > 0 ? y + 6 : y - 10, 68, 4, 2); ctx.fill();
  // стойка сужается к планке
  const g = ctx.createLinearGradient(x - 8, 0, x + 8, 0);
  g.addColorStop(0, tone(color, -0.3)); g.addColorStop(0.35, tone(color, 0.25)); g.addColorStop(1, tone(color, -0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  const ys = dir > 0 ? y + 9 : y - 9;
  ctx.moveTo(x - 6, ys); ctx.lineTo(x + 6, ys);
  ctx.quadraticCurveTo(x + 7, (ys + y1) / 2, x + 13, y1); ctx.lineTo(x - 13, y1);
  ctx.quadraticCurveTo(x - 7, (ys + y1) / 2, x - 6, ys);
  ctx.fill();
}

// ── отделка: детали дорогих катушек ─────────────────────────

const GOLDEN = "#d9b25a";
const tierOf = (s: ReelLook) => s.tier ?? 1;

/** Карбоновое плетение внутри текущего клипа */
function carbon(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#16181c"; ctx.fillRect(x, y, w, h);
  const c = 5;
  for (let i = 0; i * c < w; i++) for (let j = 0; j * c < h; j++) {
    ctx.fillStyle = (i + j) % 2 ? "#2b2f36" : "#1d2026";
    ctx.fillRect(x + i * c, y + j * c, c - 0.6, c - 0.6);
    ctx.fillStyle = "rgba(255,255,255,.06)";
    ctx.fillRect(x + i * c, y + j * c, (i + j) % 2 ? c - 0.6 : 1.2, (i + j) % 2 ? 1.2 : c - 0.6);
  }
}

/** Гравировка: завитки тонкой линией по кругу */
function engrave(ctx: Ctx, cx: number, cy: number, r: number, color: string, n = 6, ry = r) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.85;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * ry;
    ctx.beginPath();
    for (let t = 0; t < 2.4 * Math.PI; t += 0.15) {
      const rr = 1 + t * 1.15;
      const px = x + Math.cos(t + a) * rr, py = y + Math.sin(t + a) * rr;
      t === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
    // лист между завитками
    const b = a + Math.PI / n;
    const lx = cx + Math.cos(b) * r, ly = cy + Math.sin(b) * ry;
    ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 1.8, b + Math.PI / 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

/** Камень: гранёный, с бликом */
function gem(ctx: Ctx, x: number, y: number, r: number, color: string) {
  disc(ctx, x, y, r + 1.6, GOLDEN);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.5, x, y, r);
  g.addColorStop(0, tone(color, 0.7)); g.addColorStop(0.5, color); g.addColorStop(1, tone(color, -0.6));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.6;
  for (let i = 0; i < 8; i += 2) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill();
}

/** Объём поверх раскраски: свет сверху слева, тень снизу справа */
function shadeDisc(ctx: Ctx, x: number, y: number, r: number, ry: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - ry * 0.4, r * 0.05, x, y, Math.max(r, ry) * 1.05);
  g.addColorStop(0, "rgba(255,255,255,.3)"); g.addColorStop(0.55, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.45)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); ctx.fill();
}

/** Блик по дуге: полировка */
function shine(ctx: Ctx, cx: number, cy: number, r: number, ry = r) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, Math.PI * 1.5, Math.PI * 1.6); ctx.stroke();
  ctx.restore();
}

/** Винт со шлицем */
function screw(ctx: Ctx, x: number, y: number, r: number, metal: string) {
  disc(ctx, x, y, r, metal);
  ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * 0.3); ctx.lineTo(x + r * 0.6, y - r * 0.3); ctx.stroke();
}

/** Насечка (накатка) по ободу */
function knurl(ctx: Ctx, cx: number, cy: number, r: number, n: number, ry = r) {
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (ry - 2)); ctx.lineTo(cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (ry + 1)); ctx.stroke();
  }
}

/** Фрезерованная рукоятка: плоский сужающийся рычаг с прорезью */
function arm(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, w0: number, w1: number, slot: boolean, carbonArm = false) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, -w0 / 2); ctx.lineTo(L, -w1 / 2); ctx.arc(L, 0, w1 / 2, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0, w0 / 2); ctx.arc(0, 0, w0 / 2, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.save(); ctx.translate(1.5, 2); ctx.fill(); ctx.restore();
  if (carbonArm) { ctx.save(); ctx.clip(); carbon(ctx, -w0, -w0, L + 2 * w0, 2 * w0); ctx.restore(); }
  else {
    const g = ctx.createLinearGradient(0, -w0 / 2, 0, w0 / 2);
    g.addColorStop(0, tone(color, 0.45)); g.addColorStop(0.45, color); g.addColorStop(1, tone(color, -0.5));
    ctx.fillStyle = g; ctx.fill();
  }
  ctx.strokeStyle = carbonArm ? GOLDEN : "rgba(255,255,255,.3)"; ctx.lineWidth = carbonArm ? 1.2 : 0.8; ctx.stroke();
  if (slot) {
    ctx.fillStyle = "rgba(0,0,0,.7)";
    rrect(ctx, L * 0.25, -Math.min(w0, w1) * 0.18, L * 0.5, Math.min(w0, w1) * 0.36, 2); ctx.fill();
  }
  ctx.restore();
}

/** Кноб с учётом отделки: у дорогих металлическое кольцо и колпачок */
function tKnob(ctx: Ctx, x: number, y: number, s: ReelLook, scale: number) {
  const t = tierOf(s);
  if (t >= 3) disc(ctx, x, y - 1, 6 * scale, t >= 4 ? GOLDEN : s.metal);
  knob(ctx, x, y, s, scale);
  if (t >= 3 && (s.knobShape ?? "ball") !== "t") disc(ctx, x, y, 3 * scale, t >= 4 ? GOLDEN : s.metal);
  if (t >= 3 && s.knobShape === "t") { ctx.fillStyle = t >= 4 ? GOLDEN : s.metal; rrect(ctx, x - 2 * scale, y - 6 * scale, 4 * scale, 12 * scale, 1.5); ctx.fill(); }
}

// ── проводочная ─────────────────────────────────────────────

function drawPin(ctx: Ctx, s: ReelLook) {
  const t = tierOf(s);
  const cx = 100, cy = 108, R = 62;
  foot(ctx, 22, cy - R + 8, t >= 4 ? GOLDEN : s.metal, 1);
  // обод барабана с леской (виден за щекой)
  disc(ctx, cx + 4, cy + 3, R, tone(s.body, -0.35));
  ctx.strokeStyle = s.line; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(cx + 4, cy + 3, R - 2, -0.2, Math.PI * 0.75); ctx.stroke();
  ctx.globalAlpha = 1;

  // щека: у простых сплошная с отверстиями, у дорогих спицы
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  if (t >= 2) {
    // вырезы между спицами: сквозь них видна леска на барабане
    const n = t >= 4 ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.25, a1 = a0 + (Math.PI * 2) / n - (t >= 3 ? 0.5 : 0.62);
      ctx.moveTo(cx + Math.cos(a0) * R * 0.3, cy + Math.sin(a0) * R * 0.3);
      ctx.arc(cx, cy, R * 0.3, a0, a1);
      ctx.quadraticCurveTo(cx + Math.cos(a1 + 0.3) * R * 0.6, cy + Math.sin(a1 + 0.3) * R * 0.6, cx + Math.cos(a1 + 0.15) * R * 0.78, cy + Math.sin(a1 + 0.15) * R * 0.78);
      ctx.arc(cx, cy, R * 0.78, a1 + 0.15, a0 + 0.15, true);
      ctx.closePath();
    }
  }
  ctx.clip("evenodd");
  disc(ctx, cx, cy, R, s.body);
  paintSurface(ctx, s, s.body, cx - R, cy - R, 2 * R, 2 * R);
  if (s.paint) shadeDisc(ctx, cx, cy, R, R);
  if (s.wood) {
    ctx.strokeStyle = tone(s.body, -0.28); ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(cx + 18, cy - 10, 8 + i * 9, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (t >= 4) engrave(ctx, cx, cy, R * 0.88, GOLDEN, 10);
  ctx.restore();
  if (t >= 2) {
    // кромки вырезов
    ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.3, 0, Math.PI * 2); ctx.stroke();
  }
  // обод
  rim(ctx, cx, cy, R - 1.5, t >= 4 ? GOLDEN : s.metal, t >= 3 ? 5 : 3);
  if (t >= 3) knurl(ctx, cx, cy, R - 1.5, 72);
  if (t < 2) {
    const n = s.holes ?? 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const hx = cx + Math.cos(a) * R * 0.6, hy = cy + Math.sin(a) * R * 0.6;
      const hr = n > 6 ? 6.5 : 9.5;
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hx, hy, hr, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.82, 0, Math.PI * 2); ctx.stroke();
  }
  // ступица
  disc(ctx, cx, cy, t >= 2 ? 16 : 13, s.metal);
  if (t >= 2) for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - 0.4; screw(ctx, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 2, tone(s.metal, -0.1)); }
  if (t >= 4) gem(ctx, cx, cy, 5.5, s.accent); else disc(ctx, cx, cy, 6, s.accent);
  // трещотка: у простых кнопка, у дорогих рычажок
  if (t >= 3) {
    arm(ctx, cx + R * 0.55, cy - R * 0.58, cx + R * 0.8, cy - R * 0.32, s.accent, 5, 3.5, false);
    screw(ctx, cx + R * 0.55, cy - R * 0.58, 3, s.metal);
  } else disc(ctx, cx + R * 0.68, cy - R * 0.5, 5, s.accent);
  // лесоукладочная планка у дорогих
  if (t >= 3) {
    ctx.strokeStyle = tone(s.metal, -0.3); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, R + 4, Math.PI * 0.12, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = s.metal; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, R + 4, Math.PI * 0.12, Math.PI * 0.42); ctx.stroke();
  }
  if (t >= 3) shine(ctx, cx, cy, R - 6);
  // две ручки на противоположных краях
  for (const a of [Math.PI * 0.8, Math.PI * 1.8]) {
    const kx = cx + Math.cos(a) * R * 0.86, ky = cy + Math.sin(a) * R * 0.86;
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(kx + 3, ky + 4, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
    tKnob(ctx, kx, ky, s, 0.95);
  }
}

// ── безынерционная ──────────────────────────────────────────

function drawSpin(ctx: Ctx, s: ReelLook) {
  const t = tierOf(s);
  const bx = 86, by = 112; // центр корпуса
  const trim = t >= 4 ? GOLDEN : s.metal;
  foot(ctx, 22, by - 22, s.body, 1, 92);
  if (t >= 3) { ctx.strokeStyle = s.accent; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(88, 34); ctx.quadraticCurveTo(87, 62, 82, by - 22); ctx.stroke(); }

  // ротор: от корпуса вправо; у дорогих с окнами облегчения
  const rx0 = bx + 26, rx1 = bx + 50;
  ctx.fillStyle = tone(s.body, -0.15);
  ctx.beginPath(); ctx.moveTo(rx0, by - 26); ctx.lineTo(rx1, by - 22); ctx.lineTo(rx1, by + 22); ctx.lineTo(rx0, by + 26); ctx.closePath(); ctx.fill();
  hcyl(ctx, rx0, rx1, by, 44, s.body);
  if (t >= 3) {
    for (const oy of [-11, 11]) {
      ctx.fillStyle = "rgba(0,0,0,.65)"; rrect(ctx, rx0 + 4, by + oy - 6, rx1 - rx0 - 8, 12, 6); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  if (t >= 2) hcyl(ctx, rx1 - 3, rx1, by, 46, trim);

  // шпуля
  const sx0 = rx1 + 2, sx1 = rx1 + (s.longCast ? 52 : 40);
  const sh = s.longCast ? 40 : 46;
  hcyl(ctx, sx0, sx1, by, sh * 0.82, s.line);
  ctx.strokeStyle = "rgba(0,0,0,.16)"; ctx.lineWidth = 1;
  for (let x = sx0 + 3; x < sx1 - 4; x += 3) { ctx.beginPath(); ctx.moveTo(x, by - sh * 0.41); ctx.lineTo(x + 1.5, by + sh * 0.41); ctx.stroke(); }
  // кромка шпули: у простых пластик цвета корпуса, у дорогих металл, у премиум двухцветная
  const lip = t === 0 ? s.body : s.accent;
  if (s.longCast) {
    const g = ctx.createLinearGradient(0, by - sh / 2, 0, by + sh / 2);
    g.addColorStop(0, tone(lip, -0.3)); g.addColorStop(0.35, tone(lip, 0.4)); g.addColorStop(1, tone(lip, -0.5));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx1 - 6, by - sh * 0.43); ctx.lineTo(sx1 + 4, by - sh * 0.56); ctx.lineTo(sx1 + 4, by + sh * 0.56); ctx.lineTo(sx1 - 6, by + sh * 0.43); ctx.fill();
  } else {
    hcyl(ctx, sx1 - 2, sx1 + 5, by, sh * 1.08, lip);
  }
  if (t >= 3) hcyl(ctx, sx1 + 3, sx1 + 5, by, sh * 1.1, trim);
  // юбка шпули сзади: у точёных с прорезями
  const skirt = t === 0 ? s.body : s.metal;
  hcyl(ctx, sx0 - 6, sx0 + 3, by, sh * 1.04, skirt);
  if (t >= 2) {
    ctx.fillStyle = "rgba(0,0,0,.6)";
    for (let i = 0; i < (t >= 4 ? 5 : 4); i++) { const yy = by - sh * 0.4 + (i * sh * 0.8) / ((t >= 4 ? 5 : 4) - 1); rrect(ctx, sx0 - 4.5, yy - 2.6, 6, 5.2, 2.4); ctx.fill(); }
  }
  if (t >= 4) {
    // спиральная проточка на шпуле
    ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 0.8;
    for (let x = sx0 + 4; x < sx1 - 6; x += 7) { ctx.beginPath(); ctx.moveTo(x, by - sh * 0.41); ctx.lineTo(x + 6, by + sh * 0.41); ctx.stroke(); }
  }

  // гайка фрикциона спереди: у дорогих с накаткой и кольцом
  if (!s.rearDrag) {
    hcyl(ctx, sx1 + 5, sx1 + 17, by, t >= 3 ? 22 : 20, t >= 3 ? tone(s.body, 0.05) : s.body);
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1;
    const step = t >= 3 ? 2.5 : 4;
    for (let y = by - 8; y <= by + 8; y += step) { ctx.beginPath(); ctx.moveTo(sx1 + 6, y); ctx.lineTo(sx1 + 16, y); ctx.stroke(); }
    hcyl(ctx, sx1 + 15, sx1 + 18, by, 14, s.accent);
    if (t >= 3) hcyl(ctx, sx1 + 5, sx1 + 7, by, 22, trim);
  } else {
    hcyl(ctx, sx1 + 5, sx1 + 9, by, 10, s.metal);
  }

  // плечи ротора: идут от ротора вперёд вдоль шпули сверху и снизу, на концах держат дужку
  const tx = sx0 + (sx1 - sx0) * 0.42, ay0 = by - sh * 0.56, ay1 = by + sh * 0.56;
  for (const dir of [-1, 1]) {
    const yRoot = by + dir * 22, yTip = dir < 0 ? ay0 : ay1;
    ctx.fillStyle = tone(s.body, -0.1);
    ctx.beginPath();
    ctx.moveTo(rx1 - 6, yRoot - 4 * dir); ctx.lineTo(rx1 - 6, yRoot + 4 * dir);
    ctx.quadraticCurveTo(rx1 + 6, yTip + 5 * dir, tx, yTip + 3 * dir);
    ctx.lineTo(tx, yTip - 3 * dir);
    ctx.quadraticCurveTo(rx1 + 2, yTip - 2 * dir, rx1 - 6, yRoot - 4 * dir);
    ctx.closePath(); ctx.fill();
    if (t >= 2) { ctx.strokeStyle = t >= 4 ? GOLDEN : "rgba(255,255,255,.25)"; ctx.lineWidth = 0.9; ctx.stroke(); }
  }
  // дужка: петля от конца верхнего плеча вокруг передней кромки шпули к нижнему плечу
  const bw = t >= 2 ? 3.2 : 2.4;
  const reach = sx1 + (s.rearDrag ? 12 : 16);
  const bail = () => { ctx.beginPath(); ctx.moveTo(tx, ay0); ctx.bezierCurveTo(reach, ay0 - 4, reach, ay1 + 4, tx, ay1); ctx.stroke(); };
  ctx.strokeStyle = tone(s.metal, -0.45); ctx.lineWidth = bw + 1.4; bail();
  ctx.strokeStyle = t >= 4 ? GOLDEN : s.metal; ctx.lineWidth = bw; bail();
  ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(tx + 4, ay0 - 1); ctx.bezierCurveTo(reach - 3, ay0 - 3, reach - 1, by - 6, reach - 1, by - 4); ctx.stroke();
  // ролик лесоукладывателя на верхнем плече и шарнир на нижнем
  disc(ctx, tx, ay0, 4.8, t >= 4 ? GOLDEN : s.accent);
  disc(ctx, tx, ay0, 1.8, tone(s.metal, -0.3));
  disc(ctx, tx, ay1, 3.4, t >= 4 ? GOLDEN : s.metal);

  // корпус: у простых округлый, с класса 2 стремительный с острым хвостом
  ctx.save();
  ctx.beginPath();
  if (t >= 2) {
    ctx.moveTo(bx - 40, by - 4);
    ctx.quadraticCurveTo(bx - 28, by - 30, bx + 2, by - 29);
    ctx.lineTo(bx + 28, by - 27);
    ctx.lineTo(bx + 28, by + 26);
    ctx.quadraticCurveTo(bx + 2, by + 40, bx - 20, by + 30);
    ctx.quadraticCurveTo(bx - 34, by + 20, bx - 40, by - 4);
  } else {
    ctx.moveTo(bx - 26, by - 18);
    ctx.quadraticCurveTo(bx - 20, by - 30, bx, by - 28);
    ctx.lineTo(bx + 28, by - 26);
    ctx.lineTo(bx + 28, by + 26);
    ctx.quadraticCurveTo(bx + 4, by + 40, bx - 18, by + 30);
    ctx.quadraticCurveTo(bx - 34, by + 18, bx - 30, by);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(bx - 12, by - 14, 4, bx, by, 42);
  g.addColorStop(0, tone(s.body, t === 0 ? 0.2 : 0.4)); g.addColorStop(0.55, s.body); g.addColorStop(1, tone(s.body, -0.55));
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  if (s.paint) {
    paintSurface(ctx, s, s.body, bx - 42, by - 32, 72, 74);
    const sh = ctx.createRadialGradient(bx - 12, by - 14, 4, bx, by, 42);
    sh.addColorStop(0, "rgba(255,255,255,.3)"); sh.addColorStop(0.55, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)");
    ctx.fillStyle = sh; ctx.fillRect(bx - 42, by - 32, 72, 74);
  }
  // боковая крышка: у дорогих отдельная пластина (у премиум карбон)
  if (t >= 2) {
    ctx.beginPath(); ctx.ellipse(bx - 2, by + 2, 26, 23, 0, 0, Math.PI * 2);
    if (t >= 4 && !s.paint) { ctx.save(); ctx.clip(); carbon(ctx, bx - 30, by - 22, 56, 50); ctx.restore(); }
    else if (s.paint) { ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fill(); }
    else { ctx.fillStyle = tone(s.body, -0.18); ctx.fill(); }
    ctx.strokeStyle = t >= 4 ? GOLDEN : "rgba(255,255,255,.25)"; ctx.lineWidth = t >= 4 ? 1.6 : 1; ctx.stroke();
    for (const a of [-2.3, -0.6, 1.2, 2.6]) screw(ctx, bx - 2 + Math.cos(a) * 21, by + 2 + Math.sin(a) * 18, 1.8, trim);
  }
  if (t >= 3) { ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.beginPath(); ctx.ellipse(bx - 10, by - 21, 18, 4, -0.15, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // полоса акцента (не у самых простых)
  if (t >= 1) {
    ctx.strokeStyle = t >= 4 ? GOLDEN : s.accent; ctx.lineWidth = t >= 3 ? 3 : 2.4;
    ctx.beginPath(); ctx.moveTo(bx - 24, by + 24); ctx.quadraticCurveTo(bx + 4, by + 36, bx + 27, by + 22); ctx.stroke();
  }
  // табличка с маркой
  if (t >= 2) {
    ctx.fillStyle = t >= 4 ? GOLDEN : s.accent; rrect(ctx, bx + 6, by - 22, 18, 6, 2); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.45)"; for (let i = 0; i < 4; i++) ctx.fillRect(bx + 8 + i * 4, by - 20, 2.4, 2);
  }
  // задний фрикцион
  if (s.rearDrag) {
    ctx.save(); ctx.translate(t >= 2 ? bx - 40 : bx - 30, by + 2);
    const gg = ctx.createLinearGradient(-12, 0, 0, 0);
    gg.addColorStop(0, tone(s.accent, -0.4)); gg.addColorStop(0.5, tone(s.accent, 0.3)); gg.addColorStop(1, s.accent);
    ctx.fillStyle = gg; rrect(ctx, -12, -9, 12, 18, 3); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1;
    for (let y = -6; y <= 6; y += 3) { ctx.beginPath(); ctx.moveTo(-11, y); ctx.lineTo(-1, y); ctx.stroke(); }
    ctx.restore();
  }

  // ось рукоятки
  const ax = bx - 2, ay = by + 2;
  disc(ctx, ax, ay, t >= 2 ? 11 : 13, trim);
  // рукоятка: проволока, стержень, фрезерованный рычаг, у премиум двойная карбоновая
  const kx = bx - 34, ky = by + 46;
  if (t >= 4) {
    const dx = kx - ax, dy = ky - ay;
    arm(ctx, ax - dx * 0.75, ay - dy * 0.75, kx, ky, s.metal, 9, 6, false, true);
    disc(ctx, ax, ay, 7, GOLDEN); gem(ctx, ax, ay, 4, s.accent);
    tKnob(ctx, ax - dx * 0.75 + 3, ay - dy * 0.75 - 10, s, 0.75);
    tKnob(ctx, kx - 3, ky + 10, s, 0.9);
    return;
  }
  if (t >= 2) arm(ctx, ax, ay, kx, ky, s.metal, 10, 6, t >= 3);
  else crank(ctx, ax, ay, kx, ky, s.metal, t === 0 ? 3.2 : 4.5);
  disc(ctx, ax, ay, 6, s.accent);
  disc(ctx, kx, ky, 4, s.metal);
  tKnob(ctx, kx - 3, ky + 10, s, 0.9);
}

// ── кастинговый мультипликатор ──────────────────────────────

function drawBait(ctx: Ctx, s: ReelLook) {
  const t = tierOf(s);
  const trim = t >= 4 ? GOLDEN : s.metal;
  const cx = 92, cy = s.round ? 118 : 128;
  const rx = s.round ? 48 : 58, ry = s.round ? 48 : 38;
  foot(ctx, 178, cy + ry - 6, s.metal, -1);
  // рама и шпуля с леской, видимые за щекой
  disc(ctx, cx + 6, cy - 2, rx, tone(s.body, -0.4), ry);
  ctx.strokeStyle = s.line; ctx.lineWidth = 3; ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.ellipse(cx + 6, cy - 2, rx - 2, ry - 2, 0, -1.2, 0.1); ctx.stroke(); ctx.globalAlpha = 1;
  // упор для большого пальца
  ctx.fillStyle = tone(s.accent, -0.1);
  rrect(ctx, cx - rx * 0.6, cy - ry - 6, rx * 1.3, 8, 4); ctx.fill();
  if (t >= 3) { ctx.fillStyle = trim; rrect(ctx, cx - rx * 0.6, cy - ry - 6, rx * 1.3, 2, 1); ctx.fill(); }
  // щека
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  disc(ctx, cx, cy, rx, s.body, ry);
  paintSurface(ctx, s, s.body, cx - rx, cy - ry, 2 * rx, 2 * ry);
  if (s.paint) shadeDisc(ctx, cx, cy, rx, ry);
  // у дорогих карбоновая вставка в щеке
  if (t >= 3 && !s.paint) {
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx - rx * 0.28, cy, rx * 0.48, ry * 0.7, 0, 0, Math.PI * 2); ctx.clip();
    carbon(ctx, cx - rx, cy - ry, rx * 1.2, ry * 2); ctx.restore();
    ctx.strokeStyle = trim; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(cx - rx * 0.28, cy, rx * 0.48, ry * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (t >= 4) engrave(ctx, cx, cy, rx * 0.82, GOLDEN, 8, ry * 0.8);
  ctx.restore();
  rim(ctx, cx, cy, rx - 1.5, trim, t >= 3 ? 3.4 : 2.4, ry - 1.5);
  // магнитный тормоз: у дорогих с риской и шкалой
  const mx = cx - rx * 0.28, my = cy;
  disc(ctx, mx, my, t >= 3 ? 10 : 8, s.accent);
  if (t >= 2) knurl(ctx, mx, my, t >= 3 ? 10 : 8, 24);
  disc(ctx, mx, my, 3, s.metal);
  if (t >= 3) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, my - 4); ctx.lineTo(mx, my - 8); ctx.stroke(); }
  // отверстия облегчения у точёных
  const n = t >= 2 ? (s.holes ?? 6) : 0;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.62 + (i / Math.max(1, n - 1)) * 0.76);
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rx * 0.8, cy + Math.sin(a) * ry * 0.78, 3.6, 2.6, a, 0, Math.PI * 2); ctx.fill();
  }
  if (t >= 2) for (const a of [-2.4, 2.4, -0.3]) screw(ctx, cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.86, 1.8, trim);
  if (t >= 3) shine(ctx, cx, cy, rx - 5, ry - 5);
  // звезда фрикциона
  const hx = cx + rx * 0.38, hy = cy + ry * 0.05;
  star(ctx, hx, hy, 18, 6, t >= 4 ? GOLDEN : s.accent);
  disc(ctx, hx, hy, 6, s.metal);
  // двойная ручка: у простых стержень, у дорогих длинный фрезерованный (power handle)
  const a = -1.15, L = t >= 3 ? 42 : 36;
  const x1 = hx + Math.cos(a) * L, y1 = hy + Math.sin(a) * L;
  const x2 = hx - Math.cos(a) * L, y2 = hy - Math.sin(a) * L;
  if (t >= 2) arm(ctx, x2, y2, x1, y1, s.metal, 7, 7, t >= 3, t >= 4);
  else crank(ctx, x2, y2, x1, y1, s.metal, 5);
  if (t >= 4) gem(ctx, hx, hy, 4.5, s.accent); else disc(ctx, hx, hy, 4.5, s.accent);
  const ks = { ...s, knobShape: s.knobShape ?? "paddle" } as ReelLook;
  tKnob(ctx, x1, y1, ks, 1);
  tKnob(ctx, x2, y2, ks, 1);
}

/** Звезда фрикциона */
function star(ctx: Ctx, x: number, y: number, r: number, n: number, color: string) {
  ctx.save(); ctx.translate(x, y);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
  g.addColorStop(0, tone(color, 0.4)); g.addColorStop(1, tone(color, -0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.55 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.restore();
}

// ── морской мультипликатор ──────────────────────────────────

function drawMulti(ctx: Ctx, s: ReelLook, lever: boolean) {
  const t = tierOf(s);
  const trim = t >= 4 ? GOLDEN : s.metal;
  const cx = 96, cy = 108, R = 54;
  // зажим на удилище
  foot(ctx, 178, cy + R - 4, s.metal, -1);
  hcyl(ctx, 58, 142, 172, 7, s.metal);
  if (t >= 3) { hcyl(ctx, 62, 70, 172, 11, trim); hcyl(ctx, 130, 138, 172, 11, trim); }
  // барабан с леской за щекой
  disc(ctx, cx + 9, cy - 3, R, tone(s.body, -0.45));
  ctx.strokeStyle = s.line; ctx.lineWidth = 5; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(cx + 9, cy - 3, R - 4, -1.4, 0.2); ctx.stroke();
  ctx.globalAlpha = 1;
  // стяжки рамы
  for (const [px, py] of [[cx - R * 0.72, cy - R * 0.72], [cx + R * 0.95, cy - R * 0.1], [cx - R * 0.85, cy + R * 0.55]] as const) {
    hcyl(ctx, px, px + 14, py, 6, trim);
  }
  // щека: у дорогих с вырезами-лепестками вокруг ступицы
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  if (t >= 2) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.1;
      const px = cx + Math.cos(a) * R * 0.66, py = cy + Math.sin(a) * R * 0.66;
      ctx.moveTo(px + 5, py); ctx.ellipse(px, py, 5, 8.5, a, 0, Math.PI * 2);
    }
  }
  ctx.clip("evenodd");
  disc(ctx, cx, cy, R, s.body);
  paintSurface(ctx, s, s.body, cx - R, cy - R, 2 * R, 2 * R);
  if (s.paint) shadeDisc(ctx, cx, cy, R, R);
  if (t >= 4) {
    if (!s.paint) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2); ctx.clip();
    carbon(ctx, cx - R * 0.5, cy - R * 0.5, R, R); ctx.restore(); }
    engrave(ctx, cx, cy, R * 0.84, s.accent === GOLDEN ? "#fff" : GOLDEN, 12);
  }
  ctx.restore();
  // ободок; у премиум витой «канат»
  rim(ctx, cx, cy, R - 2, trim, 4);
  if (t >= 4) {
    ctx.strokeStyle = tone(GOLDEN, -0.45); ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.lineTo(cx + Math.cos(a + 0.06) * R, cy + Math.sin(a + 0.06) * R); ctx.stroke();
    }
  } else if (t >= 3) knurl(ctx, cx, cy, R - 2, 64);
  if (t < 2) { ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2); ctx.stroke(); }
  if (t >= 4) { ctx.strokeStyle = GOLDEN; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, Math.PI * 2); ctx.stroke(); }
  // винты по кругу
  for (let i = 0; i < (t >= 3 ? 8 : 6); i++) {
    const a = (i / (t >= 3 ? 8 : 6)) * Math.PI * 2 + 0.5;
    screw(ctx, cx + Math.cos(a) * R * 0.88, cy + Math.sin(a) * R * 0.88, t >= 3 ? 2.6 : 2.2, trim);
  }
  // кнопка трещотки; у дорогих ещё кнопка второй скорости
  disc(ctx, cx - R * 0.45, cy + R * 0.45, 6, s.accent);
  if (t >= 3) { disc(ctx, cx - R * 0.2, cy + R * 0.62, 5, trim); disc(ctx, cx - R * 0.2, cy + R * 0.62, 2.4, "#c8322f"); }
  if (t >= 3) shine(ctx, cx, cy, R - 7);
  const hx = cx + R * 0.12, hy = cy + R * 0.08;
  if (lever) {
    // рычаг фрикциона: дуга со шкалой и рычаг
    ctx.strokeStyle = tone(s.metal, -0.3); ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(hx, hy, R * 0.62, Math.PI * 1.12, Math.PI * 1.62); ctx.stroke();
    ctx.strokeStyle = s.accent; ctx.lineWidth = 1.2;
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (1.12 + i * 0.5 / 6);
      ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * R * 0.56, hy + Math.sin(a) * R * 0.56); ctx.lineTo(hx + Math.cos(a) * R * 0.68, hy + Math.sin(a) * R * 0.68); ctx.stroke();
    }
    // упор «страйк» на шкале у дорогих
    if (t >= 3) { const a = Math.PI * 1.45; disc(ctx, hx + Math.cos(a) * R * 0.62, hy + Math.sin(a) * R * 0.62, 3, "#c8322f"); }
    const la = Math.PI * 1.3;
    const lx = hx + Math.cos(la) * R * 0.86, ly = hy + Math.sin(la) * R * 0.86;
    if (t >= 3) arm(ctx, hx, hy, lx, ly, s.accent, 9, 6, true);
    else crank(ctx, hx, hy, lx, ly, s.accent, 6);
    disc(ctx, lx, ly, 6, t >= 4 ? GOLDEN : s.accent);
    disc(ctx, hx, hy, 11, trim);
  } else {
    star(ctx, hx, hy, 19, 5, t >= 4 ? GOLDEN : s.accent);
    disc(ctx, hx, hy, 7, s.metal);
  }
  // ручка: одна, длинная, большой кноб; у дорогих фрезерованная, у премиум карбон
  const kx = hx + 42, ky = hy + 30;
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(kx + 4, ky + 5, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
  if (t >= 2) arm(ctx, hx, hy, kx, ky, s.metal, 13, 9, t >= 3, t >= 4);
  else crank(ctx, hx, hy, kx, ky, s.metal, 7);
  if (t >= 4) gem(ctx, hx, hy, 5, s.accent); else disc(ctx, hx, hy, 5, s.accent);
  tKnob(ctx, kx, ky, s, 1.35);
}
