import { MATERIAL_BY_ID } from "@bite/shared";

/** Значок материала: цветной камешек, у редких с блеском */
export function MatIcon({ id, size = 40 }: { id: string; size?: number }) {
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
