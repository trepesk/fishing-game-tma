/**
 * Удилища, нарисованные кодом на одной базе. Вид задаётся параметрами (RodLook в данных снастей):
 * цвет и рисунок бланка, материал и длина рукояти, цвет обмоток, металл колец, число колец, толщина.
 * Новое удилище это новая строка параметров, картинки не нужны. Катушки на рисунке нет: она отдельная снасть.
 *
 * Результат: холст, где удилище лежит горизонтально рукоятью влево. Его показывает магазин,
 * и его же сцена рыбалки выкладывает вдоль изогнутой оси, поэтому удилище гнётся.
 */
import type { RodLook } from "@bite/shared";
import { paintSurface } from "./paintArt";

const W = 1200;
const X0 = 18, X1 = 1186;
/** Тюльпан на кончике: центр кольца относительно конца бланка и оси, в пикселях холста */
const TULIP_DX = 3, TULIP_DY = 4;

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
function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const cache = new Map<string, HTMLCanvasElement>();

/** centered: ось по центру холста (для сцены), иначе холст обрезан по рисунку (для магазина). Результат кэшируется, холст не менять. */
export function renderRod(spec: RodLook, centered = false): HTMLCanvasElement {
  const key = JSON.stringify(spec) + centered;
  let cv = cache.get(key);
  if (!cv) cache.set(key, (cv = paint(spec, centered)));
  return cv;
}

