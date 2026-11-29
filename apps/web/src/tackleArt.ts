/**
 * Крючки, наживки и приманки, нарисованные кодом, как удилища, катушки и лески.
 * Вид задаётся параметрами HookLook и BaitLook в данных. Холст 200×200, результат кэшируется.
 * Приманки смотрят головой влево, крючки висят снизу.
 */
import type { BaitLook, HookLook } from "@bite/shared";
import { paintSurface } from "./paintArt";

type Ctx = CanvasRenderingContext2D;
const S = 200;
const GOLD = "#d9b25a";
const NICKEL = "#c8ced6";

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function tone(hex: string, t: number): string {
  const [r, g, b] = rgb(hex);
  const to = t > 0 ? 255 : 0, k = Math.abs(t);
  const f = (v: number) => Math.round(v + (to - v) * k);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function rgba(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
/** Псевдослучайное число от целого: одинаковый рисунок при каждой отрисовке */
function rnd(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const cache = new Map<string, HTMLCanvasElement>();
function canvas(key: string, px: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  let cv = cache.get(key + px);
  if (cv) return cv;
  cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d")!;
  ctx.scale(px / S, px / S);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  draw(ctx);
  cache.set(key + px, cv);
  return cv;
}

// ── металл ──────────────────────────────────────────────────

/** Обводка металлом: тёмный край, цвет, блик */
function metalStroke(ctx: Ctx, path: Path2D, color: string, w: number) {
  ctx.strokeStyle = tone(color, -0.6); ctx.lineWidth = w + 1.6; ctx.stroke(path);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(path);
  ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(0.6, w * 0.3); ctx.stroke(path);
}

/**
 * Одинарный крючок в своих координатах: ушко в (0,0), цевьё вниз на L, изгиб радиуса r влево,
 * жало вверх. Возвращает путь без ушка.
 */
function jPath(L: number, r: number, point: number, kind: "single" | "carp" | "offset" | "circle"): Path2D {
  const p = new Path2D();
  if (kind === "offset") {
    // излом под силикон: вниз, вбок, снова вниз
    p.moveTo(0, 0); p.lineTo(0, L * 0.12); p.lineTo(-r * 0.55, L * 0.24); p.lineTo(-r * 0.55, L * 0.3); p.lineTo(0, L * 0.38);
    p.lineTo(0, L);
  } else if (kind === "carp") {
    p.moveTo(0, 0); p.quadraticCurveTo(-r * 0.35, L * 0.5, 0, L);
  } else {
    p.moveTo(0, 0); p.lineTo(0, L);
  }
  if (kind === "circle") {
    // круглый изгиб, жало поднимается и резко загибается к цевью, между ними широкий зазор
    p.arc(-r, L, r, 0, Math.PI, false);
    p.lineTo(-r * 2, L - r * 0.45);
    p.quadraticCurveTo(-r * 2, L - r * 1.15, -r * 1.3, L - r * 1.15);
  } else {
    p.arc(-r, L, r, 0, Math.PI, false);
    p.lineTo(-r * 2 + (kind === "carp" ? r * 0.35 : 0), L - point);
  }
  return p;
}

/** Бородка у жала */
function barb(ctx: Ctx, x: number, y: number, dir: number, color: string, s: number) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dir * 3.2 * s, y + 5.5 * s); ctx.lineTo(x + dir * 0.4 * s, y + 4.5 * s); ctx.closePath(); ctx.fill();
}

/** Одинарный крючок на холсте: (x,y) ушко, s масштаб, rot поворот */
function drawJ(ctx: Ctx, x: number, y: number, s: number, rot: number, metal: string, kind: "single" | "carp" | "offset" | "circle" = "single", eye: "ring" | "spade" = "ring", wire = 2.6) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const L = kind === "circle" ? 40 : 42, r = kind === "circle" ? 15 : 12, point = kind === "carp" ? 20 : 24;
  const path = jPath(L, r, point, kind);
  metalStroke(ctx, path, metal, wire);
  if (kind === "circle") {
    // жало смотрит на цевьё, бородка назад
    const tx = -r * 1.3, ty = L - r * 1.15;
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(tx - 1, ty - wire * 0.5); ctx.lineTo(tx + 4, ty); ctx.lineTo(tx - 1, ty + wire * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tone(metal, -0.2); ctx.beginPath(); ctx.moveTo(tx + 1, ty + 0.6); ctx.lineTo(tx - 4.5, ty + 4.2); ctx.lineTo(tx - 2.4, ty + 0.6); ctx.closePath(); ctx.fill();
  }
  if (kind !== "circle") barb(ctx, -r * 2 + (kind === "carp" ? r * 0.35 : 0) + 0.2, L - point + 1, 1, tone(metal, -0.2), 1);
  // ушко
  if (eye === "ring") {
    const e = new Path2D(); e.ellipse(0, -4, 3.6, 4.4, 0, 0, Math.PI * 2);
    metalStroke(ctx, e, metal, wire * 0.85);
  } else {
    ctx.fillStyle = metal; ctx.beginPath(); ctx.ellipse(0, -1.5, 3.4, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Тройник: колечко сверху, три крючка (левый, правый, передний) */
function drawTreble(ctx: Ctx, x: number, y: number, s: number, metal: string, fluff?: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const shank = new Path2D(); shank.moveTo(0, 0); shank.lineTo(0, 26);
  const left = new Path2D(); left.moveTo(0, 26); left.arc(-8, 26, 8, 0, Math.PI * 0.95); left.lineTo(-16, 12);
  const right = new Path2D(); right.moveTo(0, 26); right.arc(8, 26, 8, Math.PI, Math.PI * 0.05, true); right.lineTo(16, 12);
  const mid = new Path2D(); mid.moveTo(0, 26); mid.lineTo(0, 32); mid.quadraticCurveTo(0, 36, 3, 34);
  if (fluff) {
    // опушка тройника: перья или люрекс
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = i % 3 === 0 ? "#fff" : fluff; ctx.lineWidth = 1.4;
      const a = -0.5 + i * 0.12;
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.quadraticCurveTo(Math.sin(a) * 12, 18, Math.sin(a) * 9, 34); ctx.stroke();
    }
  }
  metalStroke(ctx, mid, tone(metal, -0.25), 2.2);
  metalStroke(ctx, shank, metal, 2.6);
  metalStroke(ctx, left, metal, 2.4);
  metalStroke(ctx, right, metal, 2.4);
  barb(ctx, -16, 13, 1, tone(metal, -0.2), 0.9);
  barb(ctx, 16, 13, -1, tone(metal, -0.2), 0.9);
  const e = new Path2D(); e.ellipse(0, -3, 3.2, 3.8, 0, 0, Math.PI * 2); metalStroke(ctx, e, metal, 2);
  ctx.restore();
}

/** Заводное кольцо */
function splitRing(ctx: Ctx, x: number, y: number, r: number, metal: string) {
  const p = new Path2D(); p.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
  metalStroke(ctx, p, metal, 1.8);
  ctx.strokeStyle = tone(metal, -0.5); ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.ellipse(x, y, r - 1.2, r * 0.8 - 1, 0, 0, Math.PI * 2); ctx.stroke();
}

/** Вертлюжок с карабином */
function swivel(ctx: Ctx, x: number, y: number, s: number, metal: string, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const a = new Path2D(); a.ellipse(0, 0, 3, 3.6, 0, 0, Math.PI * 2); metalStroke(ctx, a, metal, 1.6);
  ctx.fillStyle = tone(metal, -0.1); ctx.beginPath(); ctx.ellipse(0, 8, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-1, 5); ctx.lineTo(-1, 11); ctx.stroke();
  const b = new Path2D(); b.ellipse(0, 16, 3, 3.6, 0, 0, Math.PI * 2); metalStroke(ctx, b, metal, 1.6);
  ctx.restore();
}

/** Леска-поводок с края холста к ушку */
function leader(ctx: Ctx, x0: number, y0: number, x1: number, y1: number) {
  ctx.strokeStyle = "rgba(225,235,242,.75)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 6, x1, y1); ctx.stroke();
}

/** Глаз приманки: белок, цветная радужка, зрачок, блик. 3D-глаз у дорогих */
function eye(ctx: Ctx, x: number, y: number, r: number, iris = "#f2c94c", t = 1) {
  ctx.fillStyle = t >= 2 ? "#f6f2e6" : "#e8e8e8"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r * 0.75);
  g.addColorStop(0, tone(iris, 0.4)); g.addColorStop(1, tone(iris, -0.3));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0b0e12"; ctx.beginPath(); ctx.arc(x + r * 0.05, y, r * 0.38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.2, 0, Math.PI * 2); ctx.fill();
  if (t >= 3) { ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); }
}

/** Камень-вставка для жемчужных */
function gem(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, "#fff"); g.addColorStop(0.35, tone(color, 0.3)); g.addColorStop(1, tone(color, -0.4));
  ctx.fillStyle = g; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
}

