/**
 * Удилища, нарисованные кодом на одной базе. Вид задаётся параметрами: цвет и рисунок бланка,
 * материал и длина рукояти, цвет обмоток, металл колец, число колец, толщина. К удилищу можно
 * приставить катушку. Новое удилище это новая строка параметров, картинки не нужны.
 *
 * Результат: холст, где удилище лежит горизонтально рукоятью влево. Его показывает магазин,
 * и его же сцена рыбалки выкладывает вдоль изогнутой оси, поэтому удилище гнётся.
 */

export type GripMaterial = "wood" | "cork" | "eva";
export type BlankPattern = "plain" | "bark" | "bamboo" | "carbon" | "spiral";

export interface RodSpec {
  /** Цвет бланка и рисунок на нём */
  blank: string;
  pattern: BlankPattern;
  /** Рукоять: материал, цвет, длина (1 = обычная), раздельная ли */
  grip: GripMaterial;
  gripColor: string;
  gripLen: number;
  split?: boolean;
  /** Катушкодержатель: его нет у самых простых удилищ */
  seat: boolean;
  /** Цвет обмоток у колец и цвет металла (кольца, втулки, торец) */
  wraps: string;
  metal: string;
  guides: number;
  /** Толщина: 1 = обычное удилище, 1.3 = мощное */
  thick: number;
}

export interface ReelSpec {
  type: "pin" | "spin";
  body: string;
  accent: string;
  /** Цвет лески на шпуле */
  line: string;
  size: number;
}

const W = 1200;
const X0 = 18, X1 = 1186;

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

