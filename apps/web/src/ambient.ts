/**
 * Живой фон локации: лёгкие слои поверх статичной картинки (вода, блики, светлячки, снег, птицы, огни).
 * Всё считается от времени, без состояния и без лишних файлов: картинка та же, рисуем поверх неё кодом.
 * Координаты задаются в долях картинки локации (u слева направо, v сверху вниз), поэтому эффекты
 * остаются на своих местах при любой обрезке экрана.
 */
import { animationsOn } from "./settings";

/** Прямоугольник в долях картинки: [u0, v0, u1, v1] */
type R = [number, number, number, number];
/** Точка в долях картинки: [u, v] */
type P = [number, number];

export type Fx =
  /** Рябь отражений: вода под горизонтом колышется (перерисовываем полоски самой картинки со сдвигом) */
  | { k: "water"; r: R; amp?: number; speed?: number }
  /** Листва, камыш, трава на ветру. Двигается только то, что внутри poly (стволы и дома не обводим).
   *  reed: низ стоит, верх гнётся; hang: висит сверху (ивы, лианы); leaf: листва мелко трепещет */
  | { k: "sway"; poly: P[]; mode?: "reed" | "hang" | "leaf"; amp?: number; speed?: number }
  /** Солнечные искры на воде */
  | { k: "glints"; r: R; n: number; color?: string; size?: number }
  /** Светлячки, искры, пыльца: светящиеся точки, плавают и мерцают; rise > 0 поднимаются вверх */
  | { k: "motes"; r: R; n: number; color: string; size?: number; rise?: number; blink?: number }
  /** Снег (или пепел, если задать цвет) по всему экрану */
  | { k: "snow"; n: number; size?: number; wind?: number; speed?: number; color?: string }
  /** Дождь косыми штрихами по всему экрану */
  | { k: "rain"; n: number; slant?: number; alpha?: number }
  /** Лёгкие облака медленно плывут в одну сторону через область неба r (цвет берётся с картинки) */
  | { k: "clouds"; r: R; n?: number; alpha?: number; speed?: number; color?: string }
  /** Молния раз в every секунд (с разбросом): ветвистый разряд и вспышка неба */
  | { k: "lightning"; r: R; every: number; color?: string; flash?: number; width?: number }
  /** Вращающийся луч маяка */
  | { k: "beam"; at: [number, number]; len: number; color?: string; speed?: number; alpha?: number }
  /** Мерцающие звёзды */
  | { k: "stars"; r: R; n: number }
  /** Свечение в точке: огонь (flicker) или ровная пульсация */
  | { k: "glow"; at: [number, number]; size: number; color: string; alpha?: number; flicker?: boolean; pulse?: number }
  /** Стайка птиц пролетает раз в every секунд */
  | { k: "birds"; r: R; every: number; n: number; color?: string; size?: number }
  /** Струи водопада */
  | { k: "fall"; r: R; n: number; color?: string; speed?: number }
  /** Туман: мягкие пятна медленно плывут вдоль полосы */
  | { k: "mist"; r: R; n: number; color: string; alpha?: number; speed?: number }
  /** Световые столбы (лучи солнца, занавесы сияния) */
  | { k: "rays"; r: R; n: number; colors: string[]; alpha?: number; width?: number; tilt?: number; speed?: number }
  /** Круги на воде: где-то плеснула рыба */
  | { k: "rings"; r: R; every: number; color?: string }
  /** Дым из трубы: поднимается, расплывается и тает */
  | { k: "smoke"; at: [number, number]; n?: number; color?: string; size?: number }
  /** Летящие листья или лепестки */
  | { k: "leaves"; r: R; n: number; colors: string[]; size?: number }
  /** Падающая звезда раз в every секунд */
  | { k: "meteor"; r: R; every: number };

export interface Rect { x: number; y: number; bw: number; bh: number }

const hash = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Мягкое пятно света нужного цвета: рисуем один раз, потом только копируем */
const sprites = new Map<string, HTMLCanvasElement>();
function dot(color: string): HTMLCanvasElement {
  let c = sprites.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color);
  gr.addColorStop(0.25, color);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  // Яркое ядро и мягкий ореол: сначала ореол полупрозрачным, ядро поверх
  g.globalAlpha = 0.55; g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const core = g.createRadialGradient(32, 32, 0, 32, 32, 9);
  core.addColorStop(0, "#fff"); core.addColorStop(1, "rgba(255,255,255,0)");
  g.globalAlpha = 0.9; g.fillStyle = core; g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}
/** Размытое пятно без ядра (для тумана и ореолов) */
function blob(color: string): HTMLCanvasElement {
  const key = "blob:" + color;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = 128; c.height = 64;
  const g = c.getContext("2d")!;
  g.translate(64, 32); g.scale(2, 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 32);
  gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
  sprites.set(key, c);
  return c;
}

