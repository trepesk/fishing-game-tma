/** Маленький цветной значок у характеристики в карточке товара и у подвкладок магазина. */
const S = { fill: "none", stroke: "#fff", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const GLYPH: Record<string, { bg: string; d: JSX.Element }> = {
  weight: { bg: "#e58a2e", d: <g><circle cx="12" cy="7" r="2.4" {...S} /><path d="M7.5 10.5 h9 l2.5 9 h-14z" fill="#fff" /></g> },
  speed: { bg: "#e8b321", d: <path d="M13.5 3 L6 13.5 h5 L10 21 L18 10 h-5z" fill="#fff" /> },
  drag: { bg: "#3f8fd8", d: <g><path d="M12 3.5 L19 6 v5.5 c0 4.2 -3 7.3 -7 9 c-4 -1.7 -7 -4.8 -7 -9 V6z" fill="#fff" /><path d="M9 12 l2.2 2.2 L15.2 10" fill="none" stroke="#3f8fd8" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></g> },
  fits: { bg: "#43a85c", d: <g><path d="M10.5 13.5 a3.6 3.6 0 0 0 5.1 0 l3 -3 a3.6 3.6 0 0 0 -5.1 -5.1 l-1 1" {...S} /><path d="M13.5 10.5 a3.6 3.6 0 0 0 -5.1 0 l-3 3 a3.6 3.6 0 0 0 5.1 5.1 l1 -1" {...S} /></g> },
  eye: { bg: "#8a63d2", d: <g><path d="M3 12 q9 -9 18 0 q-9 9 -18 0z" fill="#fff" /><circle cx="12" cy="12" r="2.7" fill="#8a63d2" /></g> },
  spool: { bg: "#2aa5a0", d: <g><ellipse cx="12" cy="6.5" rx="7" ry="2.6" fill="#fff" /><path d="M5 11 q7 4 14 0 M5 15.5 q7 4 14 0" {...S} /></g> },
  pack: { bg: "#b07a45", d: <g><path d="M4.5 8.5 L12 5 l7.5 3.5 v8 L12 20 l-7.5 -3.5z" fill="#fff" /><path d="M4.5 8.5 L12 12 l7.5 -3.5 M12 12 v8" fill="none" stroke="#b07a45" strokeWidth="1.5" strokeLinejoin="round" /></g> },
  lure: { bg: "#d6567a", d: <g><path d="M5 12 q7 -8 14 0 q-7 8 -14 0z" fill="#fff" /><circle cx="15" cy="11.3" r="1.3" fill="#d6567a" /><path d="M3 9 l2 3 l-2 3" {...S} /></g> },
  hook: { bg: "#6d7b8a", d: <g><path d="M14 4 v10 a4.2 4.2 0 0 1 -8.4 0 v-1" {...S} strokeWidth={2.2} /><path d="M5.6 13 l-1.8 2.2 M5.6 13 l2.4 1.2" {...S} /><circle cx="14" cy="4.5" r="1.4" {...S} /></g> },
  clock: { bg: "#3f8fd8", d: <g><circle cx="12" cy="12" r="7.5" fill="#fff" /><path d="M12 7.5 V12 l3 2" fill="none" stroke="#3f8fd8" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></g> },
  spark: { bg: "#e8b321", d: <g><path d="M11 3 l1.9 5.6 L18.5 10.5 l-5.6 1.9 L11 18 l-1.9 -5.6 L3.5 10.5 l5.6 -1.9z" fill="#fff" /><path d="M18 15 l.8 2.2 l2.2 .8 l-2.2 .8 l-.8 2.2 l-.8 -2.2 l-2.2 -.8 l2.2 -.8z" fill="#fff" /></g> },
  reach: { bg: "#2aa5a0", d: <g><path d="M4 12 h16 M7.5 8 L4 12 l3.5 4 M16.5 8 L20 12 l-3.5 4" {...S} strokeWidth={2.1} /></g> },
  place: { bg: "#e0574f", d: <g><path d="M12 21 c-4.5 -5 -6.5 -8 -6.5 -11 a6.5 6.5 0 0 1 13 0 c0 3 -2 6 -6.5 11z" fill="#fff" /><circle cx="12" cy="10" r="2.4" fill="#e0574f" /></g> },
  fish: { bg: "#3aa0c9", d: <g><path d="M3.5 12 q6 -7 12 0 q-6 7 -12 0z" fill="#fff" /><path d="M15 12 l5.5 -4 v8z" fill="#fff" /><circle cx="7.5" cy="11.2" r="1.1" fill="#3aa0c9" /></g> },
  level: { bg: "#8a63d2", d: <path d="M12 3.5 l2.6 5.4 l5.9 .8 l-4.3 4.1 l1 5.9 L12 16.9 l-5.2 2.8 l1 -5.9 L3.5 9.7 l5.9 -.8z" fill="#fff" /> },
  have: { bg: "#b07a45", d: <g><path d="M6 10 a6 6 0 0 1 12 0 v8.5 a1.5 1.5 0 0 1 -1.5 1.5 h-9 A1.5 1.5 0 0 1 6 18.5z" fill="#fff" /><path d="M9.5 6 a2.5 2.5 0 0 1 5 0" {...S} /><path d="M9 13.5 h6 v3 h-6z" fill="none" stroke="#b07a45" strokeWidth="1.5" strokeLinejoin="round" /></g> },
  price: { bg: "#e8a51e", d: <g><circle cx="12" cy="12" r="7.6" fill="#fff" /><circle cx="12" cy="12" r="4.6" fill="none" stroke="#e8a51e" strokeWidth="1.6" /><path d="M12 9.8 v4.4" stroke="#e8a51e" strokeWidth="1.8" strokeLinecap="round" /></g> },
  pearl: { bg: "#7f8fe0", d: <g><circle cx="12" cy="12" r="7" fill="#fff" /><circle cx="9.6" cy="9.6" r="2" fill="#c9d1ff" /></g> },

  // Подвкладки: виды снастей
  float: { bg: "#e0574f", d: <g><path d="M12 2.5 v4 M12 17.5 v4" {...S} /><path d="M12 6 c3 2.5 3 9 0 12 c-3 -3 -3 -9.500 0 -12z" fill="#fff" /><path d="M9.900 11.500 h4.200" stroke="#e0574f" strokeWidth="1.800" /></g> },
  spin: { bg: "#3f8fd8", d: <g><path d="M7 4 c7 1 10 6 9 11 c-5 0 -9 -4 -9 -11z" fill="#fff" /><circle cx="9.800" cy="7.200" r="1.100" fill="#3f8fd8" /><path d="M16 15 l1.500 2 a2.400 2.400 0 1 1 -3.600 2" {...S} /></g> },
  sea: { bg: "#2aa5a0", d: <g><circle cx="12" cy="5.500" r="1.900" {...S} /><path d="M12 7.500 V20 M8.500 11 h7 M5 14 c.500 4 3.500 6 7 6 c3.500 0 6.500 -2 7 -6" {...S} /></g> },
  // Подвкладки: семейства лесок
  mono: { bg: "#43a85c", d: <path d="M4 16 c3 -9 6 -9 8 -4 c2 5 5 5 8 -4" {...S} strokeWidth={2.2} /> },
  fluoro: { bg: "#8a63d2", d: <path d="M4 16 c3 -9 6 -9 8 -4 c2 5 5 5 8 -4" {...S} strokeWidth={2.2} strokeDasharray="1.500 3.600" /> },
  braid: { bg: "#e58a2e", d: <g><path d="M4 9 c4 0 4 6 8 6 c4 0 4 -6 8 -6" {...S} /><path d="M4 15 c4 0 4 -6 8 -6 c4 0 4 6 8 6" {...S} /></g> }
};

export function FactIcon({ name }: { name: string }) {
  const g = GLYPH[name];
  if (!g) return null;
  return (
    <svg className="facticon" viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="7" fill={g.bg} />
      <g transform="translate(3.6 3.6) scale(.7)">{g.d}</g>
    </svg>
  );
}