/** Удилище вместе с катушкой. centered: ось по центру холста (для сцены), иначе холст обрезан по рисунку (для магазина). */
export function renderRod(spec: RodSpec, reel?: ReelSpec | null, centered = false): HTMLCanvasElement {
  const t = spec.thick;
  const gripD = 30 * t, blankD0 = 15 * t, tipD = 3.2;
  const below = reel ? 96 * reel.size + gripD / 2 : gripD / 2 + 34 * t;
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

  const grip = (x0: number, x1: number, d0: number, d1: number) => {
    const c = spec.gripColor;
    cyl(x0, x1, d0, d1, c, () => {
      const d = Math.max(d0, d1);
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

  // ── Рукоять ─────────────────────────────────────────────
  let x = X0;
  const rear = 150 * spec.gripLen, fore = spec.seat ? 62 * Math.min(1.2, spec.gripLen) : 0, seatLen = spec.seat ? 92 : 0;
  // торец
  cyl(x, x + 13, gripD * 0.86, gripD * 1.04, spec.grip === "eva" ? "#15171b" : spec.metal); x += 13;
  if (spec.split) {
    grip(x, x + rear * 0.42, gripD * 1.02, gripD * 0.9); x += rear * 0.42;
    ring(x, 7, gripD * 0.7); x += 7;
    cyl(x, x + rear * 0.34, blankD0 * 1.12, blankD0 * 1.12, spec.blank); x += rear * 0.34;
    ring(x, 7, gripD * 0.7); x += 7;
    grip(x, x + rear * 0.3, gripD * 0.86, gripD * 0.9); x += rear * 0.3;
  } else {
    grip(x, x + rear, gripD * 1.02, gripD * 0.88); x += rear;
  }
  let seatX = x;
  if (spec.seat) {
    ring(x, 9, gripD * 0.96); x += 9;
    seatX = x;
    cyl(x, x + seatLen - 18, gripD * 0.72, gripD * 0.72, tone(spec.metal, -0.45));
    // резьба и гайка
    ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) { const tx = x + seatLen - 46 + i * 3; ctx.beginPath(); ctx.moveTo(tx, ay - gripD * 0.36); ctx.lineTo(tx, ay + gripD * 0.36); ctx.stroke(); }
    ring(x + seatLen - 18, 16, gripD * 0.9); x += seatLen;
    grip(x, x + fore, gripD * 0.86, gripD * 0.66); x += fore;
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
  });
  if (spec.pattern === "bamboo") {
    for (let px = bx0 + 70; px < X1 - 40; px += 96) { const d = dAt(px); ring(px, 4, d * 1.28, tone(spec.blank, -0.35)); }
  }
  // декоративная обмотка у рукояти
  const wrap = (px: number, w: number, trim = true) => {
    const d = dAt(px) * 1.12;
    cyl(px, px + w, d, d, spec.wraps);
    if (trim) { cyl(px, px + 2.5, d, d, spec.metal); cyl(px + w - 2.5, px + w, d, d, spec.metal); }
  };
  if (spec.pattern !== "bark") { wrap(bx0 + 10, 34); wrap(bx0 + 52, 8, false); }

  // ── Кольца ──────────────────────────────────────────────
  for (let i = 1; i <= spec.guides; i++) {
    const f = 0.1 + 0.85 * Math.pow(i / spec.guides, 0.78);
    const px = bx0 + bLen * f, d = dAt(px);
    const r = (13 - 9 * f) * t;
    wrap(px - 9, 18, spec.pattern !== "bark");
    const cy = ay + d / 2 + r + 3;
    ctx.strokeStyle = tone(spec.metal, -0.15); ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px - 7, ay + d / 2); ctx.lineTo(px - 1, cy - r * 0.6); ctx.moveTo(px + 7, ay + d / 2); ctx.lineTo(px + 1, cy - r * 0.6); ctx.stroke();
    ctx.strokeStyle = spec.metal; ctx.lineWidth = Math.max(1.6, r * 0.22);
    ctx.beginPath(); ctx.ellipse(px, cy, r * 0.5, r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(px, cy, r * 0.5, r, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  }
  // тюльпан на кончике
  ctx.strokeStyle = spec.metal; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(X1 + 3, ay + 4, 2.4, 4.5, 0, 0, Math.PI * 2); ctx.stroke();

  if (reel) drawReel(ctx, reel, spec.seat ? seatX + seatLen * 0.42 : seatX - 26, ay + gripD * (spec.seat ? 0.36 : 0.46));
  return cv;
}

/** Катушка под рукоятью: x, y это точка крепления лапки */
function drawReel(ctx: CanvasRenderingContext2D, r: ReelSpec, x: number, y: number) {
  const s = r.size;
  const grad = (y0: number, y1: number, c: string) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, tone(c, 0.25)); g.addColorStop(0.45, c); g.addColorStop(1, tone(c, -0.5));
    return g;
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // лапка и ножка
  ctx.fillStyle = tone(r.body, -0.2);
  ctx.beginPath(); ctx.roundRect(-30, -2, 60, 6, 3); ctx.fill();
  ctx.fillStyle = grad(4, 34, r.body);
  ctx.beginPath(); ctx.moveTo(-9, 3); ctx.lineTo(9, 3); ctx.lineTo(6, 32); ctx.lineTo(-6, 32); ctx.closePath(); ctx.fill();
  if (r.type === "pin") {
    // простая проводочная катушка: барабан с отверстиями
    ctx.fillStyle = grad(20, 84, r.body); ctx.beginPath(); ctx.arc(0, 52, 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tone(r.body, 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 52, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = r.line; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(0, 52, 23, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = grad(34, 70, r.body); ctx.beginPath(); ctx.arc(0, 52, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.45)";
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.beginPath(); ctx.arc(Math.cos(a) * 10, 52 + Math.sin(a) * 10, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = r.accent;
    ctx.beginPath(); ctx.arc(0, 52, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-17, 66, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(17, 38, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // безынерционная: корпус, ротор, шпуля с леской впереди, дужка, ручка
    ctx.fillStyle = grad(26, 72, r.body);
    ctx.beginPath(); ctx.roundRect(-30, 28, 46, 42, 14); ctx.fill();
    ctx.fillStyle = grad(30, 74, tone(r.body, -0.25));
    ctx.beginPath(); ctx.roundRect(14, 30, 16, 42, 4); ctx.fill();
    ctx.fillStyle = grad(26, 78, r.accent);
    ctx.beginPath(); ctx.roundRect(30, 26, 8, 50, 3); ctx.fill();
    ctx.fillStyle = r.line;
    ctx.fillRect(38, 31, 20, 40);
    ctx.fillStyle = "rgba(0,0,0,.18)";
    for (let i = 0; i < 5; i++) ctx.fillRect(40 + i * 4, 31, 1, 40);
    const sh = ctx.createLinearGradient(0, 31, 0, 71);
    sh.addColorStop(0, "rgba(255,255,255,.35)"); sh.addColorStop(0.5, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)");
    ctx.fillStyle = sh; ctx.fillRect(38, 31, 20, 40);
    ctx.fillStyle = grad(26, 78, r.accent);
    ctx.beginPath(); ctx.roundRect(58, 27, 7, 48, 3); ctx.fill();
    // дужка
    ctx.strokeStyle = tone(r.accent, 0.2); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, 30); ctx.quadraticCurveTo(48, 6, 62, 30); ctx.stroke();
    // ручка
    ctx.strokeStyle = tone(r.body, 0.3); ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-12, 50); ctx.lineTo(-22, 82); ctx.stroke();
    ctx.fillStyle = grad(76, 96, r.accent);
    ctx.beginPath(); ctx.roundRect(-31, 78, 18, 14, 6); ctx.fill();
    ctx.fillStyle = tone(r.body, 0.3); ctx.beginPath(); ctx.arc(-12, 50, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Десять уровней удилищ для демо: от орехового прута до морского */
export const DEMO_RODS: { name: string; level: number; spec: RodSpec; reel: ReelSpec }[] = [
  { name: "Ореховый прут", level: 1,
    spec: { blank: "#9a6a3c", pattern: "bark", grip: "wood", gripColor: "#c8b08a", gripLen: 0.9, seat: false, wraps: "#6b4a2a", metal: "#8a7a62", guides: 3, thick: 0.92 },
    reel: { type: "pin", body: "#8c8f94", accent: "#5a3d22", line: "#e9eef2", size: 0.8 } },
  { name: "Бамбуковое", level: 3,
    spec: { blank: "#d9b45a", pattern: "bamboo", grip: "cork", gripColor: "#c79a5c", gripLen: 0.9, seat: false, wraps: "#7a2f1d", metal: "#b08d57", guides: 4, thick: 0.95 },
    reel: { type: "pin", body: "#a8884e", accent: "#3b2a1c", line: "#e9eef2", size: 0.85 } },
  { name: "Стеклопластик", level: 6,
    spec: { blank: "#ece4c6", pattern: "plain", grip: "cork", gripColor: "#c99a5e", gripLen: 1, seat: true, wraps: "#2f7d5b", metal: "#b9bec6", guides: 4, thick: 1 },
    reel: { type: "pin", body: "#9aa0a8", accent: "#2f7d5b", line: "#bfe3c8", size: 0.9 } },
  { name: "Телескоп «Турист»", level: 10,
    spec: { blank: "#2f6fb0", pattern: "plain", grip: "eva", gripColor: "#22262d", gripLen: 1, seat: true, wraps: "#f2c230", metal: "#c8ced6", guides: 5, thick: 1 },
    reel: { type: "spin", body: "#2f6fb0", accent: "#c8ced6", line: "#e9eef2", size: 0.82 } },
  { name: "Композит «Плёс»", level: 15,
    spec: { blank: "#5c6b3a", pattern: "spiral", grip: "cork", gripColor: "#cfa468", gripLen: 1.1, split: true, seat: true, wraps: "#d9772b", metal: "#9aa0a8", guides: 5, thick: 1.02 },
    reel: { type: "spin", body: "#4a5630", accent: "#d9772b", line: "#bfe3c8", size: 0.86 } },
  { name: "Карбон", level: 20,
    spec: { blank: "#24272d", pattern: "carbon", grip: "eva", gripColor: "#1c1f24", gripLen: 1.1, seat: true, wraps: "#c8322f", metal: "#7d848e", guides: 6, thick: 1 },
    reel: { type: "spin", body: "#2a2e36", accent: "#c8322f", line: "#e5c84a", size: 0.9 } },
  { name: "Карбон «Щука»", level: 26,
    spec: { blank: "#1f3d33", pattern: "carbon", grip: "cork", gripColor: "#c9a26a", gripLen: 1.15, split: true, seat: true, wraps: "#c9ced6", metal: "#d5dae0", guides: 6, thick: 1.08 },
    reel: { type: "spin", body: "#1f3d33", accent: "#d5dae0", line: "#e5c84a", size: 0.94 } },
  { name: "«Серая цапля»", level: 32,
    spec: { blank: "#6f8296", pattern: "plain", grip: "wood", gripColor: "#4a3327", gripLen: 1.15, seat: true, wraps: "#2b3a4a", metal: "#d9b25a", guides: 6, thick: 1.08 },
    reel: { type: "spin", body: "#5b4030", accent: "#d9b25a", line: "#d6ecff", size: 0.96 } },
  { name: "Карповое «Магнум»", level: 40,
    spec: { blank: "#17191d", pattern: "carbon", grip: "eva", gripColor: "#17191d", gripLen: 1.35, seat: true, wraps: "#f08a24", metal: "#3a3f47", guides: 7, thick: 1.25 },
    reel: { type: "spin", body: "#17191d", accent: "#f08a24", line: "#e5c84a", size: 1.08 } },
  { name: "«Морской волк»", level: 50,
    spec: { blank: "#f2f4f6", pattern: "spiral", grip: "eva", gripColor: "#14233a", gripLen: 1.3, seat: true, wraps: "#14233a", metal: "#d9b25a", guides: 7, thick: 1.3 },
    reel: { type: "spin", body: "#14233a", accent: "#d9b25a", line: "#7fd0ff", size: 1.12 } }
];
