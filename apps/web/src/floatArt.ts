/**
 * Поплавки, нарисованные кодом векторно (чёткие при любом масштабе). Вид задаётся данными FloatStyle:
 * профиль корпуса, полосы краски, антенна с сегментами, металл колец, светлячок на кончике.
 *
 * Координаты в «единицах поплавка»: 0 это ватерлиния в покое, вверх отрицательные y.
 * Часть ниже воды рисуется полупрозрачной и чуть колышется, на ватерлинии мениск и отражение.
 */

export interface FloatStyle {
  id: string;
  name: string;
  /** Профиль корпуса сверху вниз: [y, полуширина] */
  body: [number, number][];
  /** Полосы краски на корпусе, сверху вниз */
  bands: { y0: number; y1: number; color: string }[];
  /** Тонкие металлические кольца на корпусе */
  rings?: number[];
  /** Антенна: от верха (top) до корпуса (base), полуширина, сегменты сверху вниз */
  antenna: { top: number; base: number; hw: number; bands: { y0: number; y1: number; color: string }[] };
  /** Киль под корпусом */
  keel?: { y0: number; y1: number };
  metal: string;
  /** Где крепится леска: ушко над антенной или кольцо под корпусом (ваглер) */
  attach: "top" | "bottom";
  /** Светлячок на кончике антенны */
  glow?: string;
  /** Перламутр поверх краски */
  pearl?: boolean;
  /** Лак: сила блика */
  gloss: number;
}

export const FLOATS: FloatStyle[] = [
  {
    // Классика: бальсовая «оливка», зелёный низ, белый пояс, красная шапка, короткая антенна
    id: "classic", name: "Классика",
    body: [[-9, 1.1], [-8, 2.6], [-5, 4.6], [-1, 5.6], [3, 5.5], [8, 4.2], [12, 2.4], [14.5, 1.0]],
    bands: [
      { y0: -10, y1: -2.2, color: "#e5432d" },
      { y0: -2.2, y1: -1.4, color: "#1b1d22" },
      { y0: -1.4, y1: 1.6, color: "#f4f1ea" },
      { y0: 1.6, y1: 16, color: "#3d5a36" }
    ],
    antenna: { top: -24, base: -9, hw: 0.75, bands: [
      { y0: -24, y1: -17, color: "#ff3d2e" }, { y0: -17, y1: -15.8, color: "#1b1d22" }, { y0: -15.8, y1: -9, color: "#f4f1ea" }
    ] },
    keel: { y0: 14.5, y1: 24 },
    metal: "#c8a25a", attach: "top", gloss: 0.75
  },
  {
    // Спорт: ваглер с тонкой длинной антенной из флуоресцентных сегментов и тёмным карбоновым корпусом
    id: "sport", name: "Спорт",
    body: [[-4, 0.9], [-1, 1.6], [6, 2.6], [14, 3.7], [20, 3.4], [24.5, 1.8], [26.5, 0.9]],
    bands: [
      { y0: -5, y1: 3, color: "#ff8a1d" },
      { y0: 3, y1: 30, color: "#1e2429" }
    ],
    rings: [3, 10, 23.5],
    antenna: { top: -32, base: -4, hw: 0.6, bands: [
      { y0: -32, y1: -25, color: "#c6ff2e" }, { y0: -25, y1: -24, color: "#15171b" },
      { y0: -24, y1: -16, color: "#ffe14a" }, { y0: -16, y1: -15, color: "#15171b" },
      { y0: -15, y1: -4, color: "#ff6a1d" }
    ] },
    metal: "#d9b25a", attach: "bottom", gloss: 0.4
  },
  {
    // Жемчужный: перламутровая «капля» с золотыми ободками и светлячком на кончике
    id: "pearl", name: "Жемчужный",
    body: [[-10, 1.0], [-8.5, 2.4], [-5, 4.0], [0, 5.3], [4, 5.6], [8, 4.6], [12.5, 2.4], [15, 1.0]],
    bands: [
      { y0: -11, y1: 16, color: "#f6f1ea" }
    ],
    rings: [-8.6, -1.2, 12.6],
    antenna: { top: -27, base: -10, hw: 0.8, bands: [
      { y0: -27, y1: -20, color: "#ff2f6d" }, { y0: -20, y1: -19.2, color: "#d9b25a" }, { y0: -19.2, y1: -10, color: "#8e1d4a" }
    ] },
    keel: { y0: 15, y1: 23 },
    metal: "#d9b25a", attach: "top", glow: "#ff5c8a", pearl: true, gloss: 0.9
  }
];

