import { useEffect, useRef } from "react";
import { drawFloat, type FloatStyle } from "../floatArt";
import { AMBIENT, WATER, ambientOff, drawAmbient, type Rect } from "../ambient";

export interface SceneView {
  /** idle: ничего в воде; float: поплавок; bite: поплавок ныряет; fight: рыба на леске */
  mode: "idle" | "float" | "bite" | "fight";
  /** 0..1, насколько рыба (в бою) или приманка без поплавка далеко от берега */
  far: number;
  /** Без поплавка (спиннинг, море): леска уходит прямо в воду */
  bare?: boolean;
  /** Момент заброса (performance.now()): от него играет взмах удилища и полёт оснастки */
  castAt?: number;
  /** Скорость проводки приманки 0..1: за ней на воде идёт след, под водой блестит приманка */
  retrieve?: number;
  tension: number;
  surging: boolean;
}

/** Сцена водоёма на canvas. Читает состояние из ref, чтобы не перерисовывать React 60 раз в секунду. */
/**
 * Фон берётся из public/locations/<id>.jpg (вертикальный, 9:16). Если файла нет, фон рисуется кодом.
 */
/** Длительность анимации заброса и доля времени на замах назад */
const CAST_MS = 750, CAST_BACK = 0.38;

export function Scene({ view, palette, locationId, bgHorizon = 0.4, bgFocusX = 0.5, bottomInset = 0, rodTint, lineTint, rodSource, floatStyle, bgSrc }: {
  view: React.MutableRefObject<SceneView>; palette: number; locationId: string;
  /** Уже загруженный фон (blob-ссылка). null: фон ещё грузится, показываем миниатюру. undefined: Scene грузит фон сама */
  bgSrc?: string | null;
  /** Цвет простой линии вместо удилища, если rodSource не передан */
  rodTint?: string;
  /** Готовый рисунок удилища (нарисованный кодом): горизонтально, рукоять слева, ось по центру */
  rodSource?: HTMLCanvasElement;
  /** Цвет лески */
  lineTint?: string;
  /** Нарисованный поплавок (floatArt.ts); без него простой старый */
  floatStyle?: FloatStyle;
  /** Где на картинке горизонт (доля высоты) и какую часть по ширине держать в кадре */
  bgHorizon?: number; bgFocusX?: number;
  /** Высота панели с кнопкой поверх сцены: ниже неё поплавок и рыба не рисуются */
  bottomInset?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    let raf = 0;
    // Сначала показываем крошечную размытую миниатюру, полная картинка плавно проявляется поверх
    let thumb: HTMLImageElement | null = null;
    let full: HTMLImageElement | null = null;
    let fullAt = 0;
    const timg = new Image();
    // Нарисованный кодом фон показываем, только если картинки у локации нет совсем: иначе он мелькает при открытии
    let missing = 0;
    timg.onload = () => { thumb = timg; };
    timg.onerror = () => { missing++; };
    timg.src = `/locations/${locationId}.thumb.jpg`;
    const img = new Image();
    img.onload = () => { full = img; fullAt = performance.now(); };
    img.onerror = () => { missing++; };
    if (bgSrc !== null) img.src = bgSrc ?? `/locations/${locationId}.jpg`;
    const FADE_MS = 450;
    const rodImg = rodSource ?? null;
    const skies = [["#f6c98a", "#bfe0e6"], ["#9fd3e8", "#e3f3f2"], ["#27456b", "#c98a6b"]];
    const sky = skies[palette % skies.length]!;
    // Живой фон локации (ambient.ts): рябь, блики, огни, птицы. Без набора эффектов фон статичный.
    const ambient = ambientOff() ? undefined : AMBIENT[locationId];
    const bgRect: Rect = { x: 0, y: 0, bw: 0, bh: 0 };

    const draw = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = view.current;
      const time = now / 1000;
      let horizon = H * 0.38;
      const bottom = H - bottomInset;

      const fade = full ? Math.min(1, (now - fullAt) / FADE_MS) : 0;
      // Вписываем картинку с обрезкой по краям (как object-fit: cover). Масштаб: картинка закрывает
      // весь экран, а между горизонтом и панелью с кнопкой остаётся достаточно воды.
      const drawBg = (bg: HTMLImageElement, alpha: number) => {
        const target = Math.min(0.45, bgHorizon);
        const k = Math.max(W / bg.width, H / bg.height, ((1 - target) * H) / ((1 - bgHorizon) * bg.height));
        const bw = bg.width * k, bh = bg.height * k;
        const y = Math.min(0, Math.max(H - bh, target * H - bgHorizon * bh));
        const x = Math.min(0, Math.max(W - bw, W / 2 - bgFocusX * bw));
        ctx.globalAlpha = alpha;
        ctx.drawImage(bg, x, y, bw, bh);
        ctx.globalAlpha = 1;
        horizon = y + bgHorizon * bh;
        bgRect.x = x; bgRect.y = y; bgRect.bw = bw; bgRect.bh = bh;
      };
      if (thumb || full) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        if (thumb && fade < 1) drawBg(thumb, 1);
        if (full) drawBg(full, thumb ? fade : 1);
        if (full && ambient) drawAmbient(ctx, ambient, full, bgRect, W, H, time, thumb ? fade : 1, WATER[locationId]);
      } else if (missing < 2) {
        ctx.fillStyle = "#0e161e"; ctx.fillRect(0, 0, W, H);
      } else {
      const g = ctx.createLinearGradient(0, 0, 0, horizon);
      g.addColorStop(0, sky[0]!); g.addColorStop(1, sky[1]!);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon);

      // Дальний берег и лес
      ctx.fillStyle = "#3f6b5a";
      ctx.beginPath(); ctx.moveTo(0, horizon);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, horizon - 14 - 9 * Math.sin(x * 0.045) - 6 * Math.sin(x * 0.11 + 2));
      ctx.lineTo(W, horizon); ctx.fill();

      const wg = ctx.createLinearGradient(0, horizon, 0, H);
      wg.addColorStop(0, "#5fa9bd"); wg.addColorStop(1, "#0f3f55");
      ctx.fillStyle = wg; ctx.fillRect(0, horizon, W, H - horizon);

      // Рябь
      ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) {
        const y = horizon + 14 + i * i * (H - horizon) / 90;
        const x = ((i * 97 + time * (8 + i * 2)) % (W + 80)) - 40;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + i * 4, y); ctx.stroke();
      }

      // Камыш на ближнем берегу
      ctx.strokeStyle = "#2f5d3a"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        const x = 10 + i * 9, sway = Math.sin(time * 1.2 + i) * 4;
        ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + sway * 0.4, H - 50, x + sway, H - 80 - (i % 3) * 16); ctx.stroke();
      }

      }

      // Удилище из правого нижнего угла
      // В бою удилище поднимается тем выше, чем сильнее тянет игрок, и выгибается дугой; при поклёвке кончик клюёт вниз
      const pull = v.mode === "fight" ? Math.min(1, v.tension) : 0;
      const dip = v.mode === "bite" ? 10 : 0;
      // Заброс: удилище уходит назад и хлёстко возвращается, оснастка летит по дуге в точку заброса
      const ct = v.castAt ? (now - v.castAt) / CAST_MS : 2;
      const back = ct >= 1 ? 0 : ct < CAST_BACK ? Math.sin((ct / CAST_BACK) * Math.PI / 2) : Math.pow(Math.cos(((ct - CAST_BACK) / (1 - CAST_BACK)) * Math.PI / 2), 3);
      const tipX = W * 0.56 + pull * W * 0.07 - dip * 0.5 + back * W * 0.2, tipY = horizon - H * 0.09 - pull * H * 0.13 + dip - back * H * 0.1;
      // Ось удилища: кривая от рукояти (за правым нижним краем) к кончику
      const bx = W + 10, by = bottom + 40;
      const cx = W * (0.8 + pull * 0.08 + back * 0.12), cy = tipY + (bottom - tipY) * (0.25 - pull * 0.2);
      // Откуда выходит леска; у простой линии вместо удилища это сам кончик
      let lineX = tipX, lineY = tipY;
      if (rodImg) {
        // Картинка удилища лежит горизонтально рукоятью влево. Режем её на полоски и выкладываем вдоль кривой:
        // так нарисованное удилище гнётся вместе с осью. Ближняя часть крупнее дальней (перспектива).
        const N = 48;
        const px: number[] = [], py: number[] = [], cum: number[] = [0];
        for (let i = 0; i <= N; i++) {
          const q = i / N, u = 1 - q;
          px.push(u * u * bx + 2 * u * q * cx + q * q * tipX);
          py.push(u * u * by + 2 * u * q * cy + q * q * tipY);
          if (i > 0) cum.push(cum[i - 1]! + Math.hypot(px[i]! - px[i - 1]!, py[i]! - py[i - 1]!));
        }
        const total = cum[N]!;
        const base = rodImg.height * (total / rodImg.width);
        for (let i = 0; i < N; i++) {
          const f0 = cum[i]! / total, f1 = cum[i + 1]! / total;
          const seg = cum[i + 1]! - cum[i]!;
          const th = base * (2.3 - 1.2 * f0);
          ctx.save();
          ctx.translate(px[i]!, py[i]!);
          ctx.rotate(Math.atan2(py[i + 1]! - py[i]!, px[i + 1]! - px[i]!));
          ctx.scale(1, -1); // кольца смотрят в сторону воды
          ctx.drawImage(rodImg, f0 * rodImg.width, 0, Math.max(1, (f1 - f0) * rodImg.width), rodImg.height, 0, -th / 2, seg + 0.8, th);
          ctx.restore();
        }
        // Леска выходит из тюльпана: находим его на изогнутой оси по доле длины и сдвигаем поперёк оси
        // так же, как сдвинут рисунок полоски (с учётом её толщины и отражения по вертикали)
        const tf = Number(rodImg.dataset.tipX ?? rodImg.width) / rodImg.width;
        const tdy = Number(rodImg.dataset.tipY ?? rodImg.height / 2) - rodImg.height / 2;
        const target = tf * total;
        let k = 0;
        while (k < N - 1 && cum[k + 1]! < target) k++;
        const fr = Math.min(1, Math.max(0, (target - cum[k]!) / Math.max(1e-6, cum[k + 1]! - cum[k]!)));
        const ang = Math.atan2(py[k + 1]! - py[k]!, px[k + 1]! - px[k]!);
        const thT = base * (2.3 - 1.2 * (cum[k]! / total));
        const off = -tdy * (thT / rodImg.height); // scale(1,-1): вниз по холсту значит вверх по нормали
        lineX = px[k]! + (px[k + 1]! - px[k]!) * fr - Math.sin(ang) * off;
        lineY = py[k]! + (py[k + 1]! - py[k]!) * fr + Math.cos(ang) * off;
      } else {
        ctx.strokeStyle = rodTint ?? "#3b2a1c"; ctx.lineWidth = 5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cx, cy, tipX, tipY); ctx.stroke();
      }

      if (v.mode !== "idle" || v.castAt) {
        let fx = W * 0.34, fy = horizon + (bottom - horizon) * 0.5;
        // Насколько поплавок утоплен (пиксели): при поклёвке он ныряет, а вода остаётся на месте
        let sink = 0;
        if (v.mode === "fight") {
          const k = Math.min(1, Math.max(0, v.far));
          fy = bottom - 14 - (bottom - 14 - horizon - 22) * k;
          fx = W * 0.45 + Math.sin(time * (v.surging ? 7 : 2.2)) * W * (v.surging ? 0.16 : 0.07);
        } else if (v.bare) {
          // Приманка без поплавка: точка входа лески в воду, у спиннинга она идёт к берегу
          const k = Math.min(1, Math.max(0, v.far));
          if (k > 0) { fy = bottom - 14 - (bottom - 14 - horizon - 22) * k; fx = W * 0.42; }
        } else if (v.mode === "bite") {
          if (floatStyle) { fy += Math.sin(time * 2) * 1.5; sink = 9 + Math.sin(time * 22) * 4; }
          else fy += 9 + Math.sin(time * 22) * 4;
        } else {
          fy += Math.sin(time * 2) * (floatStyle ? 1.5 : 2.5);
        }

        // Пока идёт заброс, оснастка висит у кончика, потом летит по дуге к своей точке
        const landing = ct < 1;
        if (landing) {
          const lx = fx, ly = fy;
          const u = ct < CAST_BACK ? 0 : (ct - CAST_BACK) / (1 - CAST_BACK);
          const e = 1 - (1 - u) * (1 - u);
          fx = lineX - 3 + (lx - lineX + 3) * e;
          fy = lineY + 24 * (1 - u) + (ly - lineY) * e - Math.sin(Math.PI * u) * H * 0.07;
        }
        // Нарисованный поплавок: сначала круги на воде и он сам, потом леска к его ушку
        const fancy = floatStyle && v.mode !== "fight" && !v.bare;
        let endX = fx, endY = fy;
        if (fancy) {
          const s = 1.45 * Math.min(1.35, Math.max(0.85, W / 390));
          if (!landing) {
            ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.4;
            const r = v.mode === "bite" ? 10 + ((time * 40) % 26) : 11 + Math.sin(time * 2) * 1.5;
            ctx.beginPath(); ctx.ellipse(fx, fy + 1, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
          }
          const tilt = landing ? -0.5 * (1 - Math.min(1, Math.max(0, (ct - CAST_BACK) / (1 - CAST_BACK)))) : v.mode === "bite" ? Math.sin(time * 17) * 0.08 : Math.sin(time * 1.3) * 0.03;
          const at = drawFloat(ctx, floatStyle, fx, fy, s, sink / s, time, tilt, landing);
          endX = at.x; endY = at.y;
        }
        // Леска: провисает, когда натяжение слабое
        const sag = landing ? 3 : v.mode === "fight" ? (1 - Math.min(1, v.tension)) * 50 : v.bare ? (v.mode === "bite" ? 4 : 16) : 36;
        ctx.strokeStyle = v.mode === "fight" && v.tension > 0.85 ? "#ffb3a6" : lineTint ?? "rgba(255,255,255,.85)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(lineX, lineY); ctx.quadraticCurveTo((lineX + endX) / 2, (lineY + endY) / 2 + sag, endX, endY); ctx.stroke();

        if (v.mode === "fight") {
          // Круги и всплеск над рыбой
          ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2;
          const r = 8 + ((time * 26) % 22);
          ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
          if (v.surging) {
            ctx.fillStyle = "rgba(255,255,255,.9)";
            for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(fx + Math.sin(time * 30 + i * 2) * 14, fy - 6 - ((time * 60 + i * 9) % 18), 2.2, 0, Math.PI * 2); ctx.fill(); }
          }
        } else if (v.bare) {
          // Круги там, где леска входит в воду; при поклёвке всплеск
          const hit = v.mode === "bite";
          const sp = !hit && !landing ? v.retrieve ?? 0 : 0;
          if (sp > 0.02) {
            // След от приманки: расходящиеся «усы» позади точки входа лески (в сторону от берега)
            for (let i = 0; i < 5; i++) {
              const k = ((time * (1.2 + sp * 2.5) + i / 5) % 1);
              const back = 6 + k * (18 + sp * 40);
              ctx.strokeStyle = `rgba(255,255,255,${(1 - k) * (0.25 + sp * 0.45)})`; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(fx - back * 0.55, fy - back * 0.32); ctx.quadraticCurveTo(fx, fy - back * 0.12, fx + back * 0.55, fy - back * 0.32); ctx.stroke();
            }
            // Блик приманки под водой, играет из стороны в сторону
            const wob = Math.sin(time * (8 + sp * 14)) * (2 + sp * 3);
            ctx.fillStyle = `rgba(230,240,250,${0.35 + sp * 0.4})`;
            ctx.beginPath(); ctx.ellipse(fx + wob, fy + 5, 3.2, 1.4, wob * 0.15, 0, Math.PI * 2); ctx.fill();
          }
          if (landing) { ctx.fillStyle = "#e8edf2"; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill(); }
          ctx.strokeStyle = landing ? "transparent" : hit ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.5)"; ctx.lineWidth = hit ? 2 : 1.4;
          const r = hit ? 8 + ((time * 46) % 26) : 5 + ((time * 9) % 9);
          ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
          if (hit) {
            ctx.fillStyle = "rgba(255,255,255,.9)";
            for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(fx + Math.sin(time * 30 + i * 2) * 12, fy - 5 - ((time * 60 + i * 9) % 16), 2, 0, Math.PI * 2); ctx.fill(); }
          }
        } else if (!fancy) {
          // Поплавок
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(fx, fy, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e5432d"; ctx.beginPath(); ctx.ellipse(fx, fy - 5, 5, 6, 0, Math.PI, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#e5432d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy - 10); ctx.lineTo(fx, fy - 20); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5;
          const r = v.mode === "bite" ? 10 + ((time * 40) % 26) : 12;
          if (!landing) { ctx.beginPath(); ctx.ellipse(fx, fy + 6, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke(); }
        }
        // Всплеск в момент приводнения
        if (ct >= 1 && ct < 1.7 && v.mode !== "fight") {
          const k = (ct - 1) / 0.7;
          ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(fx, fy + (v.bare ? 0 : 6), 8 + k * 30, (8 + k * 30) * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [view, palette, locationId, bgHorizon, bgFocusX, bottomInset, rodTint, lineTint, rodSource, floatStyle, bgSrc]);

  return <canvas ref={ref} className="scene" />;
}