/** Цвет облаков, снятый с картинки, для каждого эффекта */
const cloudColors = new WeakMap<Fx, string>();
/** Пушистое облако из нескольких мягких пятен; variant: одна из трёх форм */
function cloudSprite(color: string, variant: number): HTMLCanvasElement {
  const key = `cloud:${color}:${variant}`;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = 256; c.height = 96;
  const g = c.getContext("2d")!;
  for (let j = 0; j < 7; j++) {
    const x = 40 + 176 * hash(variant * 7 + j, 141), y = 52 + 14 * (hash(variant * 7 + j, 142) - 0.5);
    const r = 26 + 22 * hash(variant * 7 + j, 143);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = 0.7; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  sprites.set(key, c);
  return c;
}

let reduced: boolean | null = null;
/** Живой фон не рисуем, если он выключен в профиле или в системе включено «уменьшить движение» */
export function ambientOff(): boolean {
  if (reduced === null) reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return reduced || !animationsOn();
}

/**
 * Рисует живые слои. img и rect: картинка фона и где она лежит на экране (как в drawBg).
 * alpha: проявление вместе с фоном. W, H: размер сцены в css-пикселях.
 */
export function drawAmbient(ctx: CanvasRenderingContext2D, fx: Fx[], img: HTMLImageElement, rect: Rect, W: number, H: number, t: number, alpha: number, water?: { poly: P[][]; cut?: P[][] }) {
  const X = (u: number) => rect.x + u * rect.bw;
  const Y = (v: number) => rect.y + v * rect.bh;
  // Рябь, блики и круги только внутри воды: берега, камни, коряги и постройки стоят на месте
  let waterPath: Path2D | null = null;
  if (water) {
    waterPath = new Path2D();
    for (const poly of [...water.poly, ...(water.cut ?? [])]) {
      poly.forEach(([u, v], i) => i ? waterPath!.lineTo(X(u), Y(v)) : waterPath!.moveTo(X(u), Y(v)));
      waterPath.closePath();
    }
  }
  /** Единица размера: 1 на экране шириной 390 */
  const px = Math.min(1.6, Math.max(0.8, W / 390));
  const k = rect.bh / img.height;
  ctx.save();
  // Молнии рисуем последними: иначе рябь воды перерисовывает картинку поверх вспышки и низ экрана остаётся тёмным
  const ordered = fx.some((e) => e.k === "lightning") ? [...fx.filter((e) => e.k !== "lightning"), ...fx.filter((e) => e.k === "lightning")] : fx;
  for (const e of ordered) {
    const clip = waterPath && (e.k === "water" || e.k === "glints" || e.k === "rings");
    if (clip) { ctx.save(); ctx.clip(waterPath!, "evenodd"); }
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "source-over";
    switch (e.k) {
      case "water": {
        // Перерисовываем воду тонкими полосками со сдвигом по синусу. Волны у горизонта мельче и чаще.
        const top = Math.max(0, Y(e.r[1])), bot = Math.min(H, Y(e.r[3]));
        const sx = e.r[0] * img.width, sw = (e.r[2] - e.r[0]) * img.width;
        const amp = (e.amp ?? 2) * px, sp = e.speed ?? 1;
        const step = 2;
        for (let y = top; y < bot; y += step) {
          const d = (y - top) / Math.max(1, bot - top);
          // Длина волны не короче ~25 px даже у горизонта: иначе соседние полоски сдвигаются
          // в разные стороны и отражения дрожат. Волны плавные и медленные, у горизонта почти неподвижны.
          const ph = 9 * Math.log(1 + (y - top) / 36);
          const a = amp * 0.8 * (0.15 + 0.85 * d);
          const dx = a * Math.sin(ph - t * 0.9 * sp) + a * 0.45 * Math.sin(ph * 0.43 + t * 0.6 * sp + 1.3);
          const dy = a * 0.2 * Math.sin(ph * 0.7 - t * 0.7 * sp);
          const sy = (y - rect.y + dy) / k;
          ctx.drawImage(img, sx, Math.max(0, sy), sw, step / k + 1, X(e.r[0]) + dx, y, (e.r[2] - e.r[0]) * rect.bw, step + 0.5);
        }
        break;
      }
      case "rain": {
        const sl = e.slant ?? 0.25;
        ctx.strokeStyle = "rgba(205,220,235,1)"; ctx.lineWidth = 1 * px; ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < e.n; i++) {
          const z = 0.4 + 0.6 * hash(i, 111);
          const len = (10 + 14 * z) * px;
          const y = ((t * (700 + 500 * z) + hash(i, 112) * (H + 40)) % (H + 40)) - 20;
          const x = (((hash(i, 113) * (W + 60) + y * sl) % (W + 60)) + W + 60) % (W + 60) - 30;
          ctx.moveTo(x, y); ctx.lineTo(x - len * sl, y - len);
        }
        ctx.globalAlpha = alpha * (e.alpha ?? 0.3);
        ctx.stroke();
        break;
      }
      case "clouds": {
        let col = e.color ?? cloudColors.get(e);
        if (!col) {
          // Средний цвет неба в области, высветленный: облака того же оттенка, что и картинка
          const c1 = document.createElement("canvas"); c1.width = c1.height = 1;
          const g1 = c1.getContext("2d", { willReadFrequently: true })!;
          g1.drawImage(img, e.r[0] * img.width, e.r[1] * img.height, (e.r[2] - e.r[0]) * img.width, (e.r[3] - e.r[1]) * img.height, 0, 0, 1, 1);
          let d = [255, 255, 255];
          try { d = Array.from(g1.getImageData(0, 0, 1, 1).data.slice(0, 3)); } catch { /* картинка с другого домена */ }
          col = `rgba(${d.map((x) => Math.round(x + (255 - x) * 0.55)).join(",")},1)`;
          cloudColors.set(e, col);
        }
        const n = e.n ?? 3;
        const uw = e.r[2] - e.r[0];
        const hh = (e.r[3] - e.r[1]) * rect.bh;
        for (let i = 0; i < n; i++) {
          const ww = uw * (0.45 + 0.35 * hash(i, 131)); // ширина облака в долях картинки
          const span = uw + ww;
          const p = (hash(i, 132) * span + t * 0.006 * (e.speed ?? 1) * (0.7 + 0.6 * hash(i, 133))) % span;
          const u = e.r[0] - ww + p; // левый край облака
          const v = e.r[1] + (e.r[3] - e.r[1]) * (0.25 + 0.5 * hash(i, 134));
          // Проявляется, входя в область, и тает, выходя из неё
          const edge = Math.min(p / ww, (span - p) / ww, 1);
          const a = (e.alpha ?? 0.26) * edge * edge * (3 - 2 * edge);
          if (a < 0.01) continue;
          ctx.globalAlpha = alpha * a;
          const w = ww * rect.bw, h = Math.min(hh * 0.7, w * 0.35);
          ctx.drawImage(cloudSprite(col, i % 3), X(u), Y(v) - h / 2, w, h);
        }
        break;
      }
      case "lightning": {
        // Разряды идут неровно: следующий через every*(0.6..1.4)
        const cyc = Math.floor(t / e.every);
        const start = cyc * e.every + e.every * 0.4 * hash(cyc, 121);
        const f = (t - start) / 0.7;
        if (f < 0 || f >= 1) break;
        // Мигание: вспышка, провал, вторая вспышка и затухание
        const fl = f < 0.08 ? 1 : f < 0.16 ? 0.15 : f < 0.3 ? 0.9 : Math.max(0, 1 - (f - 0.3) / 0.7) * 0.7;
        ctx.globalCompositeOperation = "lighter";
        if (e.flash !== 0) {
          // Вспышка на весь экран, плавно слабее к низу (вода отражает меньше неба)
          ctx.globalAlpha = alpha * (e.flash ?? 0.22) * fl;
          const fg = ctx.createLinearGradient(0, 0, 0, H);
          const fc = e.color ?? "rgba(200,215,255,1)";
          fg.addColorStop(0, fc); fg.addColorStop(1, fc.replace(/,\s*1\)$/, ",0.55)"));
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, W, H);
        }
        const col = e.color ?? "rgba(225,235,255,1)";
        const segs = 12;
        const pts: [number, number][] = [];
        let u = e.r[0] + (e.r[2] - e.r[0]) * hash(cyc, 122);
        for (let i = 0; i <= segs; i++) {
          const v = e.r[1] + (e.r[3] - e.r[1]) * (i / segs);
          pts.push([X(u), Y(v)]);
          u += (hash(cyc * 31 + i, 123) - 0.5) * 0.07;
        }
        const wd = (e.width ?? 1) * px;
        const stroke = (p: [number, number][], lw: number, a: number) => {
          ctx.globalAlpha = alpha * a * fl; ctx.lineWidth = lw;
          ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        };
        ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineJoin = "round";
        // Ветки отходят от середины разряда
        const branches: [number, number][][] = [];
        for (let b = 0; b < 2; b++) {
          const at = 3 + Math.floor(hash(cyc, 124 + b) * 5);
          const br: [number, number][] = [pts[at]!];
          let [bx, by] = pts[at]!;
          const dir = hash(cyc, 126 + b) > 0.5 ? 1 : -1;
          for (let i = 0; i < 4; i++) { bx += dir * rect.bw * (0.02 + 0.03 * hash(cyc + i, 127 + b)); by += rect.bh * (e.r[3] - e.r[1]) / segs * 0.9; br.push([bx, by]); }
          branches.push(br);
        }
        stroke(pts, 7 * wd, 0.18); branches.forEach((b) => stroke(b, 5 * wd, 0.12));
        ctx.strokeStyle = "#fff";
        stroke(pts, 1.8 * wd, 1); branches.forEach((b) => stroke(b, 1.1 * wd, 0.8));
        break;
      }
      case "beam": {
        const a = t * (e.speed ?? 0.9);
        const dir = Math.cos(a), toward = Math.sin(a);
        const lx = X(e.at[0]), ly = Y(e.at[1]);
        const L = e.len * rect.bw;
        ctx.globalCompositeOperation = "lighter";
        const col = e.color ?? "rgba(255,240,190,1)";
        if (Math.abs(dir) > 0.05) {
          const ex = lx + dir * L, spread = L * 0.09 * (0.5 + 0.5 * Math.abs(dir));
          const g = ctx.createLinearGradient(lx, ly, ex, ly);
          g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = alpha * (e.alpha ?? 0.35) * (0.35 + 0.65 * Math.abs(dir));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(lx, ly - 2); ctx.lineTo(ex, ly - spread); ctx.lineTo(ex, ly + spread); ctx.lineTo(lx, ly + 2); ctx.closePath(); ctx.fill();
        }
        // Когда луч смотрит на нас, маяк вспыхивает
        const s = rect.bw * 0.05 * (1 + 2.5 * Math.max(0, toward) ** 4);
        ctx.globalAlpha = alpha * (0.5 + 0.5 * Math.max(0, toward));
        ctx.drawImage(dot(col), lx - s, ly - s, s * 2, s * 2);
        break;
      }
      case "sway": {
        const us = e.poly.map((q) => q[0]), vs = e.poly.map((q) => q[1]);
        const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
        const top = Math.max(0, Y(v0)), bot = Math.min(H, Y(v1));
        if (bot <= top) break;
        const path = new Path2D();
        e.poly.forEach(([u, v], i) => i ? path.lineTo(X(u), Y(v)) : path.moveTo(X(u), Y(v)));
        path.closePath();
        ctx.save(); ctx.clip(path);
        const amp = (e.amp ?? 1.5) * px, sp = e.speed ?? 1, mode = e.mode ?? "leaf";
        const sx = u0 * img.width, sw = (u1 - u0) * img.width;
        const gust = 0.65 + 0.35 * Math.sin(t * 0.37 * sp);
        const step = 2;
        for (let y = top; y < bot; y += step) {
          const f = (y - Y(v0)) / Math.max(1, Y(v1) - Y(v0));
          let dx: number;
          if (mode === "leaf") dx = amp * gust * (Math.sin(t * 1.9 * sp + y * 0.11) * 0.6 + Math.sin(t * 1.1 * sp + y * 0.037) * 0.4);
          else { const h = mode === "reed" ? 1 - f : f; dx = amp * h * h * gust * Math.sin(t * 1.3 * sp + h * 1.2); }
          ctx.drawImage(img, sx, (y - rect.y) / k, sw, step / k + 1, X(u0) + dx, y, (u1 - u0) * rect.bw, step + 0.5);
        }
        ctx.restore();
        break;
      }
      case "glints": {
        ctx.globalCompositeOperation = "lighter";
        const sz = (e.size ?? 1) * px;
        const sp = dot(e.color ?? "#fff6dc");
        for (let i = 0; i < e.n; i++) {
          const per = 1.2 + hash(i, 1) * 1.8;
          const tt = t / per + hash(i, 2);
          const cyc = Math.floor(tt), f = tt - cyc;
          const u = e.r[0] + (e.r[2] - e.r[0]) * hash(i, cyc + 3);
          // Больше искр ближе к горизонту, как на настоящей солнечной дорожке
          const vv = Math.pow(hash(i * 3, cyc + 7), 1.6);
          const v = e.r[1] + (e.r[3] - e.r[1]) * vv;
          const a = Math.pow(Math.sin(Math.PI * f), 3);
          const s = sz * (3 + 5 * vv) * a;
          if (s < 0.3) continue;
          ctx.globalAlpha = alpha * a * 0.75;
          const x = X(u), y = Y(v);
          ctx.drawImage(sp, x - s * 2, y - s, s * 4, s * 2);
          // Крестик-звёздочка у самых ярких
          if (a > 0.7 && hash(i, cyc) > 0.85) {
            ctx.strokeStyle = e.color ?? "#fff6dc"; ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(x - s * 1.6, y); ctx.lineTo(x + s * 1.6, y); ctx.moveTo(x, y - s * 0.9); ctx.lineTo(x, y + s * 0.9); ctx.stroke();
          }
        }
        break;
      }
      case "motes": {
        ctx.globalCompositeOperation = "lighter";
        const sp = dot(e.color);
        const sz = (e.size ?? 1) * px;
        const rise = e.rise ?? 0;
        for (let i = 0; i < e.n; i++) {
          const h1 = hash(i, 11), h2 = hash(i, 12), h3 = hash(i, 13);
          let v: number;
          if (rise > 0) {
            // Поднимается снизу области вверх и гаснет
            const life = (t * rise * (0.6 + h3 * 0.8) / (e.r[3] - e.r[1]) + h2) % 1;
            v = e.r[3] - (e.r[3] - e.r[1]) * life;
            const u = e.r[0] + (e.r[2] - e.r[0]) * h1 + 0.015 * Math.sin(t * (0.9 + h3) + i);
            const a = Math.sin(Math.PI * life) * (0.6 + 0.4 * Math.sin(t * 7 * (e.blink ?? 1) + i * 3));
            const s = sz * (4 + 5 * h3);
            ctx.globalAlpha = alpha * Math.max(0, a);
            ctx.drawImage(sp, X(u) - s, Y(v) - s, s * 2, s * 2);
          } else {
            // Блуждает вокруг своей точки и мягко загорается/гаснет
            const u = e.r[0] + (e.r[2] - e.r[0]) * (h1 + 0.06 * Math.sin(t * (0.21 + h3 * 0.2) + i) + 0.03 * Math.sin(t * 0.7 + i * 2));
            v = e.r[1] + (e.r[3] - e.r[1]) * (h2 + 0.08 * Math.sin(t * (0.17 + h1 * 0.2) + i * 5) + 0.03 * Math.cos(t * 0.9 + i));
            const b = 0.5 + 0.5 * Math.sin(t * (0.8 + h3 * 1.2) * (e.blink ?? 1) + i * 7);
            const a = Math.pow(b, 2.2);
            const s = sz * (4 + 4 * h3);
            ctx.globalAlpha = alpha * a;
            ctx.drawImage(sp, X(u) - s, Y(v) - s, s * 2, s * 2);
          }
        }
        break;
      }
      case "snow": {
        ctx.fillStyle = e.color ?? "#fff";
        const sz = (e.size ?? 1) * px, wind = e.wind ?? 0.3, speed = e.speed ?? 1;
        for (let i = 0; i < e.n; i++) {
          const z = 0.35 + 0.65 * hash(i, 21); // глубина: ближние крупнее и быстрее
          const vy = (18 + 28 * z) * speed;
          const y = ((t * vy + hash(i, 22) * (H + 20)) % (H + 20)) - 10;
          const x0 = hash(i, 23) * (W + 40) + t * vy * wind + 8 * Math.sin(t * (0.6 + z) + i);
          const x = ((x0 % (W + 40)) + W + 40) % (W + 40) - 20;
          ctx.globalAlpha = alpha * (0.35 + 0.55 * z);
          ctx.beginPath(); ctx.arc(x, y, sz * (0.6 + 1.6 * z), 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case "stars": {
        ctx.globalCompositeOperation = "lighter";
        const sp = dot("#cfe4ff");
        for (let i = 0; i < e.n; i++) {
          const u = e.r[0] + (e.r[2] - e.r[0]) * hash(i, 31), v = e.r[1] + (e.r[3] - e.r[1]) * hash(i, 32);
          const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + 2.2 * hash(i, 33)) + i * 9);
          const s = px * (1.5 + 2.5 * hash(i, 34)) * (0.6 + 0.4 * tw);
          ctx.globalAlpha = alpha * Math.pow(tw, 1.5) * 0.9;
          ctx.drawImage(sp, X(u) - s, Y(v) - s, s * 2, s * 2);
        }
        break;
      }
      case "glow": {
        ctx.globalCompositeOperation = "lighter";
        let f: number;
        if (e.flicker) f = 0.78 + 0.12 * Math.sin(t * 9.1 + e.at[0] * 40) + 0.07 * Math.sin(t * 23.7 + e.at[1] * 50) + 0.05 * Math.sin(t * 3.3);
        else f = 0.65 + 0.35 * Math.sin(t * (e.pulse ?? 1) + e.at[0] * 10);
        const s = e.size * rect.bw * (0.92 + 0.08 * f);
        ctx.globalAlpha = alpha * (e.alpha ?? 0.6) * f;
        ctx.drawImage(blob(e.color), X(e.at[0]) - s, Y(e.at[1]) - s / 2, s * 2, s);
        break;
      }
      case "birds": {
        const dur = Math.min(e.every, 14);
        const cyc = Math.floor(t / e.every), f = (t - cyc * e.every) / dur;
        if (f >= 1) break;
        const dir = hash(cyc, 41) > 0.5 ? 1 : -1;
        const v0 = e.r[1] + (e.r[3] - e.r[1]) * hash(cyc, 42);
        const climb = (hash(cyc, 43) - 0.5) * 0.06;
        const sz = (e.size ?? 1) * px;
        ctx.strokeStyle = e.color ?? "rgba(40,36,40,.85)"; ctx.lineWidth = 1.3 * sz; ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (let i = 0; i < e.n; i++) {
          const lag = i * 0.025 + hash(i, cyc) * 0.02;
          const p = f - lag;
          if (p < 0) continue;
          const u = dir > 0 ? -0.08 + 1.16 * p : 1.08 - 1.16 * p;
          const row = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
          const x = X(u) - dir * Math.abs(row) * 10 * sz, y = Y(v0 + climb * p) + row * 6 * sz + Math.sin(t * 1.3 + i) * 2;
          const w = 5.5 * sz * (0.8 + 0.4 * hash(i, 44)), flap = Math.sin(t * 9 + i * 1.7);
          ctx.beginPath();
          ctx.moveTo(x - w, y - flap * w * 0.55);
          ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.2, x, y + 0.5);
          ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.2, x + w, y - flap * w * 0.55);
          ctx.stroke();
        }
        break;
      }
      case "fall": {
        ctx.globalCompositeOperation = "lighter";
        const x0 = X(e.r[0]), x1 = X(e.r[2]), y0 = Y(e.r[1]), y1 = Y(e.r[3]);
        const hh = y1 - y0, sp = e.speed ?? 1;
        ctx.strokeStyle = e.color ?? "rgba(230,250,255,1)"; ctx.lineCap = "round";
        for (let i = 0; i < e.n; i++) {
          const x = x0 + (x1 - x0) * hash(i, 51);
          const f = (t * sp * (0.5 + 0.4 * hash(i, 52)) + hash(i, 53)) % 1;
          const y = y0 + hh * f * f; // разгоняется вниз
          const len = hh * (0.08 + 0.1 * hash(i, 54)) * (0.4 + f);
          ctx.globalAlpha = alpha * 0.55 * Math.sin(Math.PI * f);
          ctx.lineWidth = px * (0.8 + 1.4 * hash(i, 55));
          ctx.beginPath(); ctx.moveTo(x, y - len); ctx.lineTo(x, y); ctx.stroke();
        }
        break;
      }
      case "mist": {
        const sp = blob(e.color);
        const hh = Y(e.r[3]) - Y(e.r[1]);
        for (let i = 0; i < e.n; i++) {
          const span = e.r[2] - e.r[0] + 0.6;
          const u = e.r[0] - 0.3 + ((hash(i, 61) * span + t * 0.006 * (e.speed ?? 1) * (0.5 + hash(i, 62))) % span);
          const v = e.r[1] + (e.r[3] - e.r[1]) * hash(i, 63);
          const w = rect.bw * (0.25 + 0.25 * hash(i, 64));
          ctx.globalAlpha = alpha * (e.alpha ?? 0.25) * (0.6 + 0.4 * Math.sin(t * 0.3 + i * 2));
          ctx.drawImage(sp, X(u) - w / 2, Y(v) - hh * 0.6, w, hh * 1.2);
        }
        break;
      }
      case "rays": {
        ctx.globalCompositeOperation = "lighter";
        const y0 = Y(e.r[1]), y1 = Y(e.r[3]);
        const tilt = (e.tilt ?? 0) * (y1 - y0);
        for (let i = 0; i < e.n; i++) {
          const col = e.colors[i % e.colors.length]!;
          const u = e.r[0] + (e.r[2] - e.r[0]) * ((hash(i, 71) + 0.03 * Math.sin(t * 0.13 * (e.speed ?? 1) + i * 2)) % 1);
          const w = rect.bw * (e.width ?? 0.03) * (0.5 + hash(i, 72));
          const a = Math.max(0, Math.sin(t * (0.25 + 0.3 * hash(i, 73)) * (e.speed ?? 1) + i * 4));
          if (a < 0.02) continue;
          const x = X(u);
          const g = ctx.createLinearGradient(0, y0, 0, y1);
          g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.45, col); g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = alpha * (e.alpha ?? 0.15) * a;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - w / 2 + tilt, y0); ctx.lineTo(x + w / 2 + tilt, y0);
          ctx.lineTo(x + w / 2, y1); ctx.lineTo(x - w / 2, y1); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case "rings": {
        // Каждые every секунд в случайном месте расходятся 2 круга
        const cyc = Math.floor(t / e.every), f = (t - cyc * e.every) / 3.2;
        if (f >= 1) break;
        const u = e.r[0] + (e.r[2] - e.r[0]) * hash(cyc, 81), vv = hash(cyc, 82);
        const v = e.r[1] + (e.r[3] - e.r[1]) * vv;
        const scale = px * (0.5 + 1.2 * vv); // ближе к нам крупнее
        ctx.strokeStyle = e.color ?? "rgba(255,255,255,.8)"; ctx.lineWidth = 1.1 * scale;
        for (let j = 0; j < 2; j++) {
          const q = f - j * 0.18;
          if (q <= 0) continue;
          const r = (4 + 34 * q) * scale;
          ctx.globalAlpha = alpha * 0.6 * (1 - q);
          ctx.beginPath(); ctx.ellipse(X(u), Y(v), r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
        }
        break;
      }
      case "smoke": {
        const sz = (e.size ?? 1) * rect.bw * 0.03;
        const sp = blob(e.color ?? "rgba(225,220,215,1)");
        const n = e.n ?? 7;
        for (let i = 0; i < n; i++) {
          const f = (t / 7 + i / n) % 1;
          const x = X(e.at[0]) + f * sz * 3 + Math.sin(t * 0.8 + i * 2) * sz * 0.4 * f;
          const y = Y(e.at[1]) - f * sz * 9;
          const w = sz * (0.8 + 2.5 * f);
          ctx.globalAlpha = alpha * 0.35 * Math.sin(Math.PI * Math.min(1, f * 1.3)) * (1 - f);
          ctx.drawImage(sp, x - w, y - w * 0.6, w * 2, w * 1.2);
        }
        break;
      }
      case "leaves": {
        const sz = (e.size ?? 1) * px;
        for (let i = 0; i < e.n; i++) {
          const per = 9 + 6 * hash(i, 101);
          const tt = t / per + hash(i, 102);
          const cyc = Math.floor(tt), f = tt - cyc;
          const u = e.r[0] + (e.r[2] - e.r[0]) * hash(i, cyc + 103) + f * 0.12 + 0.03 * Math.sin(t * 1.3 + i);
          const v = e.r[1] + (e.r[3] - e.r[1]) * f;
          const rot = t * (1.5 + hash(i, 104)) + i;
          ctx.globalAlpha = alpha * Math.min(1, Math.sin(Math.PI * f) * 2.5) * 0.9;
          ctx.fillStyle = e.colors[i % e.colors.length]!;
          ctx.save(); ctx.translate(X(u), Y(v)); ctx.rotate(rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(rot * 1.7)));
          ctx.beginPath(); ctx.ellipse(0, 0, 3.6 * sz, 1.7 * sz, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case "meteor": {
        const cyc = Math.floor(t / e.every), f = (t - cyc * e.every) / 0.9;
        if (f >= 1) break;
        const u0 = e.r[0] + (e.r[2] - e.r[0]) * hash(cyc, 91), v0 = e.r[1] + (e.r[3] - e.r[1]) * hash(cyc, 92) * 0.5;
        const dir = hash(cyc, 93) > 0.5 ? 1 : -1;
        const len = rect.bw * 0.22;
        const hx = X(u0) + dir * len * f * 1.4, hy = Y(v0) + len * 0.45 * f * 1.4;
        const g = ctx.createLinearGradient(hx - dir * len * 0.5, hy - len * 0.22, hx, hy);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,1)");
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * Math.sin(Math.PI * f);
        ctx.strokeStyle = g; ctx.lineWidth = 1.6 * px; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(hx - dir * len * 0.5, hy - len * 0.22); ctx.lineTo(hx, hy); ctx.stroke();
        break;
      }
    }
    if (clip) ctx.restore();
  }
  ctx.restore();
}

