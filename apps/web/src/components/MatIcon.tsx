import { MATERIAL_BY_ID, VALUABLE_BY_ID } from "@bite/shared";

/** Значок материала: цветной камешек, у редких с блеском. Для ценностей: гранёный артефакт или билет-пропуск. */
export function MatIcon({ id, size = 40 }: { id: string; size?: number }) {
  const v = VALUABLE_BY_ID[id];
  if (v) return <ValIcon id={id} kind={v.kind} tint={v.tint} size={size} />;
  const m = MATERIAL_BY_ID[id];
  if (!m) return null;
  return (
    <svg className="maticon" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <radialGradient id={`mg-${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".35" stopColor={m.tint} />
          <stop offset="1" stopColor={m.tint} stopOpacity=".75" />
        </radialGradient>
      </defs>
      <path d="M20 4c8 0 15 5 15 14 0 10-7 18-15 18S5 28 5 18C5 9 12 4 20 4z" fill={`url(#mg-${id})`} stroke="rgba(0,0,0,.25)" strokeWidth="1.2" />
      {m.rare && <path d="M29 7l1.4 3 3 1.4-3 1.4L29 16l-1.4-3.2-3-1.4 3-1.4z" fill="#fff" opacity=".9" />}
      {m.source === "fish" && <path d="M12 21c4-5 12-5 16 0-4 5-12 5-16 0zm16 0l4-3v6z" fill="rgba(255,255,255,.55)" />}
    </svg>
  );
}

function ValIcon({ id, kind, tint, size }: { id: string; kind: "artifact" | "ticket"; tint: string; size: number }) {
  if (kind === "ticket") {
    return (
      <svg className="maticon" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
        <path d="M5 11h30v6a3 3 0 0 0 0 6v6H5v-6a3 3 0 0 0 0-6z" fill={tint} stroke="rgba(0,0,0,.3)" strokeWidth="1.2" />
        <path d="M14 11v18" stroke="rgba(255,255,255,.7)" strokeWidth="1.2" strokeDasharray="2 2" />
        <circle cx="25" cy="20" r="4.5" fill="#fff" opacity=".85" />
        <circle cx="25" cy="20" r="2" fill="#b9c7ff" />
      </svg>
    );
  }
  return (
    <svg className="maticon" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={`vg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".7" />
          <stop offset=".4" stopColor={tint} />
          <stop offset="1" stopColor={tint} stopOpacity=".7" />
        </linearGradient>
      </defs>
      <path d="M20 3l14 11-14 23L6 14z" fill={`url(#vg-${id})`} stroke="rgba(0,0,0,.3)" strokeWidth="1.2" />
      <path d="M6 14h28M20 3l-6 11 6 23 6-23z" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1" />
      <path d="M31 4l1.2 2.6 2.6 1.2-2.6 1.2L31 12l-1.2-3-2.6-1.2 2.6-1.2z" fill="#fff" />
    </svg>
  );
}
