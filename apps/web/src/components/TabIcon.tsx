/** Цветная иконка вкладки магазина и рюкзака: картинка из набора снастей или маленький рисунок. */
const IMG: Record<string, string> = {
  hook: "/gear/hook_big.png",
  bait: "/gear/bait_worm.png",
  landing: "/gear/net_basic.png",
  chum: "/gear/chum_lakeland.png",
  boat: "/gear/boat_motor.png",
  pass: "/gear/pass_fish_farm.png",
  keepnet: "/fish/crucian.png"
};

const DRAW: Record<string, JSX.Element> = {
  rod: (
    <g>
      <path d="M4 21 L20 3" stroke="#8a5a2b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M4 21 L8 16.5" stroke="#3a2a1a" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M20 3 Q22 9 18.5 14" fill="none" stroke="#9fb3bd" strokeWidth="1" />
      <circle cx="18.5" cy="15.5" r="1.7" fill="#ff5a4d" />
    </g>
  ),
  reel: (
    <g>
      <circle cx="12" cy="13" r="8" fill="#9aa3ad" stroke="#4a525c" strokeWidth="1.2" />
      <circle cx="12" cy="13" r="4.6" fill="#dfe6ec" stroke="#6b7480" strokeWidth="1" />
      <circle cx="12" cy="13" r="1.5" fill="#4a525c" />
      <path d="M19 8 L22 5" stroke="#4a525c" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="22" cy="5" r="1.7" fill="#c9762b" />
      <path d="M10 3 h4 v3 h-4z" fill="#6b7480" />
    </g>
  ),
  line: (
    <g>
      <ellipse cx="12" cy="18.5" rx="8" ry="3" fill="#39424d" />
      <rect x="6" y="7" width="12" height="11.5" fill="#56c2e6" />
      {[9.5, 12, 14.5, 17].map((y) => <path key={y} d={`M6 ${y} Q12 ${y + 2} 18 ${y}`} fill="none" stroke="#2f93b8" strokeWidth=".8" />)}
      <ellipse cx="12" cy="7" rx="8" ry="3" fill="#4b5663" />
      <ellipse cx="12" cy="7" rx="2.6" ry="1" fill="#1c232b" />
    </g>
  ),
  food: (
    <g>
      <path d="M4 12 a8 8 0 0 0 16 0z" fill="#f2c36b" stroke="#a9742a" strokeWidth="1.1" />
      <path d="M3 12 h18" stroke="#a9742a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9 9 q-1.5 -2 0 -4 M13 9 q-1.5 -2 0 -4" fill="none" stroke="#b9c7d3" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  ),
  market: (
    <g>
      <path d="M4 10 h16 v10 h-16z" fill="#f3e3c4" stroke="#8a6a3f" strokeWidth="1.1" />
      <path d="M3 10 L5 4 h14 l2 6z" fill="#e2574c" stroke="#9c2f27" strokeWidth="1.1" />
      <path d="M8.3 4 L7.5 10 M12 4 v6 M15.7 4 L16.5 10" stroke="#fff" strokeWidth="1.3" />
      <rect x="10" y="14" width="4" height="6" fill="#8a6a3f" />
    </g>
  ),
  pearls: (
    <g>
      <path d="M3 13 q9 -9 18 0 q-9 9 -18 0z" fill="#e9eefc" stroke="#8d9ad6" strokeWidth="1.1" />
      <circle cx="12" cy="13" r="4.2" fill="#c9d3ff" stroke="#7f8fe0" strokeWidth="1" />
      <circle cx="10.6" cy="11.6" r="1.3" fill="#fff" />
    </g>
  ),
  mat: (
    <g>
      <path d="M5 9 L12 5 L19 9 V17 L12 21 L5 17z" fill="#c99a5b" stroke="#7a5a34" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M5 9 L12 13 L19 9 M12 13 V21" fill="none" stroke="#7a5a34" strokeWidth="1.1" />
      <path d="M8.5 7 L15.5 11" stroke="#f3dfb8" strokeWidth="1.4" />
    </g>
  )
};

export function TabIcon({ slot }: { slot: string }) {
  const src = IMG[slot];
  if (src) return <img className="tabicon" src={src} alt="" draggable={false} />;
  const d = DRAW[slot];
  return d ? <svg className="tabicon" viewBox="0 0 24 24" aria-hidden="true">{d}</svg> : null;
}
