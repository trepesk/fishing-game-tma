/**
 * Лески, нарисованные кодом, как удилища и катушки. Вид задаётся параметрами LineLook:
 * семейство (монолеска, флюорокарбон, шнур, морской шнур, трос), цвет лески и шпули, класс отделки.
 * Шпуля стоит вертикально: сверху и снизу щёчки, посередине намотанная леска с этикеткой.
 */
import type { LineLook } from "@bite/shared";
import { paintSurface } from "./paintArt";

export type { LineLook, LineType } from "@bite/shared";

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

const S = 200;
const GOLD = "#d9b25a";
const cache = new Map<string, HTMLCanvasElement>();
type Ctx = CanvasRenderingContext2D;

/** px: сторона холста. Результат кэшируется. */
export function renderLine(spec: LineLook, px = 200): HTMLCanvasElement {
  const key = JSON.stringify(spec) + px;
  let cv = cache.get(key);
  if (!cv) cache.set(key, (cv = paint(spec, px)));
  return cv;
}

function paint(s: LineLook, px: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const ctx = cv.getContext("2d")!;
  ctx.scale(px / S, px / S);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.save();
  const k = Math.min(1.1, 0.82 + 0.18 * s.size);
  ctx.translate(100, 104); ctx.scale(k, k); ctx.translate(-100, -104);
  if (s.type === "cable") drawCable(ctx, s); else drawSpool(ctx, s);
  ctx.restore();
  return cv;
}

/** Горизонтальная полоса-цилиндр: свет сверху слева */
function band(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, color: string) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, tone(color, -0.45)); g.addColorStop(0.28, tone(color, 0.3)); g.addColorStop(0.45, color); g.addColorStop(1, tone(color, -0.55));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

// ── шпуля ───────────────────────────────────────────────────

function drawSpool(ctx: Ctx, s: LineLook) {
  const t = s.tier ?? 1;
  const cx = 100;
  const sea = s.type === "sea";
  const R = sea ? 66 : 60, rb = sea ? 52 : 46, ry = sea ? 17 : 15;
  const yTop = sea ? 46 : 52, yBot = sea ? 158 : 152;
  const clear = s.type === "mono" && t < 3;
  const flange = s.spool;
  const trim = t >= 4 ? GOLD : "#c8ced6";

  // нижняя щёчка
  flangeDisc(ctx, s, cx, yBot, R, ry, flange, clear, t, false);

  // намотанная леска
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - rb, yTop, rb * 2, yBot - yTop); ctx.clip();
  band(ctx, cx - rb, cx + rb, yTop, yBot, s.line);
  // витки
  ctx.strokeStyle = s.type === "braid" || sea ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.28)"; ctx.lineWidth = sea ? 1.6 : 1;
  const step = s.type === "braid" ? 3.2 : sea ? 4.2 : 2.4;
  for (let y = yTop + 2; y < yBot; y += step) {
    ctx.beginPath(); ctx.ellipse(cx, y, rb, 3.2, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
  }
  if (s.type === "braid" || sea) {
    // плетение: косая насечка
    ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 0.8;
    for (let x = cx - rb - 40; x < cx + rb; x += 4) { ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x + 40, yBot); ctx.stroke(); }
    // метровые метки другого цвета
    if (s.line2) {
      ctx.fillStyle = rgba(s.line2, 0.9);
      for (let y = yTop + 6; y < yBot - 4; y += 22) ctx.fillRect(cx - rb, y, rb * 2, sea ? 6 : 5);
    }
  }
  if (s.type === "fluoro") {
    // флюорокарбон: стеклянный блеск
    const g = ctx.createLinearGradient(cx - rb, yTop, cx + rb, yBot);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.45, "rgba(255,255,255,.35)"); g.addColorStop(0.55, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(cx - rb, yTop, rb * 2, yBot - yTop);
  }
  if (s.web) {
    // перламутровый отлив по виткам
    const g = ctx.createLinearGradient(cx - rb, yTop, cx + rb, yBot);
    ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc", "#d4fff0", "#ffd6e8"].forEach((c, i) => g.addColorStop(i / 5, rgba(c, 0.5)));
    ctx.fillStyle = g; ctx.fillRect(cx - rb, yTop, rb * 2, yBot - yTop);
  }
  // блик по всей высоте
  ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(cx - rb * 0.55, yTop, 6, yBot - yTop);
  ctx.restore();

  // этикетка
  if (t >= 1 || s.paint) label(ctx, s, cx, (yTop + yBot) / 2, rb, t);

  // верхняя щёчка
  flangeDisc(ctx, s, cx, yTop, R, ry, flange, clear, t, true);

  if (s.web) drawWeb(ctx, cx, yTop - (t >= 2 ? 3 : 2), R, ry);

  // кончик лески: свисает со шпули
  ctx.strokeStyle = s.line; ctx.lineWidth = sea ? 2.4 : s.type === "braid" ? 1.8 : 1.3;
  ctx.beginPath(); ctx.moveTo(cx + rb - 2, yTop + 30); ctx.bezierCurveTo(cx + rb + 30, yTop + 40, cx + rb + 6, yBot - 10, cx + rb + 30, yBot + 26); ctx.stroke();
  // зажим лески на щёчке у дорогих
  if (t >= 2) { ctx.fillStyle = trim; ctx.beginPath(); ctx.ellipse(cx + R - 8, yTop + 2, 5, 3, 0.3, 0, Math.PI * 2); ctx.fill(); }
}