export const FLOAT_BY_ID = Object.fromEntries(FLOATS.map((f) => [f.id, f])) as Record<string, FloatStyle>;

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

/** Полуширина корпуса на высоте y (линейно между точками профиля) */
function halfWidth(st: FloatStyle, y: number): number {
  const p = st.body;
  if (y <= p[0]![0] || y >= p[p.length - 1]![0]) return 0;
  for (let i = 1; i < p.length; i++) {
    const [y1, w1] = p[i]!, [y0, w0] = p[i - 1]!;
    if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

function bodyPath(ctx: CanvasRenderingContext2D, st: FloatStyle) {
  const p = st.body;
  ctx.beginPath();
  ctx.moveTo(0, p[0]![0]);
  // правый край сглаженной кривой через середины отрезков, потом левый зеркально
  const side = (sgn: number, pts: [number, number][]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [y0, w0] = pts[i]!, [y1, w1] = pts[i + 1]!;
      ctx.quadraticCurveTo(sgn * w0, y0, sgn * (w0 + w1) / 2, (y0 + y1) / 2);
    }
    const last = pts[pts.length - 1]!;
    ctx.lineTo(sgn * last[1] * 0.4, last[0]);
  };
  side(1, p);
  ctx.lineTo(0, p[p.length - 1]![0] + 0.4);
  side(-1, [...p].reverse());
  ctx.closePath();
}

/** Объём цилиндра: тень по краям, блик слева */
function shade(ctx: CanvasRenderingContext2D, hw: number, y0: number, y1: number, gloss: number) {
  const g = ctx.createLinearGradient(-hw, 0, hw, 0);
  g.addColorStop(0, "rgba(0,0,0,.45)"); g.addColorStop(0.18, "rgba(0,0,0,.05)");
  g.addColorStop(0.3, `rgba(255,255,255,${0.42 * gloss})`); g.addColorStop(0.42, "rgba(255,255,255,0)");
  g.addColorStop(0.7, "rgba(0,0,0,.08)"); g.addColorStop(1, "rgba(0,0,0,.6)");
  ctx.fillStyle = g; ctx.fillRect(-hw, y0, hw * 2, y1 - y0);
}

/** Сам поплавок в своих единицах, без воды */
function drawFloatShape(ctx: CanvasRenderingContext2D, st: FloatStyle, time: number) {
  const top = st.body[0]![0], bot = st.body[st.body.length - 1]![0];
  const maxW = Math.max(...st.body.map((b) => b[1]));

  // киль: латунная проволока с колечком
  if (st.keel) {
    ctx.strokeStyle = tone(st.metal, -0.2); ctx.lineWidth = 0.7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, st.keel.y0); ctx.lineTo(0, st.keel.y1 - 1.2); ctx.stroke();
    ctx.strokeStyle = st.metal; ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.ellipse(0, st.keel.y1, 0.8, 1.1, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (st.attach === "bottom") {
    // ваглер: латунный адаптер и кольцо под корпусом
    ctx.fillStyle = st.metal; ctx.fillRect(-0.7, bot - 0.5, 1.4, 1.6);
    ctx.strokeStyle = st.metal; ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.ellipse(0, bot + 2.2, 0.9, 1.1, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // антенна
  const a = st.antenna;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-a.hw, a.base + 0.5); ctx.lineTo(-a.hw, a.top + a.hw); ctx.arc(0, a.top + a.hw, a.hw, Math.PI, 0); ctx.lineTo(a.hw, a.base + 0.5); ctx.closePath();
  ctx.clip();
  for (const b of a.bands) { ctx.fillStyle = b.color; ctx.fillRect(-a.hw, b.y0, a.hw * 2, b.y1 - b.y0); }
  shade(ctx, a.hw, a.top, a.base + 0.5, st.gloss);
  ctx.restore();

  // корпус
  ctx.save();
  bodyPath(ctx, st);
  ctx.clip();
  for (const b of st.bands) { ctx.fillStyle = b.color; ctx.fillRect(-maxW - 1, b.y0, maxW * 2 + 2, b.y1 - b.y0); }
  if (st.pearl) {
    // перламутр: мягкие цветные переливы по диагонали, медленно плывут
    const cols = ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc", "#d4fff0"];
    const shift = (time * 2.2) % 30;
    for (let i = -2; i < 8; i++) {
      const y = top + i * 6 + shift * 0.2;
      const g = ctx.createLinearGradient(-maxW, y - 4, maxW, y + 4);
      const c = cols[(i + 10) % cols.length]!;
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.5, rgba(c, 0.9)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(-maxW - 1, y - 6, maxW * 2 + 2, 12);
    }
  }
  if (st.id === "sport") {
    // карбон: тонкая косая сетка на тёмной части
    ctx.strokeStyle = "rgba(255,255,255,.09)"; ctx.lineWidth = 0.25;
    for (let y = 3; y < bot + 4; y += 0.9) {
      ctx.beginPath(); ctx.moveTo(-maxW, y); ctx.lineTo(maxW, y + 2.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(maxW, y); ctx.lineTo(-maxW, y + 2.2); ctx.stroke();
    }
  }
  // объём: общий поперечный градиент и тень по контуру (внутренняя), она повторяет форму корпуса
  shade(ctx, maxW, top - 1, bot + 1, st.gloss);
  bodyPath(ctx, st);
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = maxW * 0.55; ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = maxW * 0.25; ctx.stroke();
  // лаковый блик: узкий вытянутый
  const hy = st.body.reduce((m, b) => (b[1] > m[1] ? b : m))[0];
  const hg = ctx.createRadialGradient(-maxW * 0.38, hy - 2, 0, -maxW * 0.38, hy - 2, maxW * 0.9);
  hg.addColorStop(0, `rgba(255,255,255,${0.85 * st.gloss})`); hg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(-maxW * 0.38, hy - 2, maxW * 0.22, maxW * 1.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // металлические кольца на корпусе
  for (const ry of st.rings ?? []) {
    const hw = halfWidth(st, ry) + 0.15;
    const g = ctx.createLinearGradient(-hw, 0, hw, 0);
    g.addColorStop(0, tone(st.metal, -0.5)); g.addColorStop(0.3, tone(st.metal, 0.55)); g.addColorStop(0.55, st.metal); g.addColorStop(1, tone(st.metal, -0.6));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, ry, hw, 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  // тонкий контур, чтобы поплавок читался на любом фоне
  bodyPath(ctx, st);
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.3; ctx.stroke();

  // ушко на верхушке
  if (st.attach === "top") {
    ctx.strokeStyle = st.metal; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.ellipse(0, a.top - 1.3, 0.75, 1.0, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

/**
 * Рисует поплавок на воде. (x, waterY) это ватерлиния, sink насколько он утоплен (единиц), s пикселей в единице.
 * Возвращает точку крепления лески в пикселях экрана.
 */
export function drawFloat(ctx: CanvasRenderingContext2D, st: FloatStyle, x: number, waterY: number, s: number, sink: number, time: number, tilt = 0, inAir = false): { x: number; y: number } {
  const a = st.antenna;
  if (inAir) {
    // в полёте при забросе: просто поплавок, без воды; (x, waterY) это его ватерлиния
    ctx.save(); ctx.translate(x, waterY); ctx.rotate(tilt); ctx.scale(s, s); drawFloatShape(ctx, st, time); ctx.restore();
    const ty = (st.attach === "top" ? a.top - 2.3 : st.body[st.body.length - 1]![0] + 2.2) * s;
    return { x: x - Math.sin(tilt) * ty, y: waterY + ty * Math.cos(tilt) };
  }
  const wl = -sink; // ватерлиния в единицах поплавка: утонул глубже, вода выше по корпусу
  const W = Math.max(...st.body.map((b) => b[1])) + 2;

  const frame = () => { ctx.translate(x, waterY); ctx.rotate(tilt); ctx.scale(s, s); ctx.translate(0, sink); };

  // отражение надводной части: перевёрнутое, сплющенное, дрожит
  ctx.save();
  ctx.beginPath(); ctx.rect(x - W * s * 2, waterY, W * s * 4, (-a.top + 4) * s * 0.7); ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.translate(x + Math.sin(time * 3) * 0.6, waterY); ctx.scale(s * (1 + Math.sin(time * 5) * 0.04), -s * 0.62); ctx.translate(0, sink);
  ctx.beginPath(); ctx.rect(-W * 2, a.top - 4, W * 4, wl - a.top + 4); ctx.clip();
  drawFloatShape(ctx, st, time);
  ctx.restore();

  // подводная часть: бледная, чуть перекошена волной (преломление)
  ctx.save();
  ctx.beginPath(); ctx.rect(x - W * s * 3, waterY, W * s * 6, 60 * s); ctx.clip();
  ctx.globalAlpha = 0.38;
  ctx.translate(x, waterY); ctx.transform(1, 0, Math.sin(time * 2.4) * 0.06, 1, 0, 0); ctx.translate(-x, -waterY);
  frame();
  drawFloatShape(ctx, st, time);
  ctx.restore();
  // надводная часть
  ctx.save();
  ctx.beginPath(); ctx.rect(x - W * s * 3, waterY - 60 * s, W * s * 6, 60 * s + 0.4); ctx.clip();
  frame();
  drawFloatShape(ctx, st, time);
  ctx.restore();

  // светлячок: мягкое свечение на кончике, пульсирует
  if (st.glow) {
    const gy = waterY + (a.top + 2 + sink) * s;
    const pr = (3.2 + Math.sin(time * 3) * 0.6) * s;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, gy, 0, x, gy, pr * 2.2);
    g.addColorStop(0, rgba(st.glow, 0.75)); g.addColorStop(0.35, rgba(st.glow, 0.28)); g.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, gy, pr * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x, gy - 0.3 * s, 0.35 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // мениск: светлая кромка воды вокруг корпуса и тень под ней
  const hw = Math.max(a.hw, halfWidth(st, wl)) * s;
  ctx.fillStyle = "rgba(10,30,40,.22)";
  ctx.beginPath(); ctx.ellipse(x, waterY + 0.6 * s, hw * 1.9, hw * 0.45 + 0.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = Math.max(0.8, 0.35 * s);
  ctx.beginPath(); ctx.ellipse(x, waterY, hw * 1.45, hw * 0.35 + 0.4, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  ctx.beginPath(); ctx.ellipse(x, waterY, hw * 1.45, hw * 0.35 + 0.4, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();

  if (st.attach === "top") { const ty = (a.top - 2.3 + sink) * s; return { x: x - Math.sin(tilt) * ty, y: waterY + ty * Math.cos(tilt) }; }
  // ваглер: леска уходит в воду рядом с корпусом
  return { x: x + hw * 0.6, y: waterY + 0.3 * s };
}
