/**
 * Необычные раскраски для снастей за жемчуг: общие для катушек (reelArt.ts) и удилищ (rodArt.ts).
 * Рисуют поверх основного цвета внутри уже заданного клипа.
 */
export type Paint =
  /** Перламутр: переливы розового, голубого и сиреневого, как у раковины */
  | "pearl"
  /** Анодированный градиент из основного цвета во второй */
  | "gradient"
  /** Чешуя, как у рыбы */
  | "scales"
  /** Дамасская сталь: текучие светлые и тёмные волны */
  | "damascus";

export interface PaintSpec { paint?: Paint; /** второй цвет для градиента и чешуи */ second?: string }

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

/** horizontal: градиент вдоль длинной стороны (для бланка удилища) */
export function paintSurface(ctx: CanvasRenderingContext2D, p: PaintSpec, base: string, x: number, y: number, w: number, h: number, horizontal = false) {
  if (!p.paint) return;
  ctx.save();
  const second = p.second ?? "#ffffff";
  switch (p.paint) {
    case "pearl": {
      ctx.fillStyle = "#f4f1ec"; ctx.fillRect(x, y, w, h);
      const bands = ["#ffd6e8", "#cdeffd", "#e3d4ff", "#fff3cc", "#d4fff0"];
      const step = horizontal ? 46 : 22;
      const n = Math.ceil((horizontal ? w : w + h) / step) + 2;
      for (let i = 0; i < n; i++) {
        const c = bands[i % bands.length]!;
        const g = horizontal ? ctx.createLinearGradient(x + i * step - step, 0, x + i * step + step, 0) : ctx.createLinearGradient(x + i * step - step, y, x + i * step - step + h, y + h);
        g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.5, rgba(c, 0.85)); g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      }
      // нежные волны перламутра
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        const yy = y + (h * (i + 0.5)) / 8;
        ctx.moveTo(x, yy);
        for (let xx = x; xx <= x + w; xx += 8) ctx.lineTo(xx, yy + Math.sin((xx - x) / (horizontal ? 30 : 9) + i) * (horizontal ? 1 : 2.4));
        ctx.stroke();
      }
      if (base !== "#ffffff") { ctx.globalAlpha = 0.18; ctx.fillStyle = base; ctx.fillRect(x, y, w, h); }
      break;
    }
    case "gradient": {
      const g = horizontal ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, base); g.addColorStop(horizontal ? 0.85 : 1, second);
      if (horizontal) g.addColorStop(1, second);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      // металлическая искра анодировки
      ctx.fillStyle = "rgba(255,255,255,.07)";
      for (let i = 0; i < (w * h) / 60; i++) ctx.fillRect(x + ((i * 9301 + 49297) % 233280) / 233280 * w, y + ((i * 4253 + 1171) % 99991) / 99991 * h, 1, 1);
      break;
    }
    case "scales": {
      ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
      const r = horizontal ? Math.max(4, h * 0.3) : 7;
      for (let row = 0; row * r * 0.7 < h + r; row++) {
        for (let col = 0; col * r < w + r * 2; col++) {
          const cx = x + col * r * 1.0 + (row % 2 ? r * 0.5 : 0), cy = y + row * r * 0.7;
          const g = ctx.createRadialGradient(cx, cy + r * 0.2, r * 0.1, cx, cy, r);
          g.addColorStop(0, tone(base, 0.25)); g.addColorStop(0.8, base); g.addColorStop(1, second);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI); ctx.fill();
          ctx.strokeStyle = rgba(second, 0.85); ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI); ctx.stroke();
        }
      }
      break;
    }
    case "damascus": {
      ctx.fillStyle = tone(base, -0.1); ctx.fillRect(x, y, w, h);
      const n = horizontal ? 7 : 16;
      for (let i = 0; i < n; i++) {
        ctx.strokeStyle = i % 2 ? rgba("#ffffff", 0.32) : "rgba(0,0,0,.28)"; ctx.lineWidth = horizontal ? 1.2 : 1.6;
        ctx.beginPath();
        const yy = y + (h * i) / (n - 1);
        for (let xx = x; xx <= x + w; xx += 2) {
          const k = (xx - x) / (horizontal ? 40 : 14);
          const py = yy + Math.sin(k + i * 0.7) * (horizontal ? h * 0.18 : 5) + Math.sin(k * 2.3 + i) * (horizontal ? h * 0.08 : 2);
          xx === x ? ctx.moveTo(xx, py) : ctx.lineTo(xx, py);
        }
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}
