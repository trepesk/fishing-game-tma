/** Детерминированный генератор (mulberry32). Одинаковый сид даёт одинаковую последовательность на клиенте и сервере. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted<T>(items: T[], weightOf: (x: T) => number, r: number): T | undefined {
  const total = items.reduce((s, x) => s + Math.max(0, weightOf(x)), 0);
  if (total <= 0) return undefined;
  let v = r * total;
  for (const x of items) {
    v -= Math.max(0, weightOf(x));
    if (v <= 0) return x;
  }
  return items[items.length - 1];
}