function paint(spec: RodLook, centered: boolean): HTMLCanvasElement {
  const t = spec.thick;
  const gs = spec.guideSize ?? 1;
  const gripD = 30 * t, blankD0 = 15 * t, tipD = 2.4 + 0.8 * t;
  const below = Math.max(gripD / 2 + 6, blankD0 / 2 + 28 * t * gs + 8);
  const above = gripD / 2 + 6;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = Math.ceil(centered ? 2 * Math.max(above, below) : above + below);
  const ctx = cv.getContext("2d")!;
  const ay = centered ? cv.height / 2 : above; // ось удилища
  const rnd = rand(spec.blank.length * 7919 + spec.guides * 131 + Math.round(spec.thick * 100));

  /** Цилиндр со светом сверху: объём даёт поперечный градиент */
  const cyl = (x0: number, x1: number, d0: number, d1: number, color: string, clipDraw?: () => void) => {
    const d = Math.max(d0, d1);
    const g = ctx.createLinearGradient(0, ay - d / 2, 0, ay + d / 2);
    g.addColorStop(0, tone(color, -0.35)); g.addColorStop(0.22, color); g.addColorStop(0.36, tone(color, 0.32));
    g.addColorStop(0.55, color); g.addColorStop(1, tone(color, -0.55));
    ctx.beginPath();
    ctx.moveTo(x0, ay - d0 / 2); ctx.lineTo(x1, ay - d1 / 2); ctx.lineTo(x1, ay + d1 / 2); ctx.lineTo(x0, ay + d0 / 2); ctx.closePath();
    if (clipDraw) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = color; ctx.fill();
      clipDraw();
      // тот же объём поверх рисунка
      const sh = ctx.createLinearGradient(0, ay - d / 2, 0, ay + d / 2);
      sh.addColorStop(0, "rgba(0,0,0,.3)"); sh.addColorStop(0.22, "rgba(0,0,0,0)"); sh.addColorStop(0.36, "rgba(255,255,255,.28)");
      sh.addColorStop(0.55, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.5)");
      ctx.fillStyle = sh; ctx.fillRect(x0, ay - d / 2, x1 - x0, d);
      ctx.restore();
    } else {
      ctx.fillStyle = g; ctx.fill();
    }
  };
  const ring = (x: number, w: number, d: number, color = spec.metal) => cyl(x, x + w, d, d, color);

  const painted = (spec).paint;
  const grip = (x0: number, x1: number, d0: number, d1: number) => {
    const c = spec.gripColor;
    cyl(x0, x1, d0, d1, c, () => {
      const d = Math.max(d0, d1);
      // у жемчужных раскраска идёт и на рукоять, иначе на тонком бланке её не видно
      if (painted) { paintSurface(ctx, spec, spec.blank, x0, ay - d / 2, x1 - x0, d, true); return; }
      if (spec.grip === "cork") {
        ctx.fillStyle = tone(c, -0.3);
        for (let i = 0; i < (x1 - x0) * 0.5; i++) ctx.fillRect(x0 + rnd() * (x1 - x0), ay - d / 2 + rnd() * d, 1 + rnd() * 3, 1 + rnd() * 1.6);
        ctx.strokeStyle = tone(c, -0.18); ctx.lineWidth = 1;
        for (let x = x0 + 22; x < x1 - 4; x += 22) { ctx.beginPath(); ctx.moveTo(x, ay - d / 2); ctx.lineTo(x, ay + d / 2); ctx.stroke(); }
      } else if (spec.grip === "wood") {
        ctx.strokeStyle = tone(c, -0.3); ctx.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          const y = ay - d / 2 + rnd() * d;
          ctx.beginPath(); ctx.moveTo(x0, y); ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, y + rnd() * 5 - 2.5, x0 + (x1 - x0) * 0.7, y + rnd() * 5 - 2.5, x1, y + rnd() * 3 - 1.5); ctx.stroke();
        }
      } else {
        ctx.fillStyle = "rgba(255,255,255,.05)";
        for (let i = 0; i < (x1 - x0) * 0.8; i++) ctx.fillRect(x0 + rnd() * (x1 - x0), ay - d / 2 + rnd() * d, 1.2, 1.2);
      }
    });
  };

  // Жемчужные удилища (с раскраской) получают отделку: камень в торце, золотые кольца на рукояти,
  // гравированный катушкодержатель, ромбовую обмотку у рукояти и кольца с цветными вставками
  const lux = !!spec.paint;
  const GOLD = "#d9b25a";
  const trimRing = (px: number, d: number) => { if (lux) cyl(px - 1.5, px + 1.5, d, d, GOLD); };

  // ── Рукоять ─────────────────────────────────────────────
  let x = X0;
  const rear = 150 * spec.gripLen, fore = spec.seat ? 62 * (spec.foreLen ?? Math.min(1.2, spec.gripLen)) : 0, seatLen = spec.seat ? 92 : 0;
  // торец
  if (spec.butt === "ball") {
    const g = ctx.createRadialGradient(x + 12, ay - 6, 2, x + 14, ay, 18 * t);
    g.addColorStop(0, tone(spec.gripColor, 0.35)); g.addColorStop(1, tone(spec.gripColor, -0.45));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + 13, ay, 13, gripD * 0.6, 0, 0, Math.PI * 2); ctx.fill(); x += 24;
  } else if (spec.butt === "gimbal") {
    cyl(x, x + 26, gripD * 0.8, gripD * 0.92, spec.metal);
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(x, ay - 2.5, 14, 5);
    ring(x + 26, 5, gripD * 1.04); x += 31;
  } else {
    cyl(x, x + 13, gripD * 0.86, gripD * 1.04, spec.grip === "eva" ? "#15171b" : spec.metal); x += 13;
  }
  if (lux) {
    // камень на торце: золотая оправа и гранёный камень цвета обмоток
    const gx = X0 + 4, gr = Math.min(gripD * 0.34, 9);
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(gx, ay, gr + 2, 0, Math.PI * 2); ctx.fill();
    const gg = ctx.createRadialGradient(gx - gr * 0.3, ay - gr * 0.3, 0.5, gx, ay, gr);
    gg.addColorStop(0, tone(spec.wraps, 0.7)); gg.addColorStop(0.5, spec.wraps); gg.addColorStop(1, tone(spec.wraps, -0.6));
    ctx.fillStyle = gg; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.lineTo(gx + Math.cos(a) * gr, ay + Math.sin(a) * gr); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(gx - gr * 0.35, ay - gr * 0.35, gr * 0.22, 0, Math.PI * 2); ctx.fill();
    trimRing(x + 1, gripD * 1.06);
  }
  const gripStart = x;
  if (spec.split) {
    grip(x, x + rear * 0.42, gripD * 1.02, gripD * 0.9); x += rear * 0.42;
    ring(x, 7, gripD * 0.7); x += 7;
    cyl(x, x + rear * 0.34, blankD0 * 1.12, blankD0 * 1.12, spec.blank); x += rear * 0.34;
    ring(x, 7, gripD * 0.7); x += 7;
    grip(x, x + rear * 0.3, gripD * 0.86, gripD * 0.9); x += rear * 0.3;
  } else {
    grip(x, x + rear, gripD * 1.02, gripD * 0.88); x += rear;
  }
  if (spec.seat) {
    ring(x, 9, gripD * 0.96); x += 9;
    cyl(x, x + seatLen - 18, gripD * 0.72, gripD * 0.72, tone(spec.metal, -0.45));
    // резьба и гайка
    ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) { const tx = x + seatLen - 46 + i * 3; ctx.beginPath(); ctx.moveTo(tx, ay - gripD * 0.36); ctx.lineTo(tx, ay + gripD * 0.36); ctx.stroke(); }
    if (lux) {
      // гравировка на катушкодержателе: золотые завитки
      ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.9;
      const sx0 = x + 4, sx1 = x + seatLen - 50, h = gripD * 0.26;
      ctx.beginPath(); ctx.moveTo(sx0, ay);
      for (let px = sx0; px <= sx1; px += 2) ctx.lineTo(px, ay + Math.sin((px - sx0) / 5) * h);
      ctx.stroke();
      for (let px = sx0 + 8; px < sx1; px += 16) { ctx.beginPath(); ctx.arc(px, ay - h * 0.9, 2.2, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(px + 8, ay + h * 0.9, 2.2, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      ring(x + seatLen - 18, 16, gripD * 0.9, GOLD);
      ctx.fillStyle = spec.wraps; ctx.beginPath(); ctx.arc(x + seatLen - 10, ay - gripD * 0.18, 2.4, 0, Math.PI * 2); ctx.fill();
    } else ring(x + seatLen - 18, 16, gripD * 0.9);
    x += seatLen;
    grip(x, x + fore, gripD * 0.86, gripD * 0.66);
    trimRing(x + 2, gripD * 0.88); trimRing(x + fore - 2, gripD * 0.7);
    x += fore;
  }
  if (lux) {
    // золотые кольца по рукояти
    for (let px = gripStart + 30; px < (spec.seat ? x - fore - seatLen - 10 : x - 10); px += 44) trimRing(px, gripD * 1.03);
  }
  ring(x, 8, blankD0 * 1.5); x += 8;

  // ── Бланк ───────────────────────────────────────────────
  const bx0 = x, bLen = X1 - bx0;
  const dAt = (px: number) => blankD0 + (tipD - blankD0) * Math.pow((px - bx0) / bLen, 0.85);
  cyl(bx0, X1, blankD0, tipD, spec.blank, () => {
    if (spec.pattern === "bark") {
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = rnd() > 0.5 ? tone(spec.blank, 0.35) : tone(spec.blank, -0.3);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(bx0 + rnd() * bLen, ay - blankD0 / 2 + rnd() * blankD0, 8 + rnd() * 30, 1 + rnd() * 3);
      }
      ctx.globalAlpha = 1;
    } else if (spec.pattern === "carbon") {
      ctx.strokeStyle = "rgba(255,255,255,.13)"; ctx.lineWidth = 1;
      for (let px = bx0 - 20; px < X1; px += 5) {
        ctx.beginPath(); ctx.moveTo(px, ay - blankD0); ctx.lineTo(px + 18, ay + blankD0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + 18, ay - blankD0); ctx.lineTo(px, ay + blankD0); ctx.stroke();
      }
    } else if (spec.pattern === "spiral") {
      ctx.strokeStyle = spec.wraps; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
      for (let px = bx0; px < bx0 + bLen * 0.45; px += 16) { ctx.beginPath(); ctx.moveTo(px, ay - blankD0); ctx.lineTo(px + 12, ay + blankD0); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    paintSurface(ctx, spec, spec.blank, bx0, ay - blankD0, bLen, blankD0 * 2, true);
  });
  if (spec.tip) cyl(bx0 + bLen * 0.86, X1, dAt(bx0 + bLen * 0.86), tipD, spec.tip);
  for (let j = 1; j <= (spec.joints ?? 0); j++) {
    const px = bx0 + (bLen * j) / ((spec.joints ?? 0) + 1), d = dAt(px);
    ring(px - 5, 10, d * 1.3); cyl(px + 5, px + 9, d * 1.14, d * 1.14, tone(spec.metal, -0.4));
  }
  if (spec.pattern === "bamboo") {
    for (let px = bx0 + 70; px < X1 - 40; px += 96) { const d = dAt(px); ring(px, 4, d * 1.28, tone(spec.blank, -0.35)); }
  }
  // декоративная обмотка у рукояти
  const wrap = (px: number, w: number, trim = true) => {
    const d = dAt(px) * 1.12;
    cyl(px, px + w, d, d, spec.wraps);
    if (trim) { cyl(px, px + 2.5, d, d, spec.metal); cyl(px + w - 2.5, px + w, d, d, spec.metal); }
  };
  if (lux) {
    // ромбовая обмотка: тёмная основа, ромбы цвета обмоток с золотой кромкой
    const w0 = bx0 + 10, w1 = bx0 + 118;
    const d = dAt(w0) * 1.14;
    cyl(w0, w1, d, d, tone(spec.blank, -0.55), () => {
      const step = 18;
      for (let px = w0; px < w1; px += step) {
        ctx.beginPath(); ctx.moveTo(px, ay); ctx.lineTo(px + step / 2, ay - d / 2); ctx.lineTo(px + step, ay); ctx.lineTo(px + step / 2, ay + d / 2); ctx.closePath();
        ctx.fillStyle = spec.wraps; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(px + step / 2, ay, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    });
    cyl(w0 - 2, w0 + 2, d * 1.05, d * 1.05, GOLD); cyl(w1 - 2, w1 + 2, d * 1.05, d * 1.05, GOLD);
    wrap(w1 + 8, 6, false); wrap(w1 + 18, 4, false);
  } else if (spec.pattern !== "bark") { wrap(bx0 + 10, 34); wrap(bx0 + 52, 8, false); }

  // ── Кольца ──────────────────────────────────────────────
  for (let i = 1; i <= spec.guides; i++) {
    const f = 0.1 + 0.85 * Math.pow(i / spec.guides, 0.78);
    const px = bx0 + bLen * f, d = dAt(px);
    const r = (13 - 9 * f) * t * gs;
    wrap(px - 9, 18, spec.pattern !== "bark");
    const cy = ay + d / 2 + r + 3;
    if (spec.guideType === "roller") {
      // роликовое кольцо: рамка и ролик на оси
      const h = r * 1.5 + 4;
      ctx.fillStyle = tone(spec.metal, -0.2);
      ctx.beginPath(); ctx.moveTo(px - 9, ay + d / 2); ctx.lineTo(px + 9, ay + d / 2); ctx.lineTo(px + 5, ay + d / 2 + h); ctx.lineTo(px - 5, ay + d / 2 + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.beginPath(); ctx.arc(px, ay + d / 2 + h * 0.58, r * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = tone(spec.metal, 0.4); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(px, ay + d / 2 + h * 0.58, r * 0.5, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    ctx.strokeStyle = tone(spec.metal, -0.15); ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px - 7, ay + d / 2); ctx.lineTo(px - 1, cy - r * 0.6); ctx.moveTo(px + 7, ay + d / 2); ctx.lineTo(px + 1, cy - r * 0.6); ctx.stroke();
    ctx.strokeStyle = spec.metal; ctx.lineWidth = Math.max(1.6, r * 0.22);
    ctx.beginPath(); ctx.ellipse(px, cy, r * 0.5, r, 0, 0, Math.PI * 2); ctx.stroke();
    if (lux) {
      // цветная вставка внутри кольца
      ctx.strokeStyle = spec.tip ?? spec.wraps; ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath(); ctx.ellipse(px, cy, r * 0.32, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(px, cy, r * 0.5, r, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  }
  // тюльпан на кончике
  ctx.strokeStyle = spec.metal; ctx.lineWidth = 1.8;
  // Точка, откуда выходит леска: сцена крепит её сюда, а не к краю холста (справа от кончика пустые пиксели)
  cv.dataset.tipX = String(spec.guides > 0 ? X1 + TULIP_DX : X1);
  cv.dataset.tipY = String(spec.guides > 0 ? ay + TULIP_DY : ay);
  if (spec.guides > 0) { ctx.beginPath(); ctx.ellipse(X1 + TULIP_DX, ay + TULIP_DY, 2.4, 4.5, 0, 0, Math.PI * 2); ctx.stroke(); }

  return cv;
}