/** Где на картинке вода (полигоны в долях картинки) и что в ней не должно колыхаться (cut: камни, коряги, кувшинки) */
export const WATER: Record<string, { poly: P[][]; cut?: P[][] }> = {
  reed_pond: { poly: [[[0.2, 0.495], [1, 0.495], [1, 0.565], [0.92, 0.575], [0.88, 0.66], [0.86, 0.79], [0.7, 0.85], [0.4, 0.87], [0.25, 0.84], [0.22, 0.7], [0.24, 0.6], [0.22, 0.52]]] },
  alder_creek: { poly: [[[0.1, 0.645], [0.65, 0.64], [1, 0.665], [1, 0.9], [0, 0.9], [0, 0.7], [0.1, 0.68]]] },
  village_dam: { poly: [[[0, 0.5], [1, 0.5], [1, 0.72], [0.85, 0.75], [0.7, 0.8], [0.5, 0.82], [0.3, 0.85], [0, 0.86]]] },
  mill_pool: { poly: [[[0, 0.58], [0.2, 0.56], [0.9, 0.555], [1, 0.58], [1, 0.83], [0, 0.84]]] },
  mill_deep: { poly: [[[0, 0.47], [0.15, 0.455], [1, 0.45], [1, 1], [0, 1]]] },
  forest_lake: { poly: [[[0.3, 0.455], [0.85, 0.44], [0.88, 0.5], [0.85, 0.6], [1, 0.62], [1, 0.86], [0.6, 0.88], [0.3, 0.86], [0, 0.82], [0, 0.62], [0.18, 0.6], [0.2, 0.5]]] },
  fish_farm: { poly: [[[0, 0.47], [1, 0.47], [1, 0.91], [0, 0.91]]] },
  sand_spit: { poly: [[[0, 0.495], [0.15, 0.5], [0.25, 0.525], [0.5, 0.54], [0.8, 0.55], [1, 0.56], [1, 0.95], [0.6, 0.9], [0.3, 0.85], [0, 0.8]]] },
  oxbow: { poly: [[[0, 0.62], [0.3, 0.6], [0.7, 0.6], [1, 0.6], [1, 0.86], [0, 0.87]]], cut: [[[0, 0.685], [0.38, 0.69], [0.38, 0.715], [0, 0.725]]] },
  river_dam: { poly: [[[0, 0.5], [1, 0.5], [1, 0.86], [0.7, 0.9], [0.4, 0.93], [0, 0.95]]] },
  fairway: { poly: [[[0, 0.55], [1, 0.545], [1, 1], [0, 1]]] },
  drowned_forest: { poly: [[[0, 0.55], [1, 0.55], [1, 1], [0, 1]]], cut: [[[0.83, 0.56], [1, 0.56], [1, 0.62], [0.86, 0.61]]] },
  reed_delta: { poly: [[[0, 0.565], [1, 0.56], [1, 1], [0, 1]]] },
  merchant_wharf: { poly: [[[0, 0.585], [1, 0.585], [1, 0.94], [0, 0.94]]] },
  mountain_stream: { poly: [[[0, 0.6], [1, 0.6], [1, 0.92], [0.4, 0.92], [0, 0.86]]] },
  glacier_lake: { poly: [[[0, 0.565], [1, 0.565], [1, 0.82], [0.6, 0.85], [0, 0.87]]] },
  rapids_canyon: { poly: [[[0, 0.52], [1, 0.52], [1, 1], [0.75, 1], [0, 0.77]]] },
  taiga_river: { poly: [[[0, 0.56], [1, 0.56], [1, 0.86], [0, 0.86]]] },
  crater_lake: { poly: [[[0, 0.505], [1, 0.505], [1, 1], [0, 1]]] },
  stone_abbey: { poly: [[[0, 0.6], [1, 0.6], [1, 0.95], [0, 0.95]]] },
  coral_atoll: { poly: [[[0, 0.43], [1, 0.43], [1, 1], [0, 1]]] },
  aurora_hole: { poly: [[[0.05, 0.6], [0.95, 0.6], [0.98, 0.68], [0.9, 0.76], [0.75, 0.8], [0.5, 0.82], [0.25, 0.8], [0.1, 0.76], [0.03, 0.68]]] },
  jaguar_temple: { poly: [[[0, 0.5], [1, 0.5], [1, 1], [0, 1]]] },
  stone_cape: { poly: [[[0, 0.41], [0.3, 0.41], [0.55, 0.44], [0.75, 0.5], [1, 0.52], [1, 0.8], [0.9, 0.8], [0.75, 0.86], [0.5, 0.9], [0.3, 0.88], [0, 0.88]]], cut: [[[0.3, 0.415], [0.45, 0.42], [0.45, 0.45], [0.3, 0.45]]] },
  fishing_pier: { poly: [[[0, 0.61], [1, 0.61], [1, 0.94], [0, 0.94]]] },
  oyster_shoal: { poly: [[[0, 0.6], [1, 0.6], [1, 1], [0, 1]]] },
  lighthouse_reef: { poly: [[[0, 0.55], [1, 0.545], [1, 1], [0, 1]]] },
  north_fjord: { poly: [[[0, 0.58], [1, 0.58], [1, 1], [0, 1]]] },
  sunken_boat: { poly: [[[0, 0.64], [1, 0.64], [1, 1], [0, 1]]] },
  pearl_lagoon: { poly: [[[0, 0.42], [1, 0.42], [1, 0.97], [0, 0.97]]] },
  muddy_river: { poly: [[[0, 0.365], [1, 0.365], [1, 0.98], [0, 0.98]]] },
  flooded_jungle: { poly: [[[0, 0.62], [1, 0.62], [1, 0.92], [0, 0.92]]] },
  rainbow_falls: { poly: [[[0, 0.42], [1, 0.42], [1, 0.96], [0, 0.96]]] },
  black_lake: { poly: [[[0, 0.53], [1, 0.53], [1, 1], [0, 1]]] },
  glow_lagoon: { poly: [[[0, 0.53], [1, 0.53], [1, 0.95], [0, 0.95]]] },
  open_sea: { poly: [[[0, 0.375], [1, 0.375], [1, 1], [0, 1]]] },
  tuna_bank: { poly: [[[0, 0.42], [1, 0.42], [1, 1], [0, 1]]] },
  sargasso: { poly: [[[0, 0.46], [1, 0.46], [1, 1], [0, 1]]], cut: [[[0.68, 0.49], [0.86, 0.49], [0.86, 0.55], [0.68, 0.55]]] },
  volcano_isle: { poly: [[[0, 0.37], [1, 0.37], [1, 1], [0, 1]]] },
  shark_shoal: { poly: [[[0, 0.44], [1, 0.44], [1, 1], [0, 1]]] },
  ocean_edge: { poly: [[[0, 0.5], [1, 0.5], [1, 1], [0, 1]]] },
  mangrove_lagoon: { poly: [[[0, 0.405], [1, 0.405], [1, 1], [0, 1]]] },
  marlin_ridge: { poly: [[[0, 0.44], [1, 0.44], [1, 1], [0, 1]]] },
  galleon_reef: { poly: [[[0, 0.345], [1, 0.345], [1, 0.9], [0, 0.9]]] },
  sailfish_isle: { poly: [[[0, 0.505], [1, 0.505], [1, 1], [0, 1]]] },
  sky_falls: { poly: [[[0, 0.44], [1, 0.44], [1, 1], [0, 1]]] },
  frozen_lake: { poly: [[[0, 0.6], [1, 0.6], [1, 0.8], [0.85, 0.85], [0.5, 0.9], [0.15, 0.87], [0, 0.82]]] },
  ice_grotto: { poly: [[[0, 0.55], [1, 0.55], [1, 0.97], [0, 0.97]]] },
  stargazer_hole: { poly: [[[0, 0.475], [1, 0.475], [1, 0.98], [0, 0.98]]] },
  sleeping_ice: { poly: [[[0, 0.44], [0.82, 0.44], [0.85, 0.47], [1, 0.47], [1, 0.97], [0, 0.97]]] },
  crystal_palace: { poly: [[[0, 0.5], [1, 0.5], [1, 0.92], [0, 0.92]]] },
  ghost_town: { poly: [[[0, 0.43], [1, 0.43], [1, 0.93], [0, 0.93]]] },
  rusty_canal: { poly: [[[0, 0.46], [1, 0.46], [1, 1], [0, 1]]] },
  drowned_funfair: { poly: [[[0, 0.41], [1, 0.41], [1, 0.95], [0, 0.95]]] },
  meteor_crater: { poly: [[[0, 0.37], [1, 0.37], [1, 0.93], [0, 0.93]]] },
  zone_heart: { poly: [[[0, 0.44], [1, 0.44], [1, 0.95], [0, 0.95]]] },
  storm_cape: { poly: [[[0, 0.5], [1, 0.5], [1, 1], [0, 1]]] },
  whale_graveyard: { poly: [[[0, 0.48], [1, 0.48], [1, 1], [0, 1]]] },
  last_lighthouse: { poly: [[[0, 0.46], [1, 0.46], [1, 1], [0, 1]]] },
  sunken_colossus: { poly: [[[0, 0.51], [1, 0.51], [1, 1], [0, 1]]] },
  the_abyss: { poly: [[[0, 0.42], [1, 0.42], [1, 1], [0, 1]]] },
};