/** Свечение вокруг жемчужных и светящихся */
function glowHalo(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, rgba(color, 0.45)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ── рисунки на теле ─────────────────────────────────────────

/** Рисунок внутри уже заданного клипа тела */
function pattern(ctx: Ctx, b: BaitLook, x: number, y: number, w: number, h: number) {
  const acc = b.accent ?? "#1d1f24";
  switch (b.pattern) {
    case "stripes":
      ctx.fillStyle = rgba(acc, 0.55);
      for (let i = 0; i < 6; i++) { const xx = x + w * (0.18 + i * 0.13); ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + 6, y); ctx.lineTo(xx + 2, y + h * 0.7); ctx.lineTo(xx - 3, y + h * 0.7); ctx.fill(); }
      break;
    case "firetiger":
      ctx.fillStyle = rgba(acc, 0.75);
      for (let i = 0; i < 6; i++) { const xx = x + w * (0.15 + i * 0.13); ctx.beginPath(); ctx.moveTo(xx, y); ctx.quadraticCurveTo(xx + 8, y + h * 0.3, xx + 1, y + h * 0.62); ctx.lineTo(xx - 3, y + h * 0.6); ctx.quadraticCurveTo(xx + 2, y + h * 0.3, xx - 4, y); ctx.fill(); }
      break;
    case "dots":
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = rgba(i % 2 ? acc : "#ffffff", 0.7);
        ctx.beginPath(); ctx.arc(x + rnd(i) * w, y + rnd(i + 50) * h * 0.6, 1.2 + rnd(i + 9) * 1.8, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case "scales":
      ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 0.7;
      for (let yy = y + 3, row = 0; yy < y + h; yy += 5, row++)
        for (let xx = x + (row % 2) * 3.5; xx < x + w; xx += 7) { ctx.beginPath(); ctx.arc(xx, yy, 3.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      break;
    case "holo": {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc", "#d4fff0", "#cdeffd"].forEach((c, i) => g.addColorStop(i / 5, rgba(c, 0.55)));
      ctx.fillStyle = g; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.6;
      for (let xx = x; xx < x + w; xx += 4) { ctx.beginPath(); ctx.moveTo(xx, y + h * 0.25); ctx.lineTo(xx + 3, y + h * 0.75); ctx.stroke(); }
      break;
    }
    case "glitter":
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 3 ? "rgba(255,255,255,.85)" : rgba(acc, 0.9);
        ctx.fillRect(x + rnd(i * 3) * w, y + rnd(i * 7) * h, 1.3, 1.3);
      }
      break;
  }
}

// ── рыбье тело (воблеры, живец) ─────────────────────────────

/** Контур тела: голова в x0 (слева), хвост в x1 */
function bodyPath(x0: number, x1: number, cy: number, h: number, fat = 0.5, tailH = 0.35): Path2D {
  const w = x1 - x0, p = new Path2D();
  p.moveTo(x0, cy);
  p.bezierCurveTo(x0 + w * 0.05, cy - h * 0.55, x0 + w * fat, cy - h * 0.62, x1, cy - h * tailH);
  p.lineTo(x1, cy + h * tailH * 0.9);
  p.bezierCurveTo(x0 + w * fat, cy + h * 0.62, x0 + w * 0.05, cy + h * 0.5, x0, cy);
  p.closePath();
  return p;
}

/** Окраска тела: спина, брюхо, рисунок, блик, жабра */
function fillBody(ctx: Ctx, b: BaitLook, path: Path2D, x0: number, x1: number, cy: number, h: number, gill = true) {
  ctx.save(); ctx.clip(path);
  const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  g.addColorStop(0, tone(b.body, -0.25)); g.addColorStop(0.35, b.body); g.addColorStop(0.62, b.belly ?? tone(b.body, 0.6)); g.addColorStop(1, tone(b.belly ?? b.body, 0.2));
  ctx.fillStyle = g; ctx.fillRect(x0 - 2, cy - h, x1 - x0 + 4, h * 2);
  if (b.paint) paintSurface(ctx, b, b.body, x0, cy - h / 2, x1 - x0, h * 0.62);
  pattern(ctx, b, x0, cy - h / 2, x1 - x0, h);
  // блик по спине
  ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.beginPath(); ctx.ellipse(x0 + (x1 - x0) * 0.45, cy - h * 0.22, (x1 - x0) * 0.36, h * 0.07, -0.04, 0, Math.PI * 2); ctx.fill();
  if (gill) { ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x0 + h * 0.2, cy, h * 0.42, -0.9, 0.9); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 1; ctx.stroke(path);
}

/** Хвост рыбы */
function fishTail(ctx: Ctx, x: number, cy: number, h: number, color: string, forked = true) {
  ctx.fillStyle = tone(color, -0.1);
  ctx.beginPath(); ctx.moveTo(x - 2, cy - h * 0.12);
  if (forked) { ctx.lineTo(x + h * 0.7, cy - h * 0.6); ctx.quadraticCurveTo(x + h * 0.35, cy, x + h * 0.7, cy + h * 0.6); }
  else { ctx.quadraticCurveTo(x + h * 0.8, cy - h * 0.7, x + h * 0.75, cy); ctx.quadraticCurveTo(x + h * 0.8, cy + h * 0.7, x - 2, cy + h * 0.12); }
  ctx.lineTo(x - 2, cy + h * 0.12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 0.7;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x, cy + i * h * 0.03); ctx.lineTo(x + h * 0.55, cy + i * h * 0.14); ctx.stroke(); }
}

/** Лопатка воблера: прозрачный пластик */
function lip(ctx: Ctx, x: number, y: number, len: number, angle: number, wide: number, tint = "#d8eef7") {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-angle);
  ctx.fillStyle = rgba(tint, 0.3); ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -wide * 0.4); ctx.lineTo(-len, -wide * 0.55); ctx.quadraticCurveTo(-len - wide * 0.4, 0, -len, wide * 0.55); ctx.lineTo(0, wide * 0.4); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(-len * 0.8, -wide * 0.3, len * 0.5, 1.5);
  ctx.restore();
}

// ── крючки ──────────────────────────────────────────────────

export function renderHook(h: HookLook, px = 200): HTMLCanvasElement {
  return canvas("h" + JSON.stringify(h), px, (ctx) => drawHook(ctx, h));
}

function drawHook(ctx: Ctx, h: HookLook) {
  const t = h.tier ?? 1, metal = h.metal;
  const multi = h.type === "treble" || h.type === "double";
  // масштаб: крупные номера рисуются крупнее, но и мелкие хорошо видны
  const s = Math.min(2.5, 1.3 + h.size * 1.1);
  if (h.gem) glowHalo(ctx, 100, 100, 92, h.gem);
  // ушко в (ex, ey), фигура по центру холста
  const circle = h.type === "circle";
  const ex = multi ? 100 : 100 + (circle ? 15 : 12) * s, ey = multi ? 100 - 19 * s * 1.3 : 104 - (circle ? 27 : 27) * s;
  leader(ctx, 198, 6, ex, ey - 5 * s);
  if (h.type === "treble") drawTreble(ctx, ex, ey, s * 1.3, metal, t >= 3 ? (h.gem ?? "#c8322f") : undefined);
  else if (h.type === "double") {
    ctx.save(); ctx.translate(ex, ey); ctx.scale(s * 1.2, s * 1.2);
    const shank = new Path2D(); shank.moveTo(0, 0); shank.lineTo(0, 30);
    const left = new Path2D(); left.moveTo(0, 30); left.arc(-9, 30, 9, 0, Math.PI); left.lineTo(-18, 12);
    const right = new Path2D(); right.moveTo(0, 30); right.arc(9, 30, 9, Math.PI, 0, true); right.lineTo(18, 12);
    metalStroke(ctx, shank, metal, 2.8); metalStroke(ctx, left, metal, 2.5); metalStroke(ctx, right, metal, 2.5);
    barb(ctx, -18, 13, 1, tone(metal, -0.2), 1); barb(ctx, 18, 13, -1, tone(metal, -0.2), 1);
    const e = new Path2D(); e.ellipse(0, -3.5, 3.4, 4.2, 0, 0, Math.PI * 2); metalStroke(ctx, e, metal, 2.2);
    ctx.restore();
  } else drawJ(ctx, ex, ey, s, 0, metal, h.type, h.eye ?? "ring", t >= 3 ? 3 : 2.6);

  // кембрик-стопор на цевье у дорогих одинарных
  if (t >= 2 && !multi) {
    ctx.fillStyle = h.type === "carp" ? "#3b4a2a" : "#c8322f";
    ctx.beginPath(); ctx.roundRect(ex - 3.6, ey + 6 * s, 7.2, 5 * s, 2.5); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(ex - 2.6, ey + 6.5 * s, 1.6, 4 * s);
  }
  // блик на жале у дорогих: химическая заточка
  if (t >= 3) {
    const px = multi ? ex - 16 * s * 1.3 : h.type === "circle" ? ex - 16 * s : h.type === "carp" ? ex - 19.8 * s : ex - 24 * s;
    const py = multi ? ey + 12 * s * 1.3 : h.type === "circle" ? ey + 23 * s : h.type === "carp" ? ey + 22 * s : ey + 18 * s;
    const g = ctx.createRadialGradient(px, py, 0, px, py, 7); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(px - 7, py - 7, 14, 14);
  }
  // перламутровый отлив по цевью у жемчужных
  if (h.paint) {
    ctx.save(); ctx.globalAlpha = 0.7;
    const g = ctx.createLinearGradient(ex, ey, ex, ey + 42 * s);
    ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc"].forEach((c, i) => g.addColorStop(i / 3, c));
    ctx.strokeStyle = g; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(ex + 0.8, ey + 4); ctx.lineTo(ex + 0.8, ey + 40 * s); ctx.stroke();
    ctx.restore();
  }
  if (h.gem) gem(ctx, ex, ey - 4 * s, 6, h.gem);
  // золотая гравировка у топовых
  if (t >= 4 && !multi) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9;
    for (let i = 0; i < 4; i++) { const y = ey + (16 + i * 4) * s; ctx.beginPath(); ctx.moveTo(ex - 2.5, y); ctx.lineTo(ex + 2.5, y + 2); ctx.stroke(); }
  }
}