/** Щёчка шпули: эллипс с ободом. top: верхняя, видна целиком с отверстием под ось */
function flangeDisc(ctx: Ctx, s: LineLook, cx: number, y: number, R: number, ry: number, color: string, clear: boolean, t: number, top: boolean) {
  const trim = t >= 4 ? GOLD : "#c8ced6";
  // толщина щёчки
  const th = t >= 2 ? 6 : 4;
  ctx.fillStyle = clear ? "rgba(220,235,245,.25)" : tone(color, -0.35);
  ctx.beginPath(); ctx.ellipse(cx, y + th / 2, R, ry, 0, 0, Math.PI); ctx.lineTo(cx - R, y - th / 2); ctx.ellipse(cx, y - th / 2, R, ry, 0, Math.PI, 0, true); ctx.fill();
  // лицевая сторона
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, y - th / 2, R, ry, 0, 0, Math.PI * 2);
  if (clear) { ctx.fillStyle = "rgba(220,235,245,.22)"; ctx.fill(); }
  else {
    const g = ctx.createLinearGradient(cx - R, y - ry, cx + R, y + ry);
    g.addColorStop(0, tone(color, 0.35)); g.addColorStop(0.5, color); g.addColorStop(1, tone(color, -0.4));
    ctx.fillStyle = g; ctx.fill();
    if (s.paint) { ctx.clip(); paintSurface(ctx, s, color, cx - R, y - th / 2 - ry, R * 2, ry * 2); }
  }
  ctx.restore();
  // обод
  ctx.strokeStyle = clear ? "rgba(255,255,255,.55)" : t >= 3 ? trim : "rgba(255,255,255,.3)"; ctx.lineWidth = t >= 3 ? 2 : 1.2;
  ctx.beginPath(); ctx.ellipse(cx, y - th / 2, R - 1, ry - 0.6, 0, 0, Math.PI * 2); ctx.stroke();
  if (!top) return;
  // окна облегчения у точёных
  if (t >= 2 && !clear && !s.web) {
    ctx.fillStyle = "rgba(0,0,0,.45)";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * R * 0.66, y - th / 2 + Math.sin(a) * ry * 0.66, 6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // ступица с осевым отверстием
  ctx.fillStyle = t >= 3 ? trim : clear ? "rgba(255,255,255,.4)" : tone(color, -0.2);
  ctx.beginPath(); ctx.ellipse(cx, y - th / 2, 16, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0d1117"; ctx.beginPath(); ctx.ellipse(cx, y - th / 2, 8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  if (t >= 4) {
    // камень на щёчке
    const gx = cx - R * 0.55, gy = y - th / 2;
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(gx, gy, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = s.line2 ?? s.line; ctx.beginPath(); ctx.ellipse(gx, gy, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(gx - 1.4, gy - 0.6, 0.9, 0, Math.PI * 2); ctx.fill();
  }
}

/** Паутина на верхней щёчке: радиальные нити, спираль и капли росы */
function drawWeb(ctx: Ctx, cx: number, cy: number, R: number, ry: number) {
  const n = 10, kx = (R - 4) / R, sy = ry / R;
  const pt = (a: number, r: number): [number, number] => [cx + Math.cos(a) * r * kx, cy + Math.sin(a) * r * sy];
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 0.7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const [x0, y0] = pt(a, 17), [x1, y1] = pt(a, R);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  for (let r = 22; r < R - 2; r += 7) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a0 = ((i - 1) / n) * Math.PI * 2 + 0.2, a1 = (i / n) * Math.PI * 2 + 0.2;
      const [x1, y1] = pt(a1, r);
      if (i === 0) { ctx.moveTo(x1, y1); continue; }
      const [mx, my] = pt((a0 + a1) / 2, r * 0.9);
      ctx.quadraticCurveTo(mx, my, x1, y1);
    }
    ctx.stroke();
  }
  // капли росы
  for (const [a, r] of [[0.9, 30], [2.6, 44], [4.4, 37], [5.6, 51]] as const) {
    const [x, y] = pt(a, r);
    ctx.fillStyle = "rgba(190,240,255,.95)"; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x - 0.7, y - 0.7, 0.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Этикетка на леске: цветная полоса с «надписью»; у дорогих голограмма */
function label(ctx: Ctx, s: LineLook, cx: number, cy: number, rb: number, t: number) {
  const h = t >= 3 ? 30 : 24;
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - rb, cy - h / 2, rb * 2, h); ctx.clip();
  if (s.paint) paintSurface(ctx, s, s.label, cx - rb, cy - h / 2, rb * 2, h, true);
  else band(ctx, cx - rb, cx + rb, cy - h / 2, cy + h / 2, s.label);
  if (t >= 3 && !s.paint) {
    // голографическая полоса
    const g = ctx.createLinearGradient(cx - rb, 0, cx + rb, 0);
    ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc", "#d4fff0"].forEach((c, i) => g.addColorStop(i / 4, rgba(c, 0.55)));
    ctx.fillStyle = g; ctx.fillRect(cx - rb * 0.1, cy - h / 2, rb * 0.6, h);
  }
  // строки «текста»
  ctx.fillStyle = "rgba(0,0,0,.45)";
  ctx.fillRect(cx - rb * 0.6, cy - 5, rb * 0.55, 3.4);
  ctx.fillRect(cx - rb * 0.6, cy + 2, rb * 0.35, 2.4);
  // цифра прочности: кружок
  ctx.fillStyle = s.line2 ?? "#fff"; ctx.beginPath(); ctx.arc(cx + rb * 0.25, cy, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(cx + rb * 0.25 - 3, cy - 1, 6, 2);
  ctx.restore();
  ctx.strokeStyle = t >= 4 ? GOLD : "rgba(255,255,255,.35)"; ctx.lineWidth = t >= 4 ? 1.6 : 0.8;
  ctx.beginPath(); ctx.moveTo(cx - rb, cy - h / 2); ctx.lineTo(cx + rb, cy - h / 2); ctx.moveTo(cx - rb, cy + h / 2); ctx.lineTo(cx + rb, cy + h / 2); ctx.stroke();
}

// ── трос ────────────────────────────────────────────────────

function drawCable(ctx: Ctx, s: LineLook) {
  const t = s.tier ?? 1;
  const cx = 100, cy = 108;
  // бухта: несколько витков стального троса
  for (let i = 0; i < 9; i++) {
    const rx = 62 - i * 1.2, ry = 26 - i * 0.4, y = cy - 26 + i * 6.5;
    ctx.strokeStyle = tone(s.line, -0.5); ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = s.line; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    // свивка троса
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.8;
    for (let a = 0; a < Math.PI * 2; a += 0.12) {
      const x = cx + Math.cos(a) * rx, yy = y + Math.sin(a) * ry;
      ctx.beginPath(); ctx.moveTo(x - 1.5, yy - 1.5); ctx.lineTo(x + 1.5, yy + 1.5); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, y - 1, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
  }
  // хомуты, стягивающие бухту
  for (const a of [Math.PI * 0.15, Math.PI * 0.85]) {
    const x = cx + Math.cos(a) * 58;
    band(ctx, x - 5, x + 5, cy - 16, cy + 38, s.line2 ?? "#c8322f");
  }
  // конец троса с обжимной гильзой и коушем
  const ex = cx + 66, ey = cy + 30;
  ctx.strokeStyle = s.line; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(cx + 40, cy + 22); ctx.quadraticCurveTo(ex, ey + 4, ex + 4, ey + 26); ctx.stroke();
  band(ctx, ex - 2, ex + 10, ey + 22, ey + 36, t >= 4 ? GOLD : "#c8ced6");
  ctx.strokeStyle = t >= 4 ? GOLD : "#c8ced6"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(ex + 4, ey + 46, 6, 9, 0, 0, Math.PI * 2); ctx.stroke();
  // бирка
  ctx.save(); ctx.translate(cx - 70, cy + 34); ctx.rotate(-0.25);
  ctx.fillStyle = s.label; ctx.beginPath(); ctx.roundRect(0, 0, 34, 18, 4); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(5, 5, 20, 2.6); ctx.fillRect(5, 10, 14, 2);
  ctx.fillStyle = "#0d1117"; ctx.beginPath(); ctx.arc(29, 9, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
