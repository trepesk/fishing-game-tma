/**
 * Катушки, нарисованные кодом, как и удилища (rodArt.ts). Вид задаётся параметрами ReelLook:
 * тип катушки, цвета корпуса, акцента, металла и шпули, ручка, размер.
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

export interface ReelLook {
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

// ── проводочная ─────────────────────────────────────────────

function drawPin(ctx: Ctx, s: ReelLook) {
  const cx = 100, cy = 108, R = 62;
  foot(ctx, 22, cy - R + 8, s.metal, 1);
  // обод барабана с леской (виден за щекой снизу справа)
  disc(ctx, cx + 4, cy + 3, R, tone(s.body, -0.35));
  ctx.strokeStyle = s.line; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.arc(cx + 4, cy + 3, R - 2, -0.2, Math.PI * 0.75); ctx.stroke();
  ctx.globalAlpha = 1;
  // щека
  disc(ctx, cx, cy, R, s.body);
  if (s.wood) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = tone(s.body, -0.28); ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(cx + 18, cy - 10, 8 + i * 9, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  rim(ctx, cx, cy, R - 1.5, s.metal, 3);
  // отверстия (облегчение)
  const n = s.holes ?? 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const hx = cx + Math.cos(a) * R * 0.6, hy = cy + Math.sin(a) * R * 0.6;
    const hr = n > 6 ? 6.5 : 9.5;
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(hx, hy, hr, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  }
  // внутренний ободок и ступица
  ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.82, 0, Math.PI * 2); ctx.stroke();
  disc(ctx, cx, cy, 13, s.metal);
  disc(ctx, cx, cy, 6, s.accent);
  // трещотка (кнопка на щеке)
  disc(ctx, cx + R * 0.68, cy - R * 0.5, 5, s.accent);
  // две ручки на противоположных краях
  for (const a of [Math.PI * 0.8, Math.PI * 1.8]) {
    const kx = cx + Math.cos(a) * R * 0.86, ky = cy + Math.sin(a) * R * 0.86;
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(kx + 3, ky + 4, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
    knob(ctx, kx, ky, s, 0.95);
  }
}

// ── безынерционная ──────────────────────────────────────────

function drawSpin(ctx: Ctx, s: ReelLook) {
  const bx = 86, by = 112; // центр корпуса
  foot(ctx, 22, by - 22, s.body, 1, 92);
  // ротор: от корпуса вправо
  const rx0 = bx + 26, rx1 = bx + 50;
  ctx.fillStyle = tone(s.body, -0.15);
  ctx.beginPath(); ctx.moveTo(rx0, by - 26); ctx.lineTo(rx1, by - 22); ctx.lineTo(rx1, by + 22); ctx.lineTo(rx0, by + 26); ctx.closePath(); ctx.fill();
  hcyl(ctx, rx0, rx1, by, 44, s.body);
  // шпуля
  const sx0 = rx1 + 2, sx1 = rx1 + (s.longCast ? 52 : 40);
  const sh = s.longCast ? 40 : 46;
  hcyl(ctx, sx0, sx1, by, sh * 0.82, s.line);
  // витки лески
  ctx.strokeStyle = "rgba(0,0,0,.16)"; ctx.lineWidth = 1;
  for (let x = sx0 + 3; x < sx1 - 4; x += 3) { ctx.beginPath(); ctx.moveTo(x, by - sh * 0.41); ctx.lineTo(x + 1.5, by + sh * 0.41); ctx.stroke(); }
  // кромка шпули (впереди), у дальнобойной конусом
  if (s.longCast) {
    const g = ctx.createLinearGradient(0, by - sh / 2, 0, by + sh / 2);
    g.addColorStop(0, tone(s.accent, -0.3)); g.addColorStop(0.35, tone(s.accent, 0.4)); g.addColorStop(1, tone(s.accent, -0.5));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(sx1 - 6, by - sh * 0.43); ctx.lineTo(sx1 + 4, by - sh * 0.56); ctx.lineTo(sx1 + 4, by + sh * 0.56); ctx.lineTo(sx1 - 6, by + sh * 0.43); ctx.fill();
  } else {
    hcyl(ctx, sx1 - 2, sx1 + 5, by, sh * 1.08, s.accent);
  }
  // юбка шпули сзади
  hcyl(ctx, sx0 - 3, sx0 + 3, by, sh * 1.02, s.metal);
  // гайка фрикциона спереди
  if (!s.rearDrag) {
    hcyl(ctx, sx1 + 5, sx1 + 17, by, 20, s.body);
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1;
    for (let y = by - 8; y <= by + 8; y += 4) { ctx.beginPath(); ctx.moveTo(sx1 + 6, y); ctx.lineTo(sx1 + 16, y); ctx.stroke(); }
    hcyl(ctx, sx1 + 15, sx1 + 18, by, 14, s.accent);
  } else {
    hcyl(ctx, sx1 + 5, sx1 + 9, by, 10, s.metal);
  }
  // дужка лесоукладывателя: дуга перед шпулей
  ctx.strokeStyle = tone(s.metal, -0.4); ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(rx1 - 2, by - 24); ctx.quadraticCurveTo(sx1 + 4, by - 38, sx1 - 4, by + 2); ctx.stroke();
  ctx.strokeStyle = s.metal; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(rx1 - 2, by - 24); ctx.quadraticCurveTo(sx1 + 4, by - 38, sx1 - 4, by + 2); ctx.stroke();
  // ролик лесоукладывателя
  disc(ctx, rx1 - 2, by - 25, 4.5, s.accent);
  // корпус (редуктор)
  const g = ctx.createRadialGradient(bx - 12, by - 14, 4, bx, by, 40);
  g.addColorStop(0, tone(s.body, 0.35)); g.addColorStop(0.55, s.body); g.addColorStop(1, tone(s.body, -0.55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(bx - 26, by - 18);
  ctx.quadraticCurveTo(bx - 20, by - 30, bx, by - 28);
  ctx.lineTo(bx + 28, by - 26);
  ctx.lineTo(bx + 28, by + 26);
  ctx.quadraticCurveTo(bx + 4, by + 40, bx - 18, by + 30);
  ctx.quadraticCurveTo(bx - 34, by + 18, bx - 30, by);
  ctx.closePath(); ctx.fill();
  // полоса акцента на корпусе
  ctx.strokeStyle = s.accent; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(bx - 24, by + 22); ctx.quadraticCurveTo(bx + 4, by + 34, bx + 27, by + 22); ctx.stroke();
  // задний фрикцион
  if (s.rearDrag) {
    ctx.save(); ctx.translate(bx - 30, by + 4);
    const gg = ctx.createLinearGradient(-12, 0, 0, 0);
    gg.addColorStop(0, tone(s.accent, -0.4)); gg.addColorStop(0.5, tone(s.accent, 0.3)); gg.addColorStop(1, s.accent);
    ctx.fillStyle = gg; rrect(ctx, -12, -9, 12, 18, 3); ctx.fill();
    ctx.restore();
  }
  // крышка оси рукоятки
  disc(ctx, bx - 2, by + 2, 13, s.metal);
  disc(ctx, bx - 2, by + 2, 6, s.accent);
  // рукоятка: от оси вниз-влево, кноб
  const kx = bx - 34, ky = by + 46;
  crank(ctx, bx - 2, by + 2, kx, ky, s.metal);
  disc(ctx, kx, ky, 4, s.metal);
  knob(ctx, kx - 3, ky + 10, s, 0.9);
}

// ── кастинговый мультипликатор ──────────────────────────────

function drawBait(ctx: Ctx, s: ReelLook) {
  const cx = 92, cy = s.round ? 118 : 128;
  const rx = s.round ? 48 : 58, ry = s.round ? 48 : 38;
  foot(ctx, 178, cy + ry - 6, s.metal, -1);
  // рама, видимая за щекой
  disc(ctx, cx + 6, cy - 2, rx, tone(s.body, -0.4), ry);
  // упор для большого пальца
  ctx.fillStyle = tone(s.accent, -0.1);
  rrect(ctx, cx - rx * 0.6, cy - ry - 6, rx * 1.3, 8, 4); ctx.fill();
  // щека
  disc(ctx, cx, cy, rx, s.body, ry);
  rim(ctx, cx, cy, rx - 1.5, s.metal, 2.4, ry - 1.5);
  // магнитный тормоз слева
  disc(ctx, cx - rx * 0.5, cy, 8, s.accent);
  disc(ctx, cx - rx * 0.5, cy, 3, s.metal);
  // отверстия
  const n = s.holes ?? 0;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.65 + (i / Math.max(1, n - 1)) * 0.7);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rx * 0.72, cy + Math.sin(a) * ry * 0.7, 3, 0, Math.PI * 2); ctx.fill();
  }
  // звезда фрикциона
  const hx = cx + rx * 0.38, hy = cy + ry * 0.05;
  star(ctx, hx, hy, 18, 6, s.accent);
  disc(ctx, hx, hy, 6, s.metal);
  // двойная ручка: почти вертикальная, кнобы выходят за щеку справа
  const a = -1.15, L = 36;
  const x1 = hx + Math.cos(a) * L, y1 = hy + Math.sin(a) * L;
  const x2 = hx - Math.cos(a) * L, y2 = hy - Math.sin(a) * L;
  crank(ctx, x2, y2, x1, y1, s.metal, 5);
  disc(ctx, hx, hy, 4.5, s.accent);
  knob(ctx, x1, y1, { ...s, knobShape: s.knobShape ?? "paddle" }, 1);
  knob(ctx, x2, y2, { ...s, knobShape: s.knobShape ?? "paddle" }, 1);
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
  const cx = 96, cy = 108, R = 54;
  // зажим на удилище
  foot(ctx, 178, cy + R - 4, s.metal, -1);
  hcyl(ctx, 58, 142, 172, 7, s.metal);
  // барабан с леской за щекой
  disc(ctx, cx + 9, cy - 3, R, tone(s.body, -0.45));
  ctx.strokeStyle = s.line; ctx.lineWidth = 5; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(cx + 9, cy - 3, R - 4, -1.4, 0.2); ctx.stroke();
  ctx.globalAlpha = 1;
  // стяжки рамы
  for (const [px, py] of [[cx - R * 0.72, cy - R * 0.72], [cx + R * 0.95, cy - R * 0.1], [cx - R * 0.85, cy + R * 0.55]] as const) {
    hcyl(ctx, px, px + 14, py, 6, s.metal);
  }
  // щека
  disc(ctx, cx, cy, R, s.body);
  rim(ctx, cx, cy, R - 2, s.metal, 4);
  ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2); ctx.stroke();
  // винты по кругу
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    disc(ctx, cx + Math.cos(a) * R * 0.88, cy + Math.sin(a) * R * 0.88, 2.2, s.metal);
  }
  // кнопка трещотки
  disc(ctx, cx - R * 0.45, cy + R * 0.45, 6, s.accent);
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
    const la = Math.PI * 1.3;
    const lx = hx + Math.cos(la) * R * 0.86, ly = hy + Math.sin(la) * R * 0.86;
    crank(ctx, hx, hy, lx, ly, s.accent, 6);
    disc(ctx, lx, ly, 6, s.accent);
    disc(ctx, hx, hy, 11, s.metal);
  } else {
    star(ctx, hx, hy, 19, 5, s.accent);
    disc(ctx, hx, hy, 7, s.metal);
  }
  // ручка: одна, длинная, большой кноб
  const kx = hx + 42, ky = hy + 30;
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(kx + 4, ky + 5, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
  crank(ctx, hx, hy, kx, ky, s.metal, 7);
  disc(ctx, hx, hy, 5, s.accent);
  knob(ctx, kx, ky, s, 1.35);
}
