import { useEffect, useState } from "react";

/**
 * Загрузка картинки с процентами: fetch по частям, готовая картинка хранится как blob-ссылка.
 * Последние несколько фонов держим в памяти, чтобы возврат на локацию был мгновенным.
 */
const done = new Map<string, string>();
const running = new Map<string, { promise: Promise<string | null>; listeners: Set<(p: number) => void> }>();
const KEEP = 6;

export function loadImage(url: string, onProgress?: (p: number) => void): Promise<string | null> {
  const ready = done.get(url);
  if (ready) { onProgress?.(100); return Promise.resolve(ready); }
  const cur = running.get(url);
  if (cur) { if (onProgress) cur.listeners.add(onProgress); return cur.promise; }
  const listeners = new Set<(p: number) => void>(onProgress ? [onProgress] : []);
  const emit = (p: number) => listeners.forEach((f) => f(p));
  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const total = Number(res.headers.get("content-length")) || 0;
      let blob: Blob;
      if (res.body && total) {
        const reader = res.body.getReader();
        const parts: Uint8Array[] = [];
        let got = 0;
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          parts.push(value); got += value.length;
          emit(Math.min(99, Math.round((got / total) * 100)));
        }
        blob = new Blob(parts as BlobPart[], { type: res.headers.get("content-type") ?? "image/jpeg" });
      } else {
        blob = await res.blob();
      }
      // Убедимся, что это действительно картинка (а не index.html от dev-сервера)
      if (!blob.type.startsWith("image/")) return null;
      const src = URL.createObjectURL(blob);
      done.set(url, src);
      if (done.size > KEEP) { const [old, s] = done.entries().next().value!; done.delete(old); URL.revokeObjectURL(s); }
      emit(100);
      return src;
    } catch {
      return null;
    } finally {
      running.delete(url);
    }
  })();
  running.set(url, { promise, listeners });
  return promise;
}

/** Фон локации: src появится, когда картинка загрузится; failed, если её нет или сеть упала */
export function useLocationBg(id: string): { src: string | null; progress: number; failed: boolean } {
  const url = `/locations/${id}.jpg`;
  const [st, setSt] = useState(() => ({ id, src: done.get(url) ?? null, progress: done.has(url) ? 100 : 0, failed: false }));
  useEffect(() => {
    let alive = true;
    const cached = done.get(url);
    setSt({ id, src: cached ?? null, progress: cached ? 100 : 0, failed: false });
    if (cached) return;
    loadImage(url, (p) => { if (alive) setSt((s) => ({ ...s, progress: p })); })
      .then((src) => { if (alive) setSt({ id, src, progress: 100, failed: !src }); });
    return () => { alive = false; };
  }, [id, url]);
  // Пока эффект не догнал новую локацию, не показываем старый фон
  return st.id === id ? st : { src: null, progress: 0, failed: false };
}