/** Наборы эффектов по локациям (ключ: картинка локации, как в public/locations) */
export const AMBIENT: Record<string, Fx[]> = {
  // Тихий пруд на закате: колышется вода, солнечная дорожка, камыш на ветру, туман, птицы, плеск рыбы
  reed_pond: [
    { k: "sway", poly: [[0, 0.44], [0.2, 0.44], [0.24, 0.6], [0.2, 0.72], [0, 0.74]], mode: "reed", amp: 2.2 },
    { k: "sway", poly: [[0.86, 0.55], [1, 0.53], [1, 0.76], [0.88, 0.76]], mode: "reed", amp: 1.8, speed: 1.1 },
    { k: "water", r: [0, 0.495, 1, 0.9], amp: 1.6, speed: 0.8 },
    { k: "glints", r: [0.02, 0.5, 0.5, 0.7], n: 10, color: "#ffd9a8", size: 0.75 },
    { k: "mist", r: [0, 0.44, 1, 0.53], n: 7, color: "rgba(255,226,205,1)", alpha: 0.22, speed: 1 },
    { k: "rings", r: [0.25, 0.55, 0.8, 0.85], every: 7 },
    { k: "birds", r: [0.1, 0.25, 0.9, 0.38], every: 17, n: 3, color: "rgba(70,50,50,.8)", size: 0.9 },
    { k: "motes", r: [0, 0.45, 1, 0.8], n: 10, color: "#ffe2b8", size: 0.45 }
  ],
  // Ольховая протока: течение, лучи сквозь листву, пыльца и падающие листья
  alder_creek: [
    { k: "sway", poly: [[0, 0], [1, 0], [1, 0.12], [0.7, 0.15], [0.5, 0.1], [0.3, 0.12], [0, 0.1]], amp: 0.9, speed: 0.8 },
    { k: "sway", poly: [[0.72, 0.4], [1, 0.38], [1, 0.62], [0.75, 0.6]], amp: 1 },
    { k: "water", r: [0, 0.63, 1, 0.93], amp: 1.6, speed: 1.2 },
    { k: "rays", r: [0.15, 0.04, 0.85, 0.62], n: 7, colors: ["rgba(255,250,200,1)", "rgba(220,255,190,1)"], alpha: 0.09, width: 0.06, tilt: -0.18, speed: 0.7 },
    { k: "motes", r: [0.1, 0.3, 0.9, 0.66], n: 12, color: "#f4ffb8", size: 0.4 },
    { k: "leaves", r: [0.05, 0.1, 0.95, 0.75], n: 5, colors: ["#9cbf4a", "#c9a43a", "#6f9a3a"], size: 0.9 },
    { k: "glints", r: [0.3, 0.64, 0.8, 0.76], n: 5, color: "#fffbe0", size: 0.6 },
    { k: "rings", r: [0.15, 0.68, 0.85, 0.88], every: 8 }
  ],
  // Деревенская запруда: вечер, дым из трубы, птицы, трава на ветру
  village_dam: [
    { k: "clouds", r: [0, 0.08, 0.2, 0.32] },
    { k: "clouds", r: [0.72, 0.08, 1, 0.27] },
    { k: "sway", poly: [[0.82, 0.72], [1, 0.7], [1, 0.86], [0.82, 0.86]], mode: "reed", amp: 1.8 },
    { k: "sway", poly: [[0.88, 0.25], [1, 0.22], [1, 0.32], [0.9, 0.33]], amp: 0.9 },
    { k: "water", r: [0, 0.49, 1, 0.88], amp: 1.6, speed: 0.8 },
    { k: "glints", r: [0.05, 0.5, 0.7, 0.66], n: 7, color: "#ffe0b0", size: 0.7 },
    { k: "smoke", at: [0.862, 0.29], n: 7 },
    { k: "birds", r: [0.1, 0.06, 0.7, 0.24], every: 14, n: 4, color: "rgba(80,60,60,.8)", size: 0.85 },
    { k: "rings", r: [0.15, 0.55, 0.85, 0.82], every: 7 }
  ],
  // Мельничный омут: закат, с колеса капает вода, светлячки, листва покачивается
  mill_pool: [
    { k: "clouds", r: [0.62, 0.06, 1, 0.38] },
    { k: "sway", poly: [[0, 0], [0.3, 0], [0.3, 0.1], [0.15, 0.27], [0, 0.3]], mode: "hang", amp: 1.5, speed: 0.8 },
    { k: "sway", poly: [[0, 0.86], [1, 0.85], [1, 1], [0, 1]], mode: "reed", amp: 1.5 },
    { k: "water", r: [0, 0.555, 1, 0.86], amp: 1.6, speed: 0.8 },
    { k: "fall", r: [0.37, 0.47, 0.46, 0.545], n: 10, color: "rgba(255,235,200,1)", speed: 1.1 },
    { k: "glints", r: [0.0, 0.57, 0.7, 0.76], n: 7, color: "#ffd9a0", size: 0.7 },
    { k: "birds", r: [0.15, 0.08, 0.7, 0.28], every: 16, n: 3, color: "rgba(60,45,50,.8)", size: 0.85 },
    { k: "motes", r: [0.0, 0.45, 1, 0.62], n: 10, color: "#ffe680", size: 0.45 },
    { k: "rings", r: [0.2, 0.6, 0.9, 0.85], every: 8 }
  ],
  // Мельничный плёс: сумерки, туман над водой, светлячки, дрожит закатная дорожка
  mill_deep: [
    { k: "sway", poly: [[0, 0.05], [0.12, 0.1], [0.2, 0.3], [0.15, 0.43], [0, 0.45]], amp: 0.9 },
    { k: "sway", poly: [[0.88, 0.12], [1, 0.1], [1, 0.42], [0.9, 0.4]], amp: 0.9, speed: 1.1 },
    { k: "water", r: [0, 0.45, 1, 0.95], amp: 2, speed: 0.8 },
    { k: "glints", r: [0.3, 0.47, 0.65, 0.62], n: 7, color: "#ffe2c0", size: 0.65 },
    { k: "mist", r: [0, 0.4, 1, 0.5], n: 7, color: "rgba(220,230,225,1)", alpha: 0.18 },
    { k: "fall", r: [0.635, 0.395, 0.685, 0.44], n: 6, color: "rgba(230,240,240,1)", speed: 1 },
    { k: "motes", r: [0.0, 0.3, 1, 0.55], n: 10, color: "#ffe680", size: 0.45 },
    { k: "rings", r: [0.15, 0.55, 0.85, 0.9], every: 7 }
  ],
  // Лесное озеро: утренний туман, лучи сквозь ели, тихая вода
  forest_lake: [
    { k: "sway", poly: [[0, 0.48], [0.18, 0.48], [0.18, 0.6], [0, 0.62]], mode: "reed", amp: 1.5 },
    { k: "sway", poly: [[0.85, 0.48], [1, 0.48], [1, 0.6], [0.85, 0.6]], mode: "reed", amp: 1.5, speed: 1.1 },
    { k: "water", r: [0, 0.44, 1, 0.9], amp: 1.3, speed: 0.6 },
    { k: "mist", r: [0, 0.38, 1, 0.76], n: 10, color: "rgba(215,235,235,1)", alpha: 0.2, speed: 0.8 },
    { k: "rays", r: [0.35, 0.0, 0.95, 0.46], n: 6, colors: ["rgba(235,250,255,1)"], alpha: 0.09, width: 0.05, tilt: 0.12, speed: 0.6 },
    { k: "birds", r: [0.2, 0.05, 0.8, 0.2], every: 19, n: 2, color: "rgba(30,40,45,.8)", size: 0.8 },
    { k: "rings", r: [0.2, 0.5, 0.8, 0.85], every: 8 }
  ],
  // Рыбхоз: ясный день, рябь и блики, деревья на ветру, птицы
  fish_farm: [
    { k: "sway", poly: [[0, 0.25], [0.12, 0.24], [0.12, 0.36], [0, 0.38]], amp: 0.9 },
    { k: "sway", poly: [[0.86, 0.3], [1, 0.3], [1, 0.43], [0.86, 0.43]], amp: 0.9, speed: 1.1 },
    { k: "water", r: [0, 0.465, 1, 0.91], amp: 2, speed: 1 },
    { k: "glints", r: [0, 0.48, 1, 0.85], n: 10, color: "#ffffff", size: 0.7 },
    { k: "birds", r: [0.1, 0.06, 0.9, 0.25], every: 13, n: 3, color: "rgba(40,50,60,.75)", size: 0.85 },
    { k: "rings", r: [0.15, 0.55, 0.85, 0.85], every: 7 }
  ],
  // Песчаная коса: ветреная река, блики, чайки
  sand_spit: [
    { k: "clouds", r: [0.15, 0.12, 1, 0.38] },
    { k: "sway", poly: [[0.85, 0.39], [1, 0.38], [1, 0.46], [0.85, 0.46]], amp: 0.8 },
    { k: "water", r: [0, 0.535, 1, 0.97], amp: 2.2, speed: 1.2 },
    { k: "glints", r: [0, 0.56, 1, 0.82], n: 10, color: "#ffffff", size: 0.7 },
    { k: "birds", r: [0.1, 0.04, 0.9, 0.26], every: 12, n: 2, color: "rgba(255,255,255,.95)", size: 1 },
    { k: "rings", r: [0.15, 0.6, 0.85, 0.85], every: 9 }
  ],
  // Старица: золотой туман, лучи, ивы качают ветвями, светлячки
  oxbow: [
    { k: "sway", poly: [[0, 0], [0.45, 0], [0.42, 0.15], [0.3, 0.25], [0, 0.28]], mode: "hang", amp: 1.8, speed: 0.7 },
    { k: "sway", poly: [[0.85, 0.3], [1, 0.28], [1, 0.55], [0.88, 0.55]], mode: "hang", amp: 1.4, speed: 0.9 },
    { k: "sway", poly: [[0, 0.88], [1, 0.88], [1, 1], [0, 1]], mode: "reed", amp: 1.5 },
    { k: "water", r: [0, 0.6, 1, 0.88], amp: 1.2, speed: 0.6 },
    { k: "mist", r: [0, 0.48, 1, 0.64], n: 8, color: "rgba(255,245,200,1)", alpha: 0.28 },
    { k: "rays", r: [0.3, 0.0, 1, 0.6], n: 6, colors: ["rgba(255,240,170,1)"], alpha: 0.1, width: 0.06, tilt: 0.15, speed: 0.6 },
    { k: "motes", r: [0.0, 0.4, 1, 0.75], n: 14, color: "#fff2a0", size: 0.45 },
    { k: "rings", r: [0.2, 0.64, 0.85, 0.85], every: 8 }
  ],
  // Плотина: шумит водосброс, водяная пыль, неспокойная вода
  river_dam: [
    { k: "fall", r: [0.37, 0.355, 0.63, 0.47], n: 40, color: "rgba(240,248,255,1)", speed: 1.4 },
    { k: "mist", r: [0.2, 0.38, 0.95, 0.53], n: 9, color: "rgba(240,244,248,1)", alpha: 0.35, speed: 3 },
    { k: "water", r: [0, 0.5, 1, 0.9], amp: 2.2, speed: 1.4 },
    { k: "birds", r: [0.1, 0.03, 0.9, 0.18], every: 15, n: 3, color: "rgba(40,45,55,.8)", size: 0.85 }
  ],
  // Фарватер: закат на большой воде, мигает буй, солнечная дорожка, чайки
  fairway: [
    { k: "clouds", r: [0, 0.02, 1, 0.3] },
    { k: "water", r: [0, 0.53, 1, 1], amp: 2.2, speed: 1 },
    { k: "glints", r: [0.4, 0.54, 0.62, 0.82], n: 9, color: "#ffd2a0", size: 0.7 },
    { k: "glow", at: [0.512, 0.515], size: 0.035, color: "rgba(255,70,50,1)", alpha: 0.9, pulse: 2.5 },
    { k: "birds", r: [0.1, 0.15, 0.9, 0.35], every: 13, n: 3, color: "rgba(40,35,45,.85)", size: 0.9 },
    { k: "rings", r: [0.15, 0.6, 0.85, 0.9], every: 10 }
  ],
  // Затопленный лес: лунная ночь, туман между стволами, светлячки
  drowned_forest: [
    { k: "water", r: [0, 0.5, 1, 0.95], amp: 1.1, speed: 0.5 },
    { k: "mist", r: [0, 0.3, 1, 0.66], n: 10, color: "rgba(200,225,240,1)", alpha: 0.22, speed: 0.7 },
    { k: "glow", at: [0.255, 0.17], size: 0.09, color: "rgba(230,245,255,1)", alpha: 0.35, pulse: 0.4 },
    { k: "motes", r: [0.05, 0.35, 0.95, 0.7], n: 9, color: "#bfe8ff", size: 0.45 },
    { k: "rings", r: [0.15, 0.55, 0.85, 0.88], every: 9 }
  ],
  // Дельта в камышах: камыш качается, пыльца, птицы, лёгкая рябь
  reed_delta: [
    { k: "clouds", r: [0.22, 0, 0.74, 0.3] },
    { k: "sway", poly: [[0, 0.12], [0.2, 0.25], [0.26, 0.5], [0, 0.53]], mode: "reed", amp: 2.5, speed: 0.9 },
    { k: "sway", poly: [[0.75, 0.2], [1, 0.2], [1, 0.55], [0.74, 0.55]], mode: "reed", amp: 2.5, speed: 1.1 },
    { k: "water", r: [0, 0.54, 1, 1], amp: 1.6, speed: 0.8 },
    { k: "glints", r: [0.3, 0.56, 0.7, 0.9], n: 7, color: "#fff4d8", size: 0.65 },
    { k: "motes", r: [0.1, 0.3, 0.9, 0.6], n: 8, color: "#fff6c0", size: 0.4 },
    { k: "birds", r: [0.3, 0.05, 0.9, 0.2], every: 15, n: 3, color: "rgba(50,55,60,.8)", size: 0.85 },
    { k: "rings", r: [0.25, 0.6, 0.75, 0.9], every: 8 }
  ],
  // Торговая пристань: вечер, тёплые окна, флажки на ветру, чайки
  merchant_wharf: [
    { k: "sway", poly: [[0.8, 0.2], [0.95, 0.2], [0.95, 0.35], [0.8, 0.35]], amp: 0.8 },
    { k: "water", r: [0, 0.555, 1, 0.94], amp: 1.8, speed: 0.9 },
    { k: "glow", at: [0.62, 0.45], size: 0.07, color: "rgba(255,190,100,1)", alpha: 0.35, pulse: 0.7 },
    { k: "glow", at: [0.78, 0.45], size: 0.06, color: "rgba(255,190,100,1)", alpha: 0.3, pulse: 0.9 },
    { k: "glow", at: [0.45, 0.5], size: 0.06, color: "rgba(255,190,100,1)", alpha: 0.3, pulse: 0.6 },
    { k: "glints", r: [0.2, 0.6, 0.9, 0.82], n: 8, color: "#ffcf9a", size: 0.65 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.2], every: 12, n: 2, color: "rgba(255,245,240,.95)", size: 1 }
  ],
  // Горный ручей: бурлит перекат, пена искрится, ели на ветру
  mountain_stream: [
    { k: "water", r: [0, 0.57, 1, 0.97], amp: 2.8, speed: 1.6 },
    { k: "mist", r: [0.1, 0.47, 1, 0.6], n: 7, color: "rgba(245,250,255,1)", alpha: 0.25, speed: 3 },
    { k: "glints", r: [0, 0.48, 1, 0.62], n: 10, color: "#ffffff", size: 0.6 },
    { k: "birds", r: [0.3, 0.03, 0.9, 0.15], every: 18, n: 1, color: "rgba(40,40,45,.85)", size: 1.3 }
  ],
  // Ледниковое озеро: холодные блики, дымка над ледником
  glacier_lake: [
    { k: "water", r: [0, 0.56, 1, 0.9], amp: 1.6, speed: 0.7 },
    { k: "glints", r: [0, 0.57, 1, 0.82], n: 10, color: "#ffffff", size: 0.65 },
    { k: "mist", r: [0.2, 0.44, 1, 0.57], n: 6, color: "rgba(240,248,255,1)", alpha: 0.22 },
    { k: "birds", r: [0.05, 0.05, 0.6, 0.25], every: 16, n: 2, color: "rgba(40,50,60,.8)", size: 0.9 }
  ],
  // Каньон порогов: пена на перекате, лучи в ущелье, быстрая вода
  rapids_canyon: [
    { k: "water", r: [0, 0.5, 1, 0.95], amp: 2.6, speed: 1.5 },
    { k: "mist", r: [0.3, 0.43, 0.75, 0.52], n: 6, color: "rgba(250,250,245,1)", alpha: 0.35, speed: 3 },
    { k: "rays", r: [0.3, 0.0, 0.7, 0.5], n: 5, colors: ["rgba(255,225,180,1)"], alpha: 0.08, width: 0.06, tilt: 0.1, speed: 0.6 },
    { k: "glints", r: [0.2, 0.55, 0.8, 0.8], n: 8, color: "#fff2dc", size: 0.65 },
    { k: "birds", r: [0.3, 0.05, 0.7, 0.25], every: 15, n: 1, color: "rgba(40,30,30,.85)", size: 1.3 }
  ],
  // Таёжная река: дымка над лесом, тёмная быстрая вода
  taiga_river: [
    { k: "water", r: [0, 0.55, 1, 0.88], amp: 2, speed: 1.3 },
    { k: "mist", r: [0, 0.25, 1, 0.56], n: 8, color: "rgba(220,235,240,1)", alpha: 0.2 },
    { k: "birds", r: [0.1, 0.03, 0.9, 0.15], every: 17, n: 3, color: "rgba(30,35,40,.85)", size: 0.85 },
    { k: "rings", r: [0.2, 0.6, 0.8, 0.85], every: 9 }
  ],
  // Кратерное озеро: глубокая синяя вода играет, блики, птицы над кратером
  crater_lake: [
    { k: "water", r: [0, 0.5, 1, 1], amp: 2, speed: 0.9 },
    { k: "glints", r: [0, 0.52, 1, 0.85], n: 10, color: "#ffffff", size: 0.65 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.25], every: 16, n: 2, color: "rgba(30,35,50,.8)", size: 0.9 }
  ],
  // Каменное аббатство: водопад с башни, брызги у подножия, огоньки, круги в купели
  stone_abbey: [
    { k: "fall", r: [0.465, 0.17, 0.53, 0.58], n: 30, color: "rgba(225,255,250,1)", speed: 1.2 },
    { k: "mist", r: [0.3, 0.52, 0.75, 0.6], n: 6, color: "rgba(220,255,245,1)", alpha: 0.35, speed: 2 },
    { k: "water", r: [0, 0.6, 1, 0.96], amp: 1.6, speed: 0.8 },
    { k: "rings", r: [0.4, 0.56, 0.6, 0.59], every: 3 },
    { k: "motes", r: [0.05, 0.1, 0.95, 0.55], n: 12, color: "#ffd27a", size: 0.45 },
    { k: "birds", r: [0.4, 0.0, 0.9, 0.12], every: 18, n: 2, color: "rgba(30,40,40,.85)", size: 0.85 }
  ],
  // Каменный мыс: прибой у скалы, чайки, блики
  stone_cape: [
    { k: "water", r: [0, 0.41, 1, 0.9], amp: 1.8, speed: 1 },
    { k: "glints", r: [0, 0.45, 1, 0.8], n: 8, color: "#ffffff", size: 0.65 },
    { k: "mist", r: [0.5, 0.44, 1, 0.53], n: 6, color: "rgba(245,250,255,1)", alpha: 0.2, speed: 3 },
    { k: "birds", r: [0.05, 0.1, 0.6, 0.3], every: 12, n: 3, color: "rgba(255,255,255,.95)", size: 1 },
    { k: "rings", r: [0.1, 0.5, 0.7, 0.85], every: 9 }
  ],
  // Рыбацкий пирс: облака плывут, блики, чайки
  fishing_pier: [
    { k: "clouds", r: [0, 0.33, 0.37, 0.53] },
    { k: "water", r: [0, 0.61, 1, 0.94], amp: 1.6, speed: 0.8 },
    { k: "glints", r: [0, 0.62, 1, 0.85], n: 7, color: "#fff0d8", size: 0.65 },
    { k: "birds", r: [0.1, 0.1, 0.9, 0.35], every: 13, n: 3, color: "rgba(255,255,255,.95)", size: 1 },
    { k: "rings", r: [0.1, 0.65, 0.9, 0.9], every: 8 }
  ],
  // Устричная отмель: большие облака плывут, бирюзовые блики, чайки
  oyster_shoal: [
    { k: "clouds", r: [0.08, 0.14, 1, 0.47] },
    { k: "water", r: [0, 0.6, 1, 1], amp: 2, speed: 1 },
    { k: "glints", r: [0, 0.6, 1, 0.95], n: 10, color: "#ffffff", size: 0.65 },
    { k: "birds", r: [0.1, 0.06, 0.9, 0.3], every: 12, n: 3, color: "rgba(255,255,255,.95)", size: 1 },
    { k: "rings", r: [0.1, 0.65, 0.9, 0.9], every: 9 }
  ],
  // Маячный риф: крутится луч маяка, закатная вода, птицы
  lighthouse_reef: [
    { k: "water", r: [0, 0.545, 1, 1], amp: 2, speed: 0.9 },
    { k: "beam", at: [0.7, 0.275], len: 0.75, speed: 0.8 },
    { k: "glints", r: [0.2, 0.56, 1, 0.8], n: 8, color: "#ffd2a0", size: 0.65 },
    { k: "birds", r: [0.05, 0.1, 0.6, 0.3], every: 14, n: 3, color: "rgba(60,40,40,.85)", size: 0.9 }
  ],
  // Северный фьорд: облака на склонах, зеркальная вода, орёл
  north_fjord: [
    { k: "mist", r: [0, 0.14, 1, 0.33], n: 8, color: "rgba(240,245,250,1)", alpha: 0.22, speed: 0.8 },
    { k: "water", r: [0, 0.58, 1, 1], amp: 1.3, speed: 0.6 },
    { k: "birds", r: [0.2, 0.08, 0.8, 0.25], every: 18, n: 1, color: "rgba(30,35,40,.9)", size: 1.4 },
    { k: "rings", r: [0.15, 0.62, 0.85, 0.9], every: 9 }
  ],
  // Затонувший баркас: зелёный туман, вороны, мёртвая зыбь
  sunken_boat: [
    { k: "water", r: [0, 0.64, 1, 1], amp: 1.6, speed: 0.7 },
    { k: "mist", r: [0, 0.5, 1, 0.68], n: 9, color: "rgba(225,240,215,1)", alpha: 0.3, speed: 1 },
    { k: "birds", r: [0.3, 0.15, 0.9, 0.35], every: 15, n: 3, color: "rgba(30,35,30,.85)", size: 0.9 },
    { k: "rings", r: [0.1, 0.68, 0.9, 0.9], every: 8 }
  ],
  // Жемчужная лагуна (платная): свет из грота, фонари, жемчужные искры поднимаются из воды, водопад
  pearl_lagoon: [
    { k: "rays", r: [0.28, 0.08, 0.66, 0.46], n: 7, colors: ["rgba(255,225,180,1)", "rgba(255,240,210,1)"], alpha: 0.14, width: 0.05, tilt: 0.05, speed: 0.7 },
    { k: "fall", r: [0.01, 0.06, 0.05, 0.36], n: 10, color: "rgba(220,250,255,1)", speed: 1 },
    { k: "glow", at: [0.27, 0.18], size: 0.05, color: "rgba(255,190,110,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.9, 0.135], size: 0.06, color: "rgba(255,190,110,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.47, 0.25], size: 0.3, color: "rgba(255,220,170,1)", alpha: 0.18, pulse: 0.5 },
    { k: "water", r: [0, 0.42, 1, 0.97], amp: 2, speed: 0.9 },
    { k: "glints", r: [0.25, 0.43, 0.7, 0.95], n: 12, color: "#fff0f6", size: 0.75 },
    { k: "motes", r: [0.05, 0.25, 0.95, 0.9], n: 18, color: "#ffe6f4", size: 0.5, rise: 0.012, blink: 1.2 },
    { k: "birds", r: [0.35, 0.1, 0.6, 0.25], every: 14, n: 2, color: "rgba(255,245,230,.9)", size: 0.8 }
  ],
  // Мутная река: попугаи, джунгли шелестят, тёплая дымка
  muddy_river: [
    { k: "sway", poly: [[0, 0], [1, 0], [1, 0.12], [0, 0.12]], amp: 1 },
    { k: "mist", r: [0, 0.27, 1, 0.4], n: 7, color: "rgba(250,240,200,1)", alpha: 0.15 },
    { k: "water", r: [0, 0.365, 1, 0.98], amp: 1.6, speed: 0.9 },
    { k: "birds", r: [0.1, 0.1, 0.9, 0.3], every: 11, n: 3, color: "rgba(210,40,30,.95)", size: 1.1 },
    { k: "rings", r: [0.1, 0.45, 0.9, 0.9], every: 7 }
  ],
  // Затопленные джунгли: лучи сквозь кроны, туман, светлячки, падают листья
  flooded_jungle: [
    { k: "rays", r: [0.15, 0, 0.85, 0.62], n: 8, colors: ["rgba(230,255,200,1)"], alpha: 0.1, width: 0.05, tilt: 0.12, speed: 0.6 },
    { k: "mist", r: [0, 0.45, 1, 0.63], n: 8, color: "rgba(220,245,220,1)", alpha: 0.2 },
    { k: "water", r: [0, 0.62, 1, 0.92], amp: 1.3, speed: 0.6 },
    { k: "motes", r: [0.05, 0.3, 0.95, 0.7], n: 12, color: "#d6ff7a", size: 0.5 },
    { k: "leaves", r: [0.05, 0.05, 0.95, 0.7], n: 4, colors: ["#7fa83a", "#c9a43a"], size: 0.9 },
    { k: "rings", r: [0.2, 0.65, 0.8, 0.9], every: 8 }
  ],
  // Радужные водопады: три струи, брызги, пальмы, попугаи
  rainbow_falls: [
    { k: "fall", r: [0.26, 0.1, 0.33, 0.37], n: 16, color: "rgba(235,250,255,1)", speed: 1.1 },
    { k: "fall", r: [0.43, 0.1, 0.51, 0.37], n: 16, color: "rgba(235,250,255,1)", speed: 1.2 },
    { k: "fall", r: [0.6, 0.1, 0.67, 0.37], n: 16, color: "rgba(235,250,255,1)", speed: 1.05 },
    { k: "mist", r: [0.05, 0.33, 0.95, 0.43], n: 8, color: "rgba(250,255,255,1)", alpha: 0.35, speed: 3 },
    { k: "sway", poly: [[0, 0], [0.16, 0], [0.16, 0.08], [0, 0.1]], amp: 1.2 },
    { k: "sway", poly: [[0.84, 0], [1, 0], [1, 0.1], [0.84, 0.08]], amp: 1.2, speed: 1.1 },
    { k: "water", r: [0, 0.42, 1, 0.96], amp: 1.8, speed: 1 },
    { k: "glints", r: [0, 0.43, 1, 0.9], n: 9, color: "#ffffff", size: 0.65 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.2], every: 14, n: 2, color: "rgba(230,60,40,.95)", size: 1 }
  ],
  // Чёрное озеро: кровавая луна, тлеющие огоньки летят вверх, огни на воде, летучие мыши
  black_lake: [
    { k: "glow", at: [0.5, 0.17], size: 0.4, color: "rgba(255,110,50,1)", alpha: 0.22, pulse: 0.4 },
    { k: "motes", r: [0.03, 0.33, 0.97, 0.53], n: 20, color: "#ff8a3c", size: 0.45, rise: 0.008, blink: 1.2 },
    { k: "water", r: [0, 0.53, 1, 1], amp: 1.5, speed: 0.7 },
    { k: "glints", r: [0.38, 0.55, 0.62, 0.95], n: 9, color: "#ff9a5a", size: 0.65 },
    { k: "glow", at: [0.06, 0.555], size: 0.035, color: "rgba(255,140,60,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.22, 0.61], size: 0.03, color: "rgba(255,140,60,1)", alpha: 0.7, flicker: true },
    { k: "glow", at: [0.93, 0.585], size: 0.03, color: "rgba(255,140,60,1)", alpha: 0.7, flicker: true },
    { k: "birds", r: [0.1, 0.1, 0.9, 0.3], every: 13, n: 4, color: "rgba(15,10,15,.9)", size: 0.8 }
  ],
  // Светящаяся лагуна (платная): дышат грибы, светятся ручьи, споры летают, водопады
  glow_lagoon: [
    { k: "glow", at: [0.36, 0.2], size: 0.12, color: "rgba(80,200,255,1)", alpha: 0.5, pulse: 0.9 },
    { k: "glow", at: [0.6, 0.22], size: 0.12, color: "rgba(80,200,255,1)", alpha: 0.5, pulse: 0.7 },
    { k: "glow", at: [0.78, 0.36], size: 0.12, color: "rgba(80,220,255,1)", alpha: 0.45, pulse: 1.1 },
    { k: "glow", at: [0.55, 0.42], size: 0.25, color: "rgba(255,80,220,1)", alpha: 0.2, pulse: 0.5 },
    { k: "fall", r: [0.11, 0.25, 0.15, 0.46], n: 10, color: "rgba(120,240,255,1)", speed: 1 },
    { k: "fall", r: [0.85, 0.25, 0.89, 0.43], n: 10, color: "rgba(120,240,255,1)", speed: 1.1 },
    { k: "mist", r: [0, 0.42, 1, 0.56], n: 7, color: "rgba(180,120,255,1)", alpha: 0.2 },
    { k: "water", r: [0, 0.53, 1, 0.95], amp: 2.2, speed: 0.8 },
    { k: "glow", at: [0.5, 0.62], size: 0.3, color: "rgba(60,255,230,1)", alpha: 0.12, pulse: 0.6 },
    { k: "glow", at: [0.45, 0.85], size: 0.35, color: "rgba(60,255,230,1)", alpha: 0.12, pulse: 0.45 },
    { k: "motes", r: [0.05, 0.1, 0.95, 0.6], n: 18, color: "#7af0ff", size: 0.5 },
    { k: "motes", r: [0.05, 0.3, 0.95, 0.9], n: 12, color: "#ff8af0", size: 0.45, rise: 0.008 }
  ],
  // Открытое море: солнце между скал, большая зыбь, стая чаек
  open_sea: [
    { k: "water", r: [0, 0.375, 1, 1], amp: 2.6, speed: 1.2 },
    { k: "glints", r: [0.38, 0.38, 0.6, 1], n: 12, color: "#ffd59a", size: 0.75 },
    { k: "birds", r: [0.05, 0.13, 0.95, 0.3], every: 10, n: 5, color: "rgba(30,25,30,.85)", size: 0.8 },
    { k: "glow", at: [0.47, 0.3], size: 0.18, color: "rgba(255,200,120,1)", alpha: 0.2, pulse: 0.5 }
  ],
  // Тунцовая банка: волна бьёт в маяк, летят брызги, чайки кружат
  tuna_bank: [
    { k: "motes", r: [0.48, 0.02, 0.68, 0.38], n: 22, color: "#ffffff", size: 0.4, rise: 0.04, blink: 2 },
    { k: "mist", r: [0.3, 0.33, 0.85, 0.45], n: 7, color: "rgba(250,252,255,1)", alpha: 0.3, speed: 4 },
    { k: "water", r: [0, 0.42, 1, 1], amp: 2.8, speed: 1.4 },
    { k: "glints", r: [0, 0.45, 1, 0.9], n: 10, color: "#ffffff", size: 0.65 },
    { k: "birds", r: [0.05, 0.05, 0.95, 0.3], every: 9, n: 4, color: "rgba(255,255,255,.95)", size: 1 }
  ],
  // Саргассово море: корабль-призрак в золотой дымке, птицы, вязкая вода
  sargasso: [
    { k: "mist", r: [0, 0.37, 1, 0.5], n: 8, color: "rgba(255,235,180,1)", alpha: 0.25 },
    { k: "water", r: [0, 0.46, 1, 1], amp: 1.5, speed: 0.6 },
    { k: "glints", r: [0.2, 0.47, 0.9, 0.9], n: 10, color: "#ffe0a0", size: 0.65 },
    { k: "birds", r: [0.55, 0.2, 1, 0.4], every: 10, n: 5, color: "rgba(30,25,20,.9)", size: 0.8 }
  ],
  // Вулканический остров: лава светится, искры и дым из кратера, красная дорожка на воде
  volcano_isle: [
    { k: "smoke", at: [0.42, 0.09], n: 9, color: "rgba(70,55,60,1)", size: 2.5 },
    { k: "glow", at: [0.42, 0.12], size: 0.15, color: "rgba(255,90,30,1)", alpha: 0.6, flicker: true },
    { k: "glow", at: [0.5, 0.25], size: 0.22, color: "rgba(255,80,30,1)", alpha: 0.35, flicker: true },
    { k: "motes", r: [0.32, 0.04, 0.55, 0.3], n: 18, color: "#ff6a2a", size: 0.45, rise: 0.02, blink: 2 },
    { k: "mist", r: [0.55, 0.24, 0.85, 0.33], n: 5, color: "rgba(255,240,235,1)", alpha: 0.25, speed: 1.5 },
    { k: "water", r: [0, 0.37, 1, 1], amp: 1.8, speed: 0.9 },
    { k: "glints", r: [0.3, 0.38, 0.6, 0.9], n: 10, color: "#ff6a40", size: 0.7 }
  ],
  // Акулья отмель: лучи сквозь тучи, далёкие молнии, неспокойная вода
  shark_shoal: [
    { k: "rays", r: [0.3, 0.2, 0.88, 0.44], n: 7, colors: ["rgba(220,255,250,1)"], alpha: 0.12, width: 0.05, tilt: 0.05, speed: 0.7 },
    { k: "lightning", r: [0.02, 0.03, 0.3, 0.32], every: 13, flash: 0.12, width: 0.8 },
    { k: "water", r: [0, 0.44, 1, 1], amp: 2.4, speed: 1.2 },
    { k: "glints", r: [0.2, 0.45, 0.9, 0.85], n: 9, color: "#e0fffa", size: 0.65 },
    { k: "birds", r: [0.1, 0.08, 0.9, 0.25], every: 12, n: 3, color: "rgba(20,30,35,.85)", size: 0.85 }
  ],
  // Край океана (платная): вода срывается в бездну, оттуда поднимаются искры, луна, звёзды, падающие звёзды
  ocean_edge: [
    { k: "stars", r: [0, 0, 1, 0.3], n: 30 },
    { k: "meteor", r: [0.05, 0.02, 0.95, 0.25], every: 7 },
    { k: "glow", at: [0.74, 0.135], size: 0.12, color: "rgba(255,230,240,1)", alpha: 0.35, pulse: 0.5 },
    { k: "fall", r: [0.15, 0.405, 0.85, 0.5], n: 45, color: "rgba(180,200,255,1)", speed: 0.8 },
    { k: "mist", r: [0.1, 0.37, 0.9, 0.47], n: 8, color: "rgba(210,220,255,1)", alpha: 0.3, speed: 2 },
    { k: "motes", r: [0.15, 0.25, 0.85, 0.47], n: 20, color: "#8fd8ff", size: 0.5, rise: 0.008, blink: 1.3 },
    { k: "water", r: [0, 0.5, 1, 1], amp: 2.2, speed: 1 },
    { k: "glints", r: [0, 0.52, 1, 0.9], n: 9, color: "#d8e0ff", size: 0.65 }
  ],
  // Мангровая лагуна: кроны шелестят, цапли, прозрачная вода
  mangrove_lagoon: [
    { k: "sway", poly: [[0, 0.05], [0.4, 0.05], [0.4, 0.22], [0, 0.22]], amp: 1 },
    { k: "sway", poly: [[0.6, 0.05], [1, 0.05], [1, 0.22], [0.6, 0.22]], amp: 1, speed: 1.1 },
    { k: "sway", poly: [[0.38, 0], [0.6, 0], [0.6, 0.1], [0.38, 0.1]], amp: 0.9, speed: 0.9 },
    { k: "water", r: [0, 0.405, 1, 1], amp: 1.8, speed: 0.8 },
    { k: "glints", r: [0, 0.42, 1, 0.9], n: 10, color: "#ffffff", size: 0.65 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.25], every: 12, n: 3, color: "rgba(255,255,255,.95)", size: 1 },
    { k: "rings", r: [0.1, 0.5, 0.9, 0.9], every: 8 }
  ],
  // Марлиний хребет: ночной шторм, молнии, ливень, высокая волна
  marlin_ridge: [
    { k: "lightning", r: [0.15, 0, 0.9, 0.3], every: 6, flash: 0.25 },
    { k: "rain", n: 70, slant: 0.2, alpha: 0.25 },
    { k: "water", r: [0, 0.44, 1, 1], amp: 3, speed: 1.5 },
    { k: "glints", r: [0, 0.46, 1, 0.9], n: 8, color: "#cfe0ff", size: 0.6 }
  ],
  // Риф галеона: закат за обломками корабля, золотая дорожка, чайки
  galleon_reef: [
    { k: "water", r: [0, 0.345, 1, 0.9], amp: 2, speed: 0.9 },
    { k: "glints", r: [0.4, 0.35, 0.72, 0.85], n: 12, color: "#ffc860", size: 0.75 },
    { k: "glow", at: [0.6, 0.22], size: 0.2, color: "rgba(255,190,90,1)", alpha: 0.2, pulse: 0.5 },
    { k: "birds", r: [0.05, 0.03, 0.5, 0.2], every: 11, n: 3, color: "rgba(30,25,20,.9)", size: 0.9 }
  ],
  // Остров парусника: облака плывут, ручей с вершины, стая птиц, розовая вода
  sailfish_isle: [
    { k: "clouds", r: [0, 0.3, 0.2, 0.48] },
    { k: "fall", r: [0.565, 0.3, 0.59, 0.46], n: 6, color: "rgba(240,250,255,1)", speed: 0.9 },
    { k: "water", r: [0, 0.505, 1, 1], amp: 2.4, speed: 1.1 },
    { k: "glints", r: [0, 0.52, 1, 0.9], n: 10, color: "#ffc6dc", size: 0.65 },
    { k: "birds", r: [0.03, 0.3, 0.5, 0.45], every: 10, n: 5, color: "rgba(60,40,60,.8)", size: 0.75 }
  ],
  // Небесные водопады (платная): летающие острова, струи и радужные брызги, лучи, золотые искры, стаи птиц
  sky_falls: [
    { k: "rays", r: [0.15, 0, 0.85, 0.45], n: 8, colors: ["rgba(255,255,240,1)", "rgba(220,250,255,1)"], alpha: 0.12, width: 0.05, tilt: 0.1, speed: 0.6 },
    { k: "clouds", r: [0, 0.27, 0.16, 0.42] },
    { k: "fall", r: [0.395, 0.17, 0.415, 0.36], n: 8, color: "rgba(240,255,255,1)", speed: 1 },
    { k: "fall", r: [0.71, 0.12, 0.735, 0.38], n: 8, color: "rgba(240,255,255,1)", speed: 1.1 },
    { k: "fall", r: [0.3, 0.33, 0.62, 0.43], n: 30, color: "rgba(240,255,255,1)", speed: 1.4 },
    { k: "mist", r: [0.08, 0.37, 0.92, 0.46], n: 9, color: "rgba(250,255,255,1)", alpha: 0.4, speed: 3 },
    { k: "glow", at: [0.5, 0.3], size: 0.4, color: "rgba(255,240,200,1)", alpha: 0.12, pulse: 0.5 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.45], n: 18, color: "#fff6c0", size: 0.45 },
    { k: "water", r: [0, 0.44, 1, 1], amp: 2, speed: 1 },
    { k: "glints", r: [0, 0.45, 1, 0.95], n: 12, color: "#ffffff", size: 0.7 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.25], every: 9, n: 6, color: "rgba(255,255,255,.95)", size: 0.85 }
  ],
  // Замёрзшее озеро: снег, огоньки гирлянд и окон, тёмная полынья
  frozen_lake: [
    { k: "glow", at: [0.5, 0.42], size: 0.08, color: "rgba(255,190,90,1)", alpha: 0.6, flicker: true },
    { k: "glow", at: [0.18, 0.27], size: 0.05, color: "rgba(255,200,100,1)", alpha: 0.5, pulse: 1.3 },
    { k: "glow", at: [0.82, 0.35], size: 0.05, color: "rgba(255,200,100,1)", alpha: 0.5, pulse: 1.1 },
    { k: "motes", r: [0.05, 0.2, 0.95, 0.5], n: 20, color: "#ffd36a", size: 0.4, blink: 1.6 },
    { k: "water", r: [0, 0.6, 1, 0.9], amp: 1.2, speed: 0.6 },
    { k: "snow", n: 55, size: 0.9, wind: 0.2, speed: 0.7 }
  ],
  // Ледяной грот: золотое сияние в глубине, искры, капель с сосулек
  ice_grotto: [
    { k: "glow", at: [0.48, 0.45], size: 0.35, color: "rgba(255,200,120,1)", alpha: 0.3, pulse: 0.6 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.5], n: 22, color: "#ffd27a", size: 0.45 },
    { k: "fall", r: [0.3, 0.05, 0.7, 0.3], n: 6, color: "rgba(220,245,255,1)", speed: 0.6 },
    { k: "water", r: [0, 0.55, 1, 0.97], amp: 1.4, speed: 0.6 },
    { k: "glints", r: [0.2, 0.56, 0.8, 0.9], n: 8, color: "#ffe6b0", size: 0.65 }
  ],
  // Полынья звездочёта: крутится луч маяка, мерцают звёзды, падающие звёзды
  stargazer_hole: [
    { k: "stars", r: [0, 0, 1, 0.45], n: 40 },
    { k: "meteor", r: [0.05, 0.02, 0.95, 0.35], every: 6 },
    { k: "glow", at: [0.66, 0.3], size: 0.15, color: "rgba(255,240,200,1)", alpha: 0.25, pulse: 0.5 },
    { k: "beam", at: [0.32, 0.3], len: 0.7, speed: 0.7, alpha: 0.3 },
    { k: "water", r: [0, 0.475, 1, 0.98], amp: 1.4, speed: 0.6 },
    { k: "glints", r: [0.25, 0.5, 0.4, 0.95], n: 8, color: "#ffd890", size: 0.65 }
  ],
  // Спящий лёд: дракон «дышит» голубым светом, снег, слабое сияние
  sleeping_ice: [
    { k: "rays", r: [0, 0, 1, 0.25], n: 10, colors: ["rgba(90,255,220,1)", "rgba(120,200,255,1)"], alpha: 0.08, width: 0.05, speed: 0.8 },
    { k: "glow", at: [0.7, 0.3], size: 0.3, color: "rgba(140,230,255,1)", alpha: 0.18, pulse: 0.4 },
    { k: "water", r: [0, 0.44, 1, 0.97], amp: 1.3, speed: 0.6 },
    { k: "glints", r: [0, 0.47, 1, 0.85], n: 8, color: "#e0faff", size: 0.6 },
    { k: "snow", n: 40, size: 0.8, wind: 0.3, speed: 0.6 }
  ],
  // Хрустальный дворец (платная): сияние, плывут фонарики, искрится хрусталь, снег, падающие звёзды
  crystal_palace: [
    { k: "rays", r: [0, 0, 1, 0.16], n: 12, colors: ["rgba(90,255,190,1)", "rgba(200,110,255,1)"], alpha: 0.14, width: 0.05, tilt: 0.03, speed: 1 },
    { k: "meteor", r: [0.05, 0.0, 0.95, 0.1], every: 8 },
    { k: "glow", at: [0.36, 0.27], size: 0.1, color: "rgba(255,200,150,1)", alpha: 0.4, pulse: 0.8 },
    { k: "glow", at: [0.28, 0.14], size: 0.035, color: "rgba(255,180,90,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.8, 0.13], size: 0.035, color: "rgba(255,180,90,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.62, 0.17], size: 0.03, color: "rgba(255,180,90,1)", alpha: 0.7, flicker: true },
    { k: "motes", r: [0.1, 0.05, 0.9, 0.45], n: 22, color: "#dff4ff", size: 0.45, blink: 1.6 },
    { k: "motes", r: [0.1, 0.1, 0.9, 0.5], n: 8, color: "#ffc070", size: 0.6, rise: 0.006 },
    { k: "water", r: [0, 0.5, 1, 0.92], amp: 1.4, speed: 0.6 },
    { k: "glints", r: [0.1, 0.52, 0.9, 0.9], n: 10, color: "#ffe0f0", size: 0.65 },
    { k: "snow", n: 45, size: 0.85, wind: 0.2, speed: 0.6 }
  ],
  // Город-призрак: дымит труба, вороны, серая дымка, пепел
  ghost_town: [
    { k: "smoke", at: [0.555, 0.12], n: 8, color: "rgba(150,150,140,1)", size: 1.8 },
    { k: "mist", r: [0, 0.32, 1, 0.45], n: 8, color: "rgba(200,210,190,1)", alpha: 0.2 },
    { k: "birds", r: [0.4, 0.12, 0.95, 0.35], every: 9, n: 5, color: "rgba(20,20,20,.9)", size: 0.8 },
    { k: "water", r: [0, 0.43, 1, 0.93], amp: 1.4, speed: 0.6 },
    { k: "snow", n: 25, size: 0.6, wind: 0.4, speed: 0.4, color: "#c9c6bd" }
  ],
  // Ржавый канал (платная): ядовитый поток из трубы, пузыри и круги, зелёные споры, мерцают лужи
  rusty_canal: [
    { k: "fall", r: [0.4, 0.15, 0.5, 0.38], n: 22, color: "rgba(150,255,80,1)", speed: 1 },
    { k: "glow", at: [0.45, 0.25], size: 0.3, color: "rgba(120,255,60,1)", alpha: 0.25, pulse: 0.7 },
    { k: "mist", r: [0, 0.34, 1, 0.48], n: 8, color: "rgba(160,255,120,1)", alpha: 0.25, speed: 1.5 },
    { k: "water", r: [0, 0.46, 1, 1], amp: 1.8, speed: 0.8 },
    { k: "glow", at: [0.25, 0.6], size: 0.12, color: "rgba(120,255,60,1)", alpha: 0.3, pulse: 1.1 },
    { k: "glow", at: [0.65, 0.62], size: 0.12, color: "rgba(120,255,60,1)", alpha: 0.3, pulse: 0.8 },
    { k: "glow", at: [0.6, 0.72], size: 0.12, color: "rgba(120,255,60,1)", alpha: 0.3, pulse: 1.3 },
    { k: "rings", r: [0.1, 0.5, 0.9, 0.9], every: 2.5, color: "rgba(170,255,110,.9)" },
    { k: "motes", r: [0.05, 0.1, 0.95, 0.9], n: 22, color: "#9dff4a", size: 0.45, rise: 0.01 }
  ],
  // Затонувший луна-парк (платная): неоновые глаза моргают, розовое свечение, споры, неоновые блики
  drowned_funfair: [
    { k: "glow", at: [0.08, 0.29], size: 0.04, color: "rgba(200,255,60,1)", alpha: 0.9, pulse: 1.7 },
    { k: "glow", at: [0.2, 0.29], size: 0.04, color: "rgba(200,255,60,1)", alpha: 0.9, pulse: 1.7 },
    { k: "glow", at: [0.82, 0.23], size: 0.05, color: "rgba(200,255,60,1)", alpha: 0.9, pulse: 1.2 },
    { k: "glow", at: [0.9, 0.23], size: 0.05, color: "rgba(200,255,60,1)", alpha: 0.9, pulse: 1.2 },
    { k: "glow", at: [0.5, 0.33], size: 0.45, color: "rgba(255,80,220,1)", alpha: 0.14, pulse: 0.5 },
    { k: "mist", r: [0, 0.28, 1, 0.42], n: 8, color: "rgba(255,150,230,1)", alpha: 0.2, speed: 1.5 },
    { k: "water", r: [0, 0.41, 1, 0.95], amp: 1.8, speed: 0.8 },
    { k: "glints", r: [0, 0.43, 1, 0.9], n: 10, color: "#ff7ae0", size: 0.7 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.6], n: 14, color: "#ff8af0", size: 0.5, rise: 0.008 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.4], n: 10, color: "#c8ff5a", size: 0.45 }
  ],
  // Метеоритный кратер (платная): кристаллы пульсируют, по метеориту бегут разряды, звездопад, фиолетовые искры
  meteor_crater: [
    { k: "meteor", r: [0, 0, 1, 0.12], every: 5 },
    { k: "glow", at: [0.5, 0.22], size: 0.3, color: "rgba(200,80,255,1)", alpha: 0.25, pulse: 0.8 },
    { k: "glow", at: [0.13, 0.33], size: 0.14, color: "rgba(220,90,255,1)", alpha: 0.4, pulse: 1.1 },
    { k: "glow", at: [0.9, 0.33], size: 0.14, color: "rgba(220,90,255,1)", alpha: 0.4, pulse: 0.9 },
    { k: "lightning", r: [0.38, 0.15, 0.66, 0.31], every: 4, color: "rgba(230,140,255,1)", flash: 0.08, width: 0.7 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.4], n: 24, color: "#d58aff", size: 0.45, rise: 0.012, blink: 1.5 },
    { k: "water", r: [0, 0.37, 1, 0.93], amp: 1.8, speed: 0.8 },
    { k: "glints", r: [0, 0.4, 1, 0.9], n: 10, color: "#e0a0ff", size: 0.65 },
    { k: "glow", at: [0.5, 0.93], size: 0.5, color: "rgba(255,80,230,1)", alpha: 0.15, pulse: 0.6 }
  ],
  // Сердце Зоны (платная): аномалия пульсирует, вокруг бьют зелёные разряды, искры поднимаются вверх
  zone_heart: [
    { k: "glow", at: [0.5, 0.15], size: 0.5, color: "rgba(150,255,120,1)", alpha: 0.3, pulse: 0.9 },
    { k: "lightning", r: [0.2, 0.02, 0.45, 0.38], every: 3, color: "rgba(160,255,120,1)", flash: 0.1, width: 0.8 },
    { k: "lightning", r: [0.55, 0.02, 0.8, 0.38], every: 3.7, color: "rgba(160,255,120,1)", flash: 0.1, width: 0.8 },
    { k: "motes", r: [0.05, 0.05, 0.95, 0.45], n: 24, color: "#a8ff70", size: 0.5, rise: 0.01, blink: 1.4 },
    { k: "water", r: [0, 0.44, 1, 0.95], amp: 2, speed: 0.9 },
    { k: "glints", r: [0.3, 0.45, 0.7, 0.75], n: 12, color: "#c8ffb0", size: 0.7 },
    { k: "glow", at: [0.5, 0.51], size: 0.3, color: "rgba(150,255,120,1)", alpha: 0.15, pulse: 0.9 },
    { k: "rings", r: [0.3, 0.48, 0.7, 0.75], every: 3, color: "rgba(180,255,150,.8)" }
  ],
  // Штормовой мыс: частые молнии со вспышкой, ливень, прибой у скалы, бешеные волны
  storm_cape: [
    { k: "lightning", r: [0.35, 0, 0.75, 0.4], every: 5, flash: 0.28, width: 1.2 },
    { k: "lightning", r: [0.05, 0, 0.35, 0.3], every: 8.3, flash: 0.15 },
    { k: "rain", n: 90, slant: 0.3, alpha: 0.3 },
    { k: "mist", r: [0, 0.33, 0.45, 0.46], n: 7, color: "rgba(230,240,245,1)", alpha: 0.3, speed: 4 },
    { k: "water", r: [0, 0.5, 1, 1], amp: 3.2, speed: 1.6 }
  ],
  // Кладбище китов: луна мерцает, призрачный туман и огоньки, облака плывут
  whale_graveyard: [
    { k: "glow", at: [0.37, 0.2], size: 0.35, color: "rgba(200,230,255,1)", alpha: 0.15, pulse: 0.4 },
    { k: "mist", r: [0, 0.35, 1, 0.5], n: 9, color: "rgba(200,225,245,1)", alpha: 0.3 },
    { k: "motes", r: [0.05, 0.2, 0.95, 0.5], n: 14, color: "#bfe8ff", size: 0.5 },
    { k: "water", r: [0, 0.48, 1, 1], amp: 1.4, speed: 0.6 },
    { k: "birds", r: [0.1, 0.05, 0.9, 0.2], every: 14, n: 2, color: "rgba(230,240,255,.9)", size: 0.9 }
  ],
  // Последний маяк (платная): космос, звездопад, крутится луч, облака плывут, золотые искры
  last_lighthouse: [
    { k: "stars", r: [0, 0, 1, 0.3], n: 45 },
    { k: "meteor", r: [0, 0, 1, 0.25], every: 5 },
    { k: "clouds", r: [0, 0.18, 0.38, 0.33] },
    { k: "clouds", r: [0.62, 0.18, 1, 0.36] },
    { k: "glow", at: [0.5, 0.15], size: 0.2, color: "rgba(255,210,130,1)", alpha: 0.4, pulse: 0.9 },
    { k: "beam", at: [0.5, 0.165], len: 0.9, speed: 0.7, alpha: 0.4 },
    { k: "motes", r: [0.3, 0.05, 0.7, 0.45], n: 16, color: "#ffd890", size: 0.45, rise: 0.008 },
    { k: "water", r: [0, 0.46, 1, 1], amp: 1.8, speed: 0.8 },
    { k: "glints", r: [0.42, 0.47, 0.58, 1], n: 12, color: "#ffd890", size: 0.7 }
  ],
  // Затонувший колосс: божественные лучи, глаза светятся, водопады с плеч, птицы
  sunken_colossus: [
    { k: "rays", r: [0, 0, 1, 0.5], n: 9, colors: ["rgba(255,225,150,1)"], alpha: 0.12, width: 0.06, tilt: -0.3, speed: 0.6 },
    { k: "glow", at: [0.48, 0.23], size: 0.04, color: "rgba(100,255,230,1)", alpha: 0.9, pulse: 0.8 },
    { k: "glow", at: [0.53, 0.23], size: 0.04, color: "rgba(100,255,230,1)", alpha: 0.9, pulse: 0.8 },
    { k: "fall", r: [0.27, 0.35, 0.32, 0.5], n: 10, color: "rgba(240,255,250,1)", speed: 1 },
    { k: "fall", r: [0.74, 0.27, 0.78, 0.46], n: 10, color: "rgba(240,255,250,1)", speed: 1.1 },
    { k: "water", r: [0, 0.51, 1, 1], amp: 2.2, speed: 1 },
    { k: "glints", r: [0.3, 0.52, 0.6, 0.9], n: 12, color: "#ffd890", size: 0.7 },
    { k: "birds", r: [0.3, 0.1, 0.8, 0.25], every: 10, n: 5, color: "rgba(40,30,20,.85)", size: 0.8 }
  ],
  // Бездна: воронка светится, расходятся круги, искры поднимаются из глубины
  the_abyss: [
    { k: "glow", at: [0.5, 0.46], size: 0.3, color: "rgba(80,200,255,1)", alpha: 0.3, pulse: 0.7 },
    { k: "water", r: [0, 0.42, 1, 1], amp: 1.8, speed: 0.8 },
    { k: "rings", r: [0.48, 0.45, 0.52, 0.47], every: 2.2, color: "rgba(120,210,255,.9)" },
    { k: "motes", r: [0.3, 0.25, 0.7, 0.47], n: 18, color: "#7ad8ff", size: 0.5, rise: 0.008 },
    { k: "glints", r: [0.1, 0.44, 0.9, 0.8], n: 8, color: "#b0d8ff", size: 0.6 }
  ],
  // Атолл: бирюзовая вода играет, блики солнца, качаются пальмы, чайки
  coral_atoll: [
    { k: "clouds", r: [0, 0.15, 0.12, 0.33] },
    { k: "clouds", r: [0.84, 0.12, 1, 0.32] },
    { k: "sway", poly: [[0.2, 0.215], [0.72, 0.215], [0.72, 0.26], [0.2, 0.26]], amp: 1 },
    { k: "water", r: [0, 0.37, 1, 1], amp: 2.6, speed: 1.1 },
    { k: "glints", r: [0, 0.37, 1, 1], n: 22, color: "#ffffff", size: 0.8 },
    { k: "birds", r: [0.05, 0.08, 0.95, 0.22], every: 11, n: 2, color: "rgba(255,255,255,.95)", size: 1.1 },
    { k: "rings", r: [0.15, 0.5, 0.85, 0.85], every: 9 }
  ],
  // Полынья под сиянием: занавесы переливаются, мерцают звёзды, падает снег и звезда
  aurora_hole: [
    { k: "rays", r: [0, 0.02, 1, 0.55], n: 18, colors: ["rgba(90,255,190,1)", "rgba(200,110,255,1)", "rgba(120,240,255,1)"], alpha: 0.13, width: 0.045, tilt: 0.04, speed: 1 },
    { k: "stars", r: [0, 0, 1, 0.42], n: 30 },
    { k: "meteor", r: [0.05, 0.02, 0.95, 0.3], every: 9 },
    { k: "glow", at: [0.5, 0.52], size: 0.55, color: "rgba(230,90,255,1)", alpha: 0.22, pulse: 0.5 },
    { k: "glow", at: [0.2, 0.52], size: 0.25, color: "rgba(80,200,255,1)", alpha: 0.25, pulse: 0.8 },
    { k: "glow", at: [0.85, 0.52], size: 0.25, color: "rgba(80,200,255,1)", alpha: 0.25, pulse: 0.65 },
    { k: "water", r: [0.02, 0.6, 0.98, 0.82], amp: 1.3, speed: 0.6 },
    { k: "snow", n: 55, size: 0.9, wind: 0.25, speed: 0.8 }
  ],
  // Храм ягуара: шумит водопад, горят факелы и глаза, над водой летают светлячки и искры
  jaguar_temple: [
    { k: "rays", r: [0.1, 0, 0.9, 0.48], n: 8, colors: ["rgba(255,210,140,1)"], alpha: 0.1, width: 0.05, tilt: 0.08, speed: 0.6 },
    { k: "sway", poly: [[0, 0], [1, 0], [1, 0.08], [0, 0.08]], mode: "hang", amp: 1.2, speed: 0.7 },
    { k: "water", r: [0, 0.49, 1, 1], amp: 2.4, speed: 0.9 },
    { k: "fall", r: [0.475, 0.27, 0.535, 0.46], n: 26, color: "rgba(220,250,255,1)", speed: 0.9 },
    { k: "fall", r: [0.44, 0.38, 0.58, 0.47], n: 18, color: "rgba(255,230,170,1)", speed: 1.2 },
    { k: "mist", r: [0.2, 0.44, 0.8, 0.5], n: 6, color: "rgba(255,225,170,1)", alpha: 0.3, speed: 2 },
    { k: "glow", at: [0.425, 0.195], size: 0.05, color: "rgba(255,200,80,1)", alpha: 0.9, pulse: 0.9 },
    { k: "glow", at: [0.585, 0.195], size: 0.05, color: "rgba(255,200,80,1)", alpha: 0.9, pulse: 0.9 },
    { k: "glow", at: [0.17, 0.22], size: 0.09, color: "rgba(255,150,50,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.83, 0.22], size: 0.09, color: "rgba(255,150,50,1)", alpha: 0.8, flicker: true },
    { k: "glow", at: [0.165, 0.32], size: 0.06, color: "rgba(255,150,50,1)", alpha: 0.7, flicker: true },
    { k: "glow", at: [0.83, 0.32], size: 0.06, color: "rgba(255,150,50,1)", alpha: 0.7, flicker: true },
    { k: "glow", at: [0.28, 0.28], size: 0.05, color: "rgba(255,150,50,1)", alpha: 0.6, flicker: true },
    { k: "glow", at: [0.735, 0.28], size: 0.05, color: "rgba(255,150,50,1)", alpha: 0.6, flicker: true },
    { k: "motes", r: [0.1, 0.12, 0.9, 0.45], n: 14, color: "#ffb347", size: 0.45, rise: 0.012, blink: 1.4 },
    { k: "motes", r: [0.02, 0.42, 0.98, 0.75], n: 16, color: "#d6ff7a", size: 0.6 },
    { k: "birds", r: [0.3, 0.1, 0.8, 0.35], every: 11, n: 2, color: "rgba(220,50,40,.95)", size: 1 }
  ]
};