// ── наживки и приманки ──────────────────────────────────────

export function renderBait(b: BaitLook, px = 200): HTMLCanvasElement {
  return canvas("b" + JSON.stringify(b), px, (ctx) => {
    ctx.save();
    const k = Math.min(1.15, 0.8 + 0.2 * b.size);
    ctx.translate(100, 100); ctx.scale(k, k); ctx.translate(-100, -100);
    if (b.gem || b.glow) glowHalo(ctx, 100, 98, 92, b.gem ?? b.body);
    // приманки с подвешенными тройниками опускаем, чтобы стояли по центру
    if (LOWER.has(b.type)) ctx.translate(0, 14);
    DRAW[b.type](ctx, b);
    ctx.restore();
  });
}

const M = (b: BaitLook) => b.metal ?? NICKEL;
const LOWER = new Set<BaitLook["type"]>(["spinner", "spoon", "pilker", "twister", "vibrotail", "softworm", "softfrog", "swimbait", "minnow", "crank", "popper", "walker", "rattlin", "glide", "mouse", "squidjig", "octopus", "skirt"]);

const DRAW: Record<BaitLook["type"], (ctx: Ctx, b: BaitLook) => void> = {
  // ── натуральные: на крючке ──
  worm: (ctx, b) => wormOnHook(ctx, b, 7.5, 3),
  crawler: (ctx, b) => wormOnHook(ctx, b, 11, 4),
  bloodworm: (ctx, b) => {
    baitHook(ctx, b);
    // пучок мотылей, насаженный на изгиб, свисает вниз
    for (let i = 0; i < 11; i++) {
      const a = -0.9 + i * 0.18, len = 46 + rnd(i) * 30;
      const p = new Path2D(); p.moveTo(104 + i * 1.2, 108);
      p.bezierCurveTo(104 + Math.sin(a) * 20, 128, 104 + Math.sin(a) * 34 + Math.sin(i) * 8, 140, 104 + Math.sin(a) * 50, 108 + len);
      ctx.strokeStyle = tone(b.body, -0.4); ctx.lineWidth = 4.2; ctx.stroke(p);
      ctx.strokeStyle = b.body; ctx.lineWidth = 3; ctx.stroke(p);
      ctx.save(); ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 3; ctx.setLineDash([1, 2.4]); ctx.stroke(p); ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 0.8; ctx.stroke(p);
    }
    hookPoint(ctx, b);
  },
  maggot: (ctx, b) => {
    baitHook(ctx, b);
    // три опарыша насажены за кончик, висят гроздью
    larva(ctx, 96, 96, 1.3, b.body, b.accent, 1.5);
    larva(ctx, 112, 122, 0.2, b.body, b.accent, 1.5);
    larva(ctx, 136, 104, -1.1, b.body, b.accent, 1.5);
    larva(ctx, 60, 166, 0.4, b.body, b.accent, 1.3); larva(ctx, 150, 168, -0.3, b.body, b.accent, 1.3);
    hookPoint(ctx, b);
  },
  bread: (ctx, b) => ball(ctx, b, 40, "bread"),
  dough: (ctx, b) => ball(ctx, b, 34, "dough"),
  boilie: (ctx, b) => {
    // волосяная оснастка: крючок, волос из-под изгиба, два бойла
    baitHook(ctx, b, "carp");
    ctx.strokeStyle = "rgba(235,235,235,.85)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(128, 80); ctx.quadraticCurveTo(140, 110, 126, 128); ctx.stroke();
    sphere(ctx, 118, 140, 22, b.body, b.pattern === "dots" ? b.accent : undefined);
    sphere(ctx, 112, 178, 18, b.belly ?? b.body, b.pattern === "dots" ? b.accent : undefined);
    if (b.paint) { ctx.save(); ctx.beginPath(); ctx.arc(118, 140, 22, 0, Math.PI * 2); ctx.clip(); ctx.globalAlpha = 0.7; paintSurface(ctx, b, b.body, 96, 118, 44, 44); ctx.restore(); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(110, 132, 5, 0, Math.PI * 2); ctx.fill(); }
    if (b.gem) gem(ctx, 112, 178, 6, b.gem);
    // стопор
    ctx.fillStyle = b.accent ?? "#f2c94c"; ctx.fillRect(105, 195, 14, 4);
  },
  pellet: (ctx, b) => {
    baitHook(ctx, b, "carp");
    ctx.strokeStyle = "rgba(235,235,235,.85)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(128, 80); ctx.quadraticCurveTo(140, 110, 126, 126); ctx.stroke();
    const pel = (x: number, y: number, r: number, k = 1) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(k, k);
      ctx.fillStyle = tone(b.body, -0.35); ctx.beginPath(); ctx.roundRect(-14, -10, 28, 20, 5); ctx.fill();
      ctx.fillStyle = b.body; ctx.beginPath(); ctx.roundRect(-14, -10, 23, 20, 5); ctx.fill();
      ctx.fillStyle = tone(b.body, 0.25); ctx.beginPath(); ctx.ellipse(9, 0, 5, 9.6, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 9; i++) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(-11 + rnd(i + x) * 18, -7 + rnd(i + y) * 14, 1.4, 1.4); }
      ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fillRect(-12, -8, 18, 3);
      ctx.restore();
    };
    pel(124, 140, 1.5, 1.2); pel(50, 160, -0.4); pel(76, 176, 0.2); pel(160, 172, 1.1);
  },
  corn: (ctx, b) => {
    baitHook(ctx, b);
    for (const [x, y, r] of [[128, 66, 0], [128, 90, 0.3], [112, 110, 1.4], [92, 92, 2.8]] as const) kernel(ctx, x, y, r, b.body, 1.35);
    kernel(ctx, 56, 164, 0.6, b.body, 1.2); kernel(ctx, 150, 170, -0.4, b.body, 1.2);
    hookPoint(ctx, b);
  },
  pea: (ctx, b) => {
    baitHook(ctx, b);
    for (const [x, y, r] of [[128, 86, 14], [106, 108, 14], [52, 162, 12], [80, 174, 11], [152, 166, 12]] as const) {
      sphere(ctx, x, y, r, b.body);
      ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0.3, 1.6); ctx.stroke();
    }
    hookPoint(ctx, b);
  },
  crayfish: (ctx, b) => {
    baitHook(ctx, b);
    // раковая шейка: сегменты панциря и веер хвоста, крючок насквозь
    ctx.save(); ctx.translate(100, 116); ctx.rotate(0.5);
    for (let i = 0; i < 6; i++) {
      const x = -44 + i * 14, r = 17 - i * 1.5;
      const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, tone(b.body, 0.25)); g.addColorStop(0.6, b.body); g.addColorStop(1, tone(b.body, -0.3));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, 0, 9.6, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = tone(b.body, -0.45); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = rgba(b.belly ?? "#ffffff", 0.7); ctx.beginPath(); ctx.ellipse(x, r * 0.55, 7, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.25)"; for (let k = 0; k < 4; k++) ctx.fillRect(x - 4 + rnd(i * 9 + k) * 8, -r * 0.6 + rnd(i + k * 3) * r * 0.6, 1.3, 1.3);
    }
    ctx.fillStyle = tone(b.body, -0.1);
    for (const a of [-0.7, -0.25, 0.25, 0.7]) { ctx.save(); ctx.translate(40, 0); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(12, 0, 14, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.7; ctx.stroke(); ctx.restore(); }
    // мясо на срезе
    ctx.fillStyle = b.belly ?? "#f6e0c8"; ctx.beginPath(); ctx.ellipse(-54, 0, 5, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    hookPoint(ctx, b);
  },
  frog: (ctx, b) => {
    // крючок через губы
    frogBody(ctx, b, 104, 118, false);
    const p = new Path2D(); p.moveTo(64, 86); p.quadraticCurveTo(60, 112, 76, 118); metalStroke(ctx, p, M(b), 3);
    const e = new Path2D(); e.ellipse(64, 82, 4, 4.6, 0, 0, Math.PI * 2); metalStroke(ctx, e, M(b), 2.4);
    leader(ctx, 198, 10, 64, 78);
  },
  livefish: (ctx, b) => {
    const x0 = 34, x1 = 150, cy = 104, h = 46;
    const body = bodyPath(x0, x1, cy, h, 0.4, 0.18);
    fishTail(ctx, x1, cy, h, b.body);
    // плавники
    ctx.fillStyle = rgba(b.accent ?? b.body, 0.85);
    ctx.beginPath(); ctx.moveTo(84, cy - h * 0.48); ctx.quadraticCurveTo(100, cy - h * 0.95, 116, cy - h * 0.42); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(70, cy + h * 0.4); ctx.lineTo(80, cy + h * 0.75); ctx.lineTo(88, cy + h * 0.42); ctx.closePath(); ctx.fill();
    fillBody(ctx, b, body, x0, x1, cy, h);
    eye(ctx, x0 + 12, cy - 5, 5, "#e6e0c8", 1);
    // крючок через спину
    drawJ(ctx, 98, 64, 1.1, 0.35, M(b), "single", "ring", 2.6);
    leader(ctx, 196, 16, 98, 60);
  },
  shrimp: (ctx, b) => {
    drawJ(ctx, 138, 36, 1.8, 0.15, M(b), "single", "ring", 2.6);
    leader(ctx, 196, 14, 138, 30);
    ctx.save(); ctx.translate(100, 112);
    // изогнутое тело из сегментов
    for (let i = 6; i >= 0; i--) {
      const a = Math.PI * (0.95 - i * 0.12), r = 34;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.85 - 6, sz = 13 - i * 0.9;
      ctx.fillStyle = rgba(b.body, 0.9); ctx.beginPath(); ctx.ellipse(x, y, sz, sz * 0.8, a, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.ellipse(x - 2, y - 3, sz * 0.4, sz * 0.2, a, 0, Math.PI * 2); ctx.fill();
    }
    // голова, глаз, усы
    ctx.fillStyle = tone(b.body, -0.05); ctx.beginPath(); ctx.ellipse(-36, -4, 14, 10, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(-42, -9, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tone(b.body, -0.2); ctx.lineWidth = 0.9;
    for (const d of [0, 6, 12]) { ctx.beginPath(); ctx.moveTo(-48, -6); ctx.bezierCurveTo(-70, -30 - d, -60, -60 - d, -30 + d, -70 - d); ctx.stroke(); }
    // ножки
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-28 + i * 7, 6); ctx.lineTo(-30 + i * 7, 18); ctx.stroke(); }
    // хвостовой веер
    ctx.fillStyle = tone(b.body, -0.1);
    ctx.beginPath(); ctx.moveTo(28, 12); ctx.lineTo(44, 34); ctx.lineTo(24, 30); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  squid: (ctx, b) => {
    drawJ(ctx, 150, 30, 1.6, 0.1, M(b), "single", "ring", 2.8);
    leader(ctx, 196, 12, 150, 24);
    ctx.save(); ctx.translate(96, 104); ctx.rotate(-0.25);
    // мантия
    const p = new Path2D(); p.moveTo(-60, 0); p.quadraticCurveTo(-58, -20, -20, -18); p.lineTo(36, -14); p.lineTo(36, 14); p.lineTo(-20, 18); p.quadraticCurveTo(-58, 20, -60, 0);
    ctx.fillStyle = b.body; ctx.fill(p);
    ctx.save(); ctx.clip(p);
    for (let i = 0; i < 60; i++) { ctx.fillStyle = rgba(b.accent ?? "#a0522d", 0.5 + rnd(i) * 0.4); ctx.beginPath(); ctx.arc(-58 + rnd(i * 2) * 94, -16 + rnd(i * 3) * 32, 0.8 + rnd(i * 5) * 1.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(-50, -10, 80, 4);
    ctx.restore();
    // плавник
    ctx.fillStyle = tone(b.body, -0.1); ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-74, -16); ctx.lineTo(-50, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-74, 16); ctx.lineTo(-50, 12); ctx.closePath(); ctx.fill();
    // глаз и щупальца
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(30, -6, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tone(b.body, -0.15); ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) { const y = -10 + i * 3.4; ctx.beginPath(); ctx.moveTo(36, y); ctx.bezierCurveTo(50, y - 6, 56, y + 10, 70 + (i % 3) * 4, y + (i - 3) * 4); ctx.stroke(); }
    ctx.restore();
  },
  seaworm: (ctx, b) => {
    drawJ(ctx, 136, 36, 1.8, 0, M(b), "single", "ring", 2.6);
    leader(ctx, 196, 14, 136, 30);
    const p = new Path2D(); p.moveTo(136, 70); p.bezierCurveTo(120, 140, 70, 90, 40, 150);
    ctx.strokeStyle = tone(b.body, -0.4); ctx.lineWidth = 9; ctx.stroke(p);
    ctx.strokeStyle = b.body; ctx.lineWidth = 7; ctx.stroke(p);
    // параподии: ножки по бокам
    ctx.strokeStyle = b.accent ?? tone(b.body, 0.3); ctx.lineWidth = 1.2;
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const x = (1 - t) ** 3 * 136 + 3 * (1 - t) ** 2 * t * 120 + 3 * (1 - t) * t * t * 70 + t ** 3 * 40;
      const y = (1 - t) ** 3 * 70 + 3 * (1 - t) ** 2 * t * 140 + 3 * (1 - t) * t * t * 90 + t ** 3 * 150;
      ctx.beginPath(); ctx.moveTo(x - 5, y - 2); ctx.lineTo(x - 9, y - 5); ctx.moveTo(x + 5, y + 2); ctx.lineTo(x + 9, y + 5); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5; ctx.stroke(p);
  },
  mussel: (ctx, b) => {
    drawJ(ctx, 126, 36, 1.8, 0, M(b), "single", "ring", 2.6);
    leader(ctx, 196, 14, 126, 30);
    // раскрытая ракушка и мясо
    for (const [rot, dx] of [[-0.5, -30], [0.5, 30]] as const) {
      ctx.save(); ctx.translate(100 + dx, 130); ctx.rotate(rot);
      const g = ctx.createLinearGradient(-30, -14, 30, 14); g.addColorStop(0, "#1b2340"); g.addColorStop(0.6, "#3a4a7a"); g.addColorStop(1, "#141826");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 34, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(160,190,255,.35)"; ctx.lineWidth = 1; for (let r = 8; r < 34; r += 7) { ctx.beginPath(); ctx.ellipse(-4, 0, r, r * 0.42, 0, -1.2, 1.2); ctx.stroke(); }
      ctx.restore();
    }
    ctx.fillStyle = b.body; ctx.beginPath(); ctx.ellipse(118, 104, 22, 14, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.accent ?? "#e9a04a"; ctx.beginPath(); ctx.ellipse(114, 100, 12, 6, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(110, 96, 6, 2.4, 0.3, 0, Math.PI * 2); ctx.fill();
  },

  // ── металл ──
  spinner: (ctx, b) => {
    const m = M(b), t = b.tier ?? 1, cy = 92;
    leader(ctx, 2, 66, 18, cy);
    // ось-проволока с петлёй
    const wire = new Path2D(); wire.moveTo(24, cy); wire.lineTo(150, cy); metalStroke(ctx, wire, m, 1.8);
    const loop = new Path2D(); loop.ellipse(20, cy, 5, 4, 0, 0, Math.PI * 2); metalStroke(ctx, loop, m, 1.8);
    // след вращения лепестка
    ctx.strokeStyle = rgba(b.body, 0.25); ctx.lineWidth = 2;
    for (const r of [34, 40]) { ctx.beginPath(); ctx.ellipse(66, cy, 12, r, 0, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke(); }
    // хомутик
    const clevis = new Path2D(); clevis.moveTo(44, cy); clevis.quadraticCurveTo(46, cy - 10, 52, cy - 12); metalStroke(ctx, clevis, m, 1.6);
    // лепесток «аглия»: широкий, выпуклый, отходит от оси
    ctx.save(); ctx.translate(70, cy - 22); ctx.rotate(-0.25);
    const blade = new Path2D(); blade.moveTo(-22, 8); blade.bezierCurveTo(-24, -20, 18, -30, 30, -6); blade.bezierCurveTo(34, 12, 4, 26, -22, 8); blade.closePath();
    const g = ctx.createLinearGradient(-20, -24, 24, 20);
    g.addColorStop(0, tone(b.body, 0.6)); g.addColorStop(0.35, b.body); g.addColorStop(0.7, tone(b.body, -0.45)); g.addColorStop(1, tone(b.body, 0.1));
    ctx.fillStyle = g; ctx.fill(blade);
    ctx.save(); ctx.clip(blade);
    if (b.paint) paintSurface(ctx, b, b.body, -24, -30, 60, 56);
    if (t >= 2) { ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 0.6; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-24, 8, 10 + i * 6, -1.2, 0.4); ctx.stroke(); } }
    if (b.accent) { ctx.fillStyle = b.accent; ctx.beginPath(); ctx.ellipse(10, -2, 7, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#111"; ctx.beginPath(); ctx.ellipse(10, -2, 3, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8.6, -3, 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(0, -12, 14, 3.4, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = tone(b.body, -0.6); ctx.lineWidth = 1; ctx.stroke(blade);
    ctx.restore();
    // бусины и сердечник
    ctx.fillStyle = b.accent ?? "#c8322f"; ctx.beginPath(); ctx.arc(60, cy, 4.2, 0, Math.PI * 2); ctx.fill();
    sphere(ctx, 70, cy, 5, t >= 3 ? GOLD : m);
    const bg = ctx.createLinearGradient(0, cy - 10, 0, cy + 10); bg.addColorStop(0, tone(t >= 3 ? GOLD : m, 0.5)); bg.addColorStop(0.5, t >= 3 ? GOLD : m); bg.addColorStop(1, tone(t >= 3 ? GOLD : m, -0.45));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(76, cy); ctx.bezierCurveTo(80, cy - 11, 118, cy - 10, 124, cy); ctx.bezierCurveTo(118, cy + 10, 80, cy + 11, 76, cy); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.8; for (const x of [90, 104]) { ctx.beginPath(); ctx.moveTo(x, cy - 9); ctx.lineTo(x, cy + 9); ctx.stroke(); }
    ctx.fillStyle = b.accent ?? "#c8322f"; ctx.beginPath(); ctx.arc(130, cy, 4, 0, Math.PI * 2); ctx.fill();
    drawTreble(ctx, 150, cy, 1.25, m, t >= 2 || b.paint ? (b.accent ?? "#c8322f") : undefined);
    if (b.gem) gem(ctx, 100, cy, 5, b.gem);
  },
  spoon: (ctx, b) => {
    const m = M(b), t = b.tier ?? 1;
    leader(ctx, 2, 70, 24, 70);
    splitRing(ctx, 30, 72, 6, m);
    // лепесток-капля, изогнутый
    const p = new Path2D(); p.moveTo(36, 72); p.bezierCurveTo(60, 46, 128, 48, 150, 92); p.bezierCurveTo(140, 128, 70, 118, 36, 72); p.closePath();
    const g = ctx.createLinearGradient(40, 50, 150, 120);
    g.addColorStop(0, tone(b.body, 0.55)); g.addColorStop(0.4, b.body); g.addColorStop(0.75, tone(b.body, -0.35)); g.addColorStop(1, tone(b.body, 0.2));
    ctx.fillStyle = g; ctx.fill(p);
    ctx.save(); ctx.clip(p);
    if (b.paint) paintSurface(ctx, b, b.body, 36, 46, 116, 76);
    pattern(ctx, b, 36, 46, 116, 76);
    if (t >= 2) { // молотковая чеканка
      for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${0.15 + rnd(i) * 0.2})`; ctx.beginPath(); ctx.ellipse(40 + rnd(i * 2) * 110, 52 + rnd(i * 3) * 64, 3.5, 2.2, rnd(i) * 3, 0, Math.PI * 2); ctx.fill(); }
    }
    if (b.belly) { ctx.fillStyle = b.belly; ctx.beginPath(); ctx.moveTo(40, 74); ctx.bezierCurveTo(70, 104, 130, 112, 152, 94); ctx.lineTo(160, 140); ctx.lineTo(30, 140); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(84, 66, 34, 5, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = tone(b.body, -0.6); ctx.lineWidth = 1.2; ctx.stroke(p);
    if (b.accent) { ctx.fillStyle = b.accent; ctx.beginPath(); ctx.ellipse(118, 90, 9, 6, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(118, 90, 2.8, 0, Math.PI * 2); ctx.fill(); }
    if (b.gem) gem(ctx, 70, 78, 6, b.gem);
    splitRing(ctx, 150, 104, 5.5, m);
    drawTreble(ctx, 150, 112, 1.1, m, t >= 3 ? (b.accent ?? "#c8322f") : undefined);
  },
  pilker: (ctx, b) => {
    const m = M(b), t = b.tier ?? 1;
    leader(ctx, 2, 50, 20, 60);
    swivel(ctx, 22, 60, 1.1, m, -1.2);
    // длинный тяжёлый брусок с гранями
    ctx.save(); ctx.translate(100, 92); ctx.rotate(0.18);
    const p = new Path2D(); p.moveTo(-64, -4); p.lineTo(-52, -14); p.lineTo(52, -14); p.lineTo(64, -2); p.lineTo(52, 14); p.lineTo(-52, 14); p.closePath();
    const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, tone(b.body, 0.5)); g.addColorStop(0.45, b.body); g.addColorStop(0.55, tone(b.body, -0.3)); g.addColorStop(1, tone(b.body, -0.55));
    ctx.fillStyle = g; ctx.fill(p);
    ctx.save(); ctx.clip(p);
    if (b.paint) paintSurface(ctx, b, b.body, -64, -14, 128, 28, true);
    pattern(ctx, b, -64, -14, 128, 28);
    // грани
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-52, -1); ctx.lineTo(52, -1); ctx.stroke();
    if (b.belly) { ctx.fillStyle = b.belly; ctx.fillRect(-64, 4, 128, 12); }
    ctx.restore();
    ctx.strokeStyle = tone(b.body, -0.6); ctx.lineWidth = 1; ctx.stroke(p);
    eye(ctx, -46, -4, 5, b.accent ?? "#f2c94c", t);
    if (b.gem) gem(ctx, 0, 0, 6, b.gem);
    ctx.restore();
    splitRing(ctx, 164, 106, 6, m);
    drawTreble(ctx, 164, 114, 1.35, m, t >= 2 ? (b.accent ?? "#c8322f") : undefined);
    // подвесной крючок-мушка у дорогих
    if (t >= 3) { drawJ(ctx, 40, 66, 0.7, 0.4, m); ctx.fillStyle = b.accent ?? "#c8322f"; ctx.beginPath(); ctx.ellipse(36, 82, 4, 9, 0.4, 0, Math.PI * 2); ctx.fill(); }
  },
  spinnerbait: (ctx, b) => {
    const m = M(b);
    // V-образная проволока: сверху лепесток, снизу джиг-голова с юбкой
    const w = new Path2D(); w.moveTo(140, 40); w.lineTo(70, 92); w.lineTo(120, 116);
    metalStroke(ctx, w, m, 1.8);
    leader(ctx, 30, 70, 70, 92);
    swivel(ctx, 140, 40, 0.8, m, -0.7);
    // лепесток ива
    ctx.save(); ctx.translate(156, 54); ctx.rotate(0.6);
    const g = ctx.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, tone(b.metal ?? GOLD, 0.5)); g.addColorStop(1, tone(b.metal ?? GOLD, -0.4));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 9, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(-3, -6, 2.4, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // голова
    ctx.fillStyle = b.body; ctx.beginPath(); ctx.ellipse(124, 118, 12, 9, 0.3, 0, Math.PI * 2); ctx.fill();
    eye(ctx, 120, 116, 3.6, b.accent ?? "#f2c94c", 1);
    // юбка
    skirt(ctx, 132, 122, 54, 0.35, b.body, b.belly ?? b.accent ?? "#ffffff");
    drawJ(ctx, 132, 120, 1.0, -1.85, m, "single", "ring", 2.6);
  },

  // ── силикон ──
  twister: (ctx, b) => {
    jigHead(ctx, b, 48, 98);
    softBody(ctx, b, 56, 140, 98, 16);
    // хвост-серп
    const p = new Path2D(); p.moveTo(136, 92); p.bezierCurveTo(176, 80, 196, 120, 170, 140); p.bezierCurveTo(156, 150, 150, 128, 166, 124); p.bezierCurveTo(176, 118, 160, 100, 136, 106); p.closePath();
    softFill(ctx, b, p, 130, 80, 70, 70);
  },
  vibrotail: (ctx, b) => {
    jigHead(ctx, b, 48, 98);
    softBody(ctx, b, 56, 140, 98, 22, true);
    // пятка
    const p = new Path2D(); p.moveTo(138, 94); p.lineTo(150, 98); p.quadraticCurveTo(170, 74, 178, 98); p.quadraticCurveTo(170, 124, 150, 100); p.lineTo(138, 104); p.closePath();
    softFill(ctx, b, p, 136, 74, 44, 50);
  },
  softworm: (ctx, b) => {
    // офсетник через тело, техасская оснастка
    const p = new Path2D(); p.moveTo(36, 96); p.bezierCurveTo(70, 70, 100, 130, 130, 100); p.bezierCurveTo(150, 80, 170, 110, 186, 130);
    ctx.strokeStyle = tone(b.body, -0.4); ctx.lineWidth = 15; ctx.stroke(p);
    ctx.strokeStyle = b.body; ctx.lineWidth = 13; ctx.stroke(p);
    ctx.save(); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 13; ctx.setLineDash([1.4, 3.4]); ctx.stroke(p); ctx.restore();
    if (b.pattern === "glitter") { ctx.save(); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 11; ctx.setLineDash([0.8, 7]); ctx.stroke(p); ctx.restore(); }
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3; ctx.stroke(p);
    // пояс
    ctx.fillStyle = tone(b.body, 0.15); ctx.beginPath(); ctx.ellipse(70, 92, 10, 8, 0.6, 0, Math.PI * 2); ctx.fill();
    // пуля-грузик и офсет
    ctx.fillStyle = b.metal ?? "#3b3f47"; ctx.beginPath(); ctx.moveTo(10, 96); ctx.quadraticCurveTo(22, 82, 32, 92); ctx.lineTo(32, 100); ctx.quadraticCurveTo(22, 110, 10, 96); ctx.fill();
    drawJ(ctx, 40, 88, 1.2, -0.2, M(b), "offset", "ring", 2.6);
    leader(ctx, 0, 70, 10, 96);
  },
  softfrog: (ctx, b) => {
    leader(ctx, 2, 60, 46, 92);
    frogBody(ctx, b, 100, 100, true);
    // двойник торчит из спины
    const m = M(b);
    for (const dx of [-12, 12]) { const p = new Path2D(); p.moveTo(130, 104); p.quadraticCurveTo(150 + dx, 100, 146 + dx * 1.4, 78); metalStroke(ctx, p, m, 2.6); barb(ctx, 146 + dx * 1.4, 79, dx > 0 ? -1 : 1, m, 0.9); }
  },
  swimbait: (ctx, b) => {
    const x0 = 28, x1 = 150, cy = 98, h = 50;
    // хвост-лопасть
    ctx.fillStyle = tone(b.body, -0.05); ctx.beginPath(); ctx.moveTo(148, cy - 6); ctx.quadraticCurveTo(186, cy - 40, 182, cy); ctx.quadraticCurveTo(186, cy + 40, 148, cy + 6); ctx.fill();
    const body = bodyPath(x0, x1, cy, h, 0.35, 0.16);
    fillBody(ctx, b, body, x0, x1, cy, h);
    // сегменты (составное тело)
    ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.lineWidth = 1.4;
    for (const x of [78, 104, 128]) { ctx.beginPath(); ctx.moveTo(x, cy - h * 0.42); ctx.quadraticCurveTo(x + 4, cy, x, cy + h * 0.42); ctx.stroke(); }
    eye(ctx, x0 + 16, cy - 6, 6.5, b.accent ?? "#f2c94c", b.tier ?? 2);
    leader(ctx, 2, 70, x0 + 2, cy);
    drawTreble(ctx, 84, cy + h * 0.42, 1.0, M(b));
    if (b.gem) gem(ctx, 60, cy - h * 0.3, 5, b.gem);
  },

  // ── жёсткие ──
  minnow: (ctx, b) => hardBait(ctx, b, { x0: 34, x1: 164, cy: 92, h: 34, lipLen: 22, lipAngle: 0.55, fat: 0.45, trebles: 2 }),
  crank: (ctx, b) => hardBait(ctx, b, { x0: 52, x1: 146, cy: 94, h: 56, lipLen: 22, lipAngle: 0.75, fat: 0.42, trebles: 2, rattleLine: true }),
  glide: (ctx, b) => {
    // составное тело из двух частей
    hardBait(ctx, b, { x0: 26, x1: 112, cy: 94, h: 46, lipLen: 0, lipAngle: 0, fat: 0.55, trebles: 1, tail: false });
    const body2 = bodyPath(116, 168, 94, 36, 0.2, 0.3);
    fishTail(ctx, 168, 94, 38, b.body);
    fillBody(ctx, b, body2, 116, 168, 94, 40, false);
    const pin = new Path2D(); pin.moveTo(110, 94); pin.lineTo(120, 94); metalStroke(ctx, pin, M(b), 1.6);
  },
  rattlin: (ctx, b) => {
    // высокое плоское тело без лопатки, петля на спине
    const x0 = 40, x1 = 158, cy = 100, h = 60;
    const body = new Path2D(); body.moveTo(x0, cy + 4); body.quadraticCurveTo(x0 + 10, cy - h * 0.5, x0 + 50, cy - h * 0.46); body.quadraticCurveTo(x1 - 10, cy - h * 0.4, x1, cy - 4); body.quadraticCurveTo(x1 - 20, cy + h * 0.5, x0 + 40, cy + h * 0.46); body.quadraticCurveTo(x0 + 6, cy + h * 0.3, x0, cy + 4); body.closePath();
    fillBody(ctx, b, body, x0, x1, cy, h);
    eye(ctx, x0 + 14, cy - 8, 6, b.accent ?? "#f2c94c", b.tier ?? 1);
    const loop = new Path2D(); loop.ellipse(x0 + 34, cy - h * 0.5, 3.4, 4, 0, 0, Math.PI * 2); metalStroke(ctx, loop, M(b), 1.6);
    leader(ctx, 2, 40, x0 + 34, cy - h * 0.5 - 3);
    // шарики-погремушки внутри
    ctx.fillStyle = "rgba(255,255,255,.35)"; for (const x of [86, 98, 110]) { ctx.beginPath(); ctx.arc(x, cy + 4, 3.4, 0, Math.PI * 2); ctx.fill(); }
    drawTreble(ctx, 76, cy + h * 0.44, 1.05, M(b)); drawTreble(ctx, 132, cy + h * 0.36, 1.05, M(b));
  },
  popper: (ctx, b) => {
    const x0 = 46, x1 = 150, cy = 94, h = 40;
    const body = new Path2D(); body.moveTo(x0, cy - h * 0.48); body.quadraticCurveTo(x0 + 40, cy - h * 0.6, x1, cy - 6); body.lineTo(x1, cy + 6); body.quadraticCurveTo(x0 + 40, cy + h * 0.6, x0, cy + h * 0.48); body.closePath();
    fillBody(ctx, b, body, x0, x1, cy, h, false);
    // вогнутая «чашка» на морде
    ctx.fillStyle = tone(b.body, -0.4); ctx.beginPath(); ctx.ellipse(x0, cy, 8, h * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tone(b.body, -0.65); ctx.beginPath(); ctx.ellipse(x0 + 2, cy, 5, h * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    eye(ctx, x0 + 16, cy - 7, 5, b.accent ?? "#f2c94c", b.tier ?? 1);
    leader(ctx, 2, 70, x0, cy);
    drawTreble(ctx, 86, cy + h * 0.5, 0.95, M(b));
    // хвостовой тройник с пером
    drawTreble(ctx, x1 + 4, cy + 2, 0.95, M(b), b.belly ?? "#ffffff");
    // брызги
    ctx.fillStyle = "rgba(200,235,255,.55)"; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(28 - rnd(i) * 18, cy - 20 + rnd(i + 3) * 40, 1.5 + rnd(i + 5) * 2.4, 0, Math.PI * 2); ctx.fill(); }
  },
  walker: (ctx, b) => {
    const x0 = 30, x1 = 170, cy = 96, h = 30;
    const body = new Path2D(); body.moveTo(x0, cy); body.bezierCurveTo(x0 + 10, cy - h * 0.6, x1 - 40, cy - h * 0.55, x1, cy - 2); body.lineTo(x1, cy + 2); body.bezierCurveTo(x1 - 40, cy + h * 0.55, x0 + 10, cy + h * 0.6, x0, cy); body.closePath();
    fillBody(ctx, b, body, x0, x1, cy, h);
    eye(ctx, x0 + 12, cy - 4, 4.6, b.accent ?? "#f2c94c", b.tier ?? 1);
    leader(ctx, 2, 70, x0, cy);
    drawTreble(ctx, 80, cy + h * 0.46, 0.9, M(b)); drawTreble(ctx, x1 + 4, cy, 0.9, M(b));
    // след-зигзаг на воде
    ctx.strokeStyle = "rgba(200,235,255,.4)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(40, 150); for (let i = 0; i < 6; i++) ctx.lineTo(60 + i * 22, i % 2 ? 150 : 138); ctx.stroke();
  },
  mouse: (ctx, b) => {
    const x0 = 44, x1 = 140, cy = 98, h = 44;
    // хвост
    ctx.strokeStyle = b.belly ?? "#c99a8a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, cy + 4); ctx.bezierCurveTo(170, 90, 160, 130, 194, 126); ctx.stroke();
    const body = new Path2D(); body.ellipse((x0 + x1) / 2, cy, (x1 - x0) / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = b.body; ctx.fill(body);
    ctx.save(); ctx.clip(body);
    // мех: короткие штрихи
    for (let i = 0; i < 260; i++) {
      const x = x0 + rnd(i) * (x1 - x0), y = cy - h / 2 + rnd(i + 999) * h;
      ctx.strokeStyle = i % 3 ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.25)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y + 1.5); ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x0, cy + h * 0.2, x1 - x0, h);
    ctx.restore();
    // уши, нос, глаз, лопатка
    ctx.fillStyle = tone(b.body, -0.1); ctx.beginPath(); ctx.ellipse(64, cy - h * 0.48, 7, 9, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.belly ?? "#c99a8a"; ctx.beginPath(); ctx.ellipse(64, cy - h * 0.48, 4, 6, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1a1a1a"; ctx.beginPath(); ctx.arc(x0 + 2, cy + 1, 3, 0, Math.PI * 2); ctx.fill();
    eye(ctx, x0 + 14, cy - 8, 3.6, "#222222", 1);
    lip(ctx, x0 + 2, cy + 8, 18, 0.6, 14);
    leader(ctx, 2, 70, x0 - 4, cy + 4);
    drawJ(ctx, 120, cy + h * 0.1, 0.9, -0.2, M(b), "single"); drawTreble(ctx, 96, cy + h * 0.46, 0.9, M(b));
  },

  // ── морские ──
  sabiki: (ctx, b) => {
    // самодур: основная леска с 5 поводками-мушками и грузом
    ctx.strokeStyle = "rgba(225,235,242,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(100, 4); ctx.lineTo(100, 168); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const y = 22 + i * 28, dir = i % 2 ? 1 : -1;
      ctx.strokeStyle = "rgba(225,235,242,.6)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(100, y); ctx.lineTo(100 + dir * 18, y + 6); ctx.stroke();
      const x = 100 + dir * 18;
      drawJ(ctx, x, y + 6, 0.42, dir > 0 ? -0.4 : 0.4, M(b), "single", "ring", 3);
      // перо и кембрик
      ctx.fillStyle = i % 2 ? b.body : (b.belly ?? b.body); ctx.beginPath(); ctx.ellipse(x - dir * 2, y + 14, 3, 7, dir * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.accent ?? "#c8322f"; ctx.beginPath(); ctx.arc(x, y + 7, 2.4, 0, Math.PI * 2); ctx.fill();
      if (b.pattern === "holo") { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x - dir * 3, y + 10, 1.4, 6); }
    }
    // груз
    ctx.fillStyle = b.metal ?? "#5a5f68"; ctx.beginPath(); ctx.moveTo(92, 168); ctx.lineTo(108, 168); ctx.lineTo(104, 194); ctx.lineTo(96, 194); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(95, 170, 2, 20);
  },
  squidjig: (ctx, b) => {
    // кальмарница: тело-креветка, ткань, зонтик из игл сзади
    const x0 = 30, x1 = 148, cy = 96, h = 34;
    const body = bodyPath(x0, x1, cy, h, 0.5, 0.3);
    fillBody(ctx, b, body, x0, x1, cy, h, false);
    ctx.save(); ctx.clip(body);
    ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 0.6; for (let x = x0; x < x1; x += 3) { ctx.beginPath(); ctx.moveTo(x, cy - h); ctx.lineTo(x + 8, cy + h); ctx.stroke(); }
    ctx.restore();
    // плавники-лапки
    ctx.fillStyle = b.accent ?? "#ffffff"; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(70, cy + s * h * 0.4); ctx.lineTo(60, cy + s * h * 0.9); ctx.lineTo(80, cy + s * h * 0.42); ctx.fill(); }
    eye(ctx, x0 + 14, cy - 3, 5.5, b.accent ?? "#f2c94c", b.tier ?? 1);
    leader(ctx, 2, 70, x0, cy);
    // зонтик игл
    const m = M(b);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const a = -1.2 + i * 0.3;
      const p = new Path2D(); p.moveTo(x1 + 4 + r * 8, cy); p.lineTo(x1 + 4 + r * 8 + Math.cos(a) * 16, cy + Math.sin(a) * 16); p.lineTo(x1 + r * 8 + Math.cos(a) * 18, cy + Math.sin(a) * 18 - 4);
      ctx.strokeStyle = tone(m, -0.3); ctx.lineWidth = 1.2; ctx.stroke(p);
    }
    ctx.fillStyle = m; ctx.beginPath(); ctx.roundRect(x1 - 2, cy - 5, 12, 10, 2); ctx.fill();
  },
  octopus: (ctx, b) => {
    // голова-купол и щупальца-юбка
    leader(ctx, 2, 60, 40, 92);
    const head = new Path2D(); head.ellipse(62, 96, 26, 22, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(54, 86, 2, 62, 96, 28); g.addColorStop(0, tone(b.body, 0.5)); g.addColorStop(1, tone(b.body, -0.3));
    ctx.fillStyle = g; ctx.fill(head);
    ctx.save(); ctx.clip(head); pattern(ctx, b, 36, 74, 52, 44); if (b.paint) paintSurface(ctx, b, b.body, 36, 74, 52, 44); ctx.restore();
    eye(ctx, 52, 90, 6, b.accent ?? "#f2c94c", b.tier ?? 1);
    skirt(ctx, 80, 96, 86, 0, b.body, b.belly ?? tone(b.body, 0.4));
    drawJ(ctx, 120, 92, 1.2, -1.57, M(b), "single", "ring", 3);
    if (b.gem) gem(ctx, 62, 110, 5, b.gem);
  },
  skirt: (ctx, b) => {
    // тиза (джет-голова) для марлина: пуля из смолы со вставкой, длинная юбка, два крючка
    const t = b.tier ?? 2;
    leader(ctx, 2, 60, 24, 96);
    const head = new Path2D(); head.moveTo(24, 96); head.bezierCurveTo(30, 74, 70, 72, 76, 78); head.lineTo(76, 114); head.bezierCurveTo(70, 120, 30, 118, 24, 96); head.closePath();
    const g = ctx.createLinearGradient(24, 74, 24, 118); g.addColorStop(0, rgba(b.belly ?? "#d8eef7", 0.85)); g.addColorStop(1, rgba(b.belly ?? "#d8eef7", 0.5));
    ctx.fillStyle = g; ctx.fill(head);
    // вставка: голограмма или перламутр внутри смолы
    ctx.save(); ctx.clip(head);
    const ins = { ...b, pattern: b.pattern ?? "holo" } as BaitLook;
    if (b.paint) paintSurface(ctx, b, b.body, 36, 82, 40, 28); else pattern(ctx, ins, 36, 82, 40, 28);
    ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(48, 82, 22, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1; ctx.stroke(head);
    eye(ctx, 40, 92, 6, b.accent ?? "#f2c94c", t);
    skirt(ctx, 78, 96, 90, 0, b.body, b.accent ?? "#ffffff");
    drawJ(ctx, 112, 92, 1.15, -1.57, M(b), "single", "ring", 3);
    if (t >= 3) drawJ(ctx, 132, 104, 1.0, -1.57, M(b), "single", "ring", 3);
    if (b.gem) gem(ctx, 58, 96, 5, b.gem);
  }
};

// ── части натуральных и силиконовых ─────────────────────────

function wormOnHook(ctx: Ctx, b: BaitLook, thick: number, loops: number) {
  baitHook(ctx, b);
  // червь насажен петлями на цевьё и свисает
  const p = new Path2D(); p.moveTo(HX, 40);
  const step = 58 / loops;
  for (let i = 0; i < loops; i++) { const y = 40 + i * step; p.bezierCurveTo(HX + 22, y, HX + 22, y + step * 0.75, HX, y + step * 0.65); p.bezierCurveTo(HX - 22, y + step * 0.55, HX - 20, y + step * 1.2, HX, y + step); }
  p.bezierCurveTo(HX + 10, 130, 70, 120, 64, 160); p.bezierCurveTo(58, 186, 36, 170, 28, 190);
  ctx.strokeStyle = tone(b.body, -0.35); ctx.lineWidth = thick + 2; ctx.stroke(p);
  ctx.strokeStyle = b.body; ctx.lineWidth = thick; ctx.stroke(p);
  ctx.save(); ctx.strokeStyle = rgba(b.accent ?? "#7a2f2a", 0.35); ctx.lineWidth = thick; ctx.setLineDash([1, 3.2]); ctx.stroke(p); ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = thick * 0.25; ctx.stroke(p);
  // поясок
  ctx.fillStyle = b.belly ?? tone(b.body, 0.2); ctx.beginPath(); ctx.ellipse(72, 136, thick * 1.1, thick * 0.8, 0.8, 0, Math.PI * 2); ctx.fill();
  hookPoint(ctx, b);
}

/** Крючок для натуральной наживки: ушко (128,26), изгиб внизу около (109,110), жало слева вверху */
const HX = 128, HY = 26, HS = 1.55;
function baitHook(ctx: Ctx, b: BaitLook, kind: "single" | "carp" = "single") {
  leader(ctx, 198, 8, HX, HY - 5);
  drawJ(ctx, HX, HY, HS, 0, M(b), kind, "ring", 2.8);
}
/** Жало, торчащее поверх наживки: так видно, что крючок спрятан внутри */
function hookPoint(ctx: Ctx, b: BaitLook) {
  const x = HX - 24 * HS, y = HY + 42 * HS - 24 * HS;
  const p = new Path2D(); p.moveTo(x, y + 22); p.lineTo(x, y);
  metalStroke(ctx, p, M(b), 2.8 * HS * 0.9);
  barb(ctx, x + 0.3, y + 1, 1, tone(M(b), -0.2), HS);
}

function larva(ctx: Ctx, x: number, y: number, rot: number, color: string, accent?: string, k = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  const g = ctx.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, tone(color, 0.4)); g.addColorStop(1, tone(color, -0.2));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-14, -6, 28, 12, 6); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 0.7; for (let i = -9; i <= 9; i += 4.5) { ctx.beginPath(); ctx.moveTo(i, -5.5); ctx.lineTo(i, 5.5); ctx.stroke(); }
  ctx.fillStyle = accent ?? "#3a2a1a"; ctx.beginPath(); ctx.arc(-11, 0, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function sphere(ctx: Ctx, x: number, y: number, r: number, color: string, dots?: string) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, tone(color, 0.5)); g.addColorStop(0.6, color); g.addColorStop(1, tone(color, -0.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (dots) for (let i = 0; i < 10; i++) { ctx.fillStyle = rgba(dots, 0.8); ctx.beginPath(); ctx.arc(x - r * 0.7 + rnd(i + x) * r * 1.4, y - r * 0.7 + rnd(i + y) * r * 1.4, 1 + rnd(i) * 1.2, 0, Math.PI * 2); ctx.fill(); }
}

function kernel(ctx: Ctx, x: number, y: number, rot: number, color: string, k = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  const g = ctx.createLinearGradient(-10, -10, 10, 10); g.addColorStop(0, tone(color, 0.45)); g.addColorStop(1, tone(color, -0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(0, -16, 10, -8); ctx.lineTo(8, 8); ctx.quadraticCurveTo(0, 14, -8, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(-3, -6, 4, 2, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = tone(color, -0.3); ctx.beginPath(); ctx.ellipse(0, 9, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Шарик хлеба или теста на крючке */
function ball(ctx: Ctx, b: BaitLook, r: number, kind: "bread" | "dough") {
  baitHook(ctx, b);
  const x = 110, y = 100;
  if (kind === "bread") {
    // рваный мякиш
    const p = new Path2D();
    for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, rr = r * (0.85 + rnd(i) * 0.3); i ? p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    p.closePath();
    const g = ctx.createRadialGradient(x - 8, y - 8, 2, x, y, r * 1.1); g.addColorStop(0, "#fff8e8"); g.addColorStop(1, b.body);
    ctx.fillStyle = g; ctx.fill(p);
    for (let i = 0; i < 26; i++) { ctx.fillStyle = "rgba(160,120,60,.35)"; ctx.beginPath(); ctx.arc(x - r * 0.7 + rnd(i) * r * 1.4, y - r * 0.7 + rnd(i + 40) * r * 1.4, 0.8 + rnd(i + 2) * 1.6, 0, Math.PI * 2); ctx.fill(); }
    // корочка
    ctx.fillStyle = b.belly ?? "#c98f4a"; ctx.beginPath(); ctx.arc(x + r * 0.2, y + r * 0.1, r * 1.0, 0.2, 1.3); ctx.lineTo(x + r * 0.2, y + r * 0.1); ctx.fill();
  } else {
    sphere(ctx, x, y, r, b.body, b.accent);
    ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + 3, y + 2, r * 0.6, 0.5, 2.2); ctx.stroke();
  }
  // крючок спрятан, видно жало
  hookPoint(ctx, b);
}

function frogBody(ctx: Ctx, b: BaitLook, x: number, y: number, soft: boolean) {
  // задние лапы (вид сверху): бедро назад и в сторону, голень вперёд, перепончатая стопа
  for (const s of [-1, 1]) {
    if (soft) {
      // у силиконовой лягушки вместо лап резиновые ленты
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 1 ? (b.belly ?? b.body) : tone(b.body, -0.1); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 34, y + s * (6 + k * 3)); ctx.bezierCurveTo(x + 60, y + s * (10 + k * 4), x + 76, y + s * (2 + k * 6), x + 96, y + s * (12 + k * 5)); ctx.stroke();
      }
      continue;
    }
    ctx.fillStyle = tone(b.body, -0.12);
    ctx.beginPath(); ctx.moveTo(x + 22, y + s * 8); ctx.quadraticCurveTo(x + 52, y + s * 22, x + 58, y + s * 40); ctx.quadraticCurveTo(x + 46, y + s * 44, x + 18, y + s * 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tone(b.body, -0.2);
    ctx.beginPath(); ctx.moveTo(x + 58, y + s * 40); ctx.quadraticCurveTo(x + 36, y + s * 48, x + 14, y + s * 40); ctx.lineTo(x + 16, y + s * 34); ctx.quadraticCurveTo(x + 36, y + s * 38, x + 52, y + s * 34); ctx.closePath(); ctx.fill();
    // стопа с перепонками
    ctx.fillStyle = rgba(b.body, 0.9);
    ctx.beginPath(); ctx.moveTo(x + 14, y + s * 38);
    for (let i = 0; i < 4; i++) ctx.lineTo(x - 4 - i * 2, y + s * (30 + i * 6));
    ctx.lineTo(x + 16, y + s * 44); ctx.closePath(); ctx.fill();
  }
  const body = new Path2D(); body.ellipse(x, y, 40, 26, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(0, y - 26, 0, y + 26); g.addColorStop(0, tone(b.body, -0.1)); g.addColorStop(0.6, b.body); g.addColorStop(1, b.belly ?? tone(b.body, 0.5));
  ctx.fillStyle = g; ctx.fill(body);
  ctx.save(); ctx.clip(body); pattern(ctx, { ...b, pattern: b.pattern ?? "dots" }, x - 40, y - 26, 80, 40);
  ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.ellipse(x - 6, y - 14, 24, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 1; ctx.stroke(body);
  // передние лапки
  ctx.fillStyle = tone(b.body, -0.1); for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x - 20, y + s * 26, 4, 10, s * 0.4, 0, Math.PI * 2); ctx.fill(); }
  eye(ctx, x - 26, y - 12, 7, b.accent ?? "#f2c94c", b.tier ?? 1);
  ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 40, y + 2); ctx.quadraticCurveTo(x - 30, y + 8, x - 20, y + 6); ctx.stroke();
}

/** Юбка из силиконовых нитей: от точки x,y назад на длину len */
function skirt(ctx: Ctx, x: number, y: number, len: number, rot: number, c1: string, c2: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  for (let i = 0; i < 26; i++) {
    const s = (i / 25 - 0.5) * 2;
    ctx.strokeStyle = i % 3 === 0 ? c2 : i % 7 === 0 ? "rgba(255,255,255,.9)" : c1; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, s * 8); ctx.bezierCurveTo(len * 0.3, s * 18, len * 0.6, s * 26 + Math.sin(i) * 6, len * (0.85 + rnd(i) * 0.15), s * 30 + Math.sin(i * 1.7) * 8); ctx.stroke();
  }
  // обжимное кольцо
  ctx.fillStyle = "#c8ced6"; ctx.fillRect(-2, -9, 6, 18);
  ctx.restore();
}

/** Джиг-головка: шарик свинца с крючком, идущим назад */
function jigHead(ctx: Ctx, b: BaitLook, x: number, y: number) {
  const m = M(b);
  leader(ctx, 2, 70, x - 8, y - 12);
  const loop = new Path2D(); loop.ellipse(x - 6, y - 14, 3, 3.6, 0, 0, Math.PI * 2); metalStroke(ctx, loop, m, 1.4);
  const hd = b.belly && b.pattern === "holo" ? b.belly : (b.metal ?? "#6b7079");
  const g = ctx.createRadialGradient(x - 6, y - 6, 1, x, y, 15); g.addColorStop(0, tone(hd, 0.5)); g.addColorStop(1, tone(hd, -0.4));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
  eye(ctx, x - 4, y - 3, 4.4, b.accent ?? "#f2c94c", b.tier ?? 1);
  // жало выходит из спины приманки
  const p = new Path2D(); p.moveTo(110, y - 4); p.quadraticCurveTo(116, y - 22, 108, y - 26); metalStroke(ctx, p, m, 2.4);
  barb(ctx, 108, y - 25, 1, m, 0.8);
}

/** Силиконовое тело: колбаска с рёбрами, полупрозрачная, с блёстками */
function softBody(ctx: Ctx, b: BaitLook, x0: number, x1: number, cy: number, h: number, ribs = false) {
  const p = new Path2D(); p.moveTo(x0, cy - h / 2); p.quadraticCurveTo((x0 + x1) / 2, cy - h * 0.62, x1, cy - h * 0.25); p.lineTo(x1, cy + h * 0.25); p.quadraticCurveTo((x0 + x1) / 2, cy + h * 0.62, x0, cy + h / 2); p.closePath();
  softFill(ctx, b, p, x0, cy - h, x1 - x0, h * 2);
  ctx.save(); ctx.clip(p);
  ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 1.4;
  for (let x = x0 + 8; x < x1 - (ribs ? 30 : 4); x += ribs ? 6 : 5) { ctx.beginPath(); ctx.moveTo(x, cy - h); ctx.lineTo(x + 2, cy + h); ctx.stroke(); }
  ctx.restore();
}

function softFill(ctx: Ctx, b: BaitLook, p: Path2D, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba(b.body, 0.95)); g.addColorStop(0.55, rgba(b.body, 0.8)); g.addColorStop(1, rgba(b.belly ?? b.body, 0.85));
  ctx.fillStyle = g; ctx.fill(p);
  ctx.save(); ctx.clip(p);
  if (b.paint) paintSurface(ctx, b, b.body, x, y, w, h);
  pattern(ctx, { ...b, pattern: b.pattern ?? "glitter" }, x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(x, y + h * 0.34, w, h * 0.05);
  ctx.restore();
  ctx.strokeStyle = rgba(b.body, 0.6); ctx.lineWidth = 1; ctx.stroke(p);
}

interface HardSpec { x0: number; x1: number; cy: number; h: number; lipLen: number; lipAngle: number; fat: number; trebles: number; tail?: boolean; rattleLine?: boolean }

/** Жёсткий воблер: тело-рыбка, лопатка, тройники на заводных кольцах */
function hardBait(ctx: Ctx, b: BaitLook, s: HardSpec) {
  const { x0, x1, cy, h } = s, t = b.tier ?? 1, m = M(b);
  if (s.tail !== false) fishTail(ctx, x1 - 2, cy, h * 0.6, b.belly ?? b.body, true);
  const body = bodyPath(x0, x1, cy, h, s.fat, 0.18);
  fillBody(ctx, b, body, x0, x1, cy, h);
  // плавник-гребень у дорогих
  if (t >= 3) { ctx.fillStyle = rgba(b.accent ?? "#c8322f", 0.8); ctx.beginPath(); ctx.moveTo(x0 + (x1 - x0) * 0.4, cy - h * 0.5); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.5, cy - h * 0.85, x0 + (x1 - x0) * 0.62, cy - h * 0.45); ctx.fill(); }
  if (s.lipLen) lip(ctx, x0 + 4, cy + h * 0.16, s.lipLen, s.lipAngle, h * 0.5);
  eye(ctx, x0 + h * 0.36, cy - h * 0.12, Math.max(4, h * 0.14), b.accent ?? "#f2c94c", t);
  // жабра красным у дорогих
  if (t >= 2) { ctx.strokeStyle = "rgba(200,40,40,.7)"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x0 + h * 0.3, cy, h * 0.38, -0.7, 0.7); ctx.stroke(); }
  if (s.rattleLine) { ctx.fillStyle = "rgba(255,255,255,.3)"; for (const k of [0.45, 0.55, 0.65]) { ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * k, cy + 2, 2.6, 0, Math.PI * 2); ctx.fill(); } }
  // петля на носу
  const loop = new Path2D(); loop.ellipse(x0 - 2, cy + h * 0.12, 3, 3.4, 0, 0, Math.PI * 2); metalStroke(ctx, loop, m, 1.4);
  leader(ctx, 2, 70, x0 - 4, cy + h * 0.12);
  const ys = cy + h * 0.44;
  const xs = s.trebles === 1 ? [x0 + (x1 - x0) * 0.5] : [x0 + (x1 - x0) * 0.32, x0 + (x1 - x0) * 0.72];
  for (const [i, x] of xs.entries()) { splitRing(ctx, x, ys, 3.6, m); drawTreble(ctx, x, ys + 4, h > 50 ? 1.05 : 0.95, m, t >= 3 && i === xs.length - 1 ? (b.accent ?? "#c8322f") : undefined); }
  if (b.gem) gem(ctx, x0 + (x1 - x0) * 0.55, cy - h * 0.12, 5, b.gem);
  if (t >= 4) { // золотая гравировка по спине
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x0 + h * 0.6, cy - h * 0.38); ctx.quadraticCurveTo((x0 + x1) / 2, cy - h * 0.52, x1 - 14, cy - h * 0.22); ctx.stroke();
  }
}
