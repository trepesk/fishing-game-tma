const PATHS = {
  // крючок с колечком, рисунок отцентрован в клетке 24×24
  fish: "M15.25 7v8.5a4 4 0 0 1-8 0v-3.25l2.5 2.5M15.25 7a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  // садок: обруч и сетка
  keepnet: "M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0 3 12c.4 1 2.4 2 5 2s4.6-1 5-2l3-12M9 10l1.5 10M15 10l-1.5 10M6 14.5c2 .8 4 1 6 1s4-.2 6-1",
  // рюкзак
  bag: "M8 7V6a4 4 0 0 1 8 0v1M6 21h12a2 2 0 0 0 2-2v-7a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v7a2 2 0 0 0 2 2Zm3-6h6v6H9v-6Zm0-4h6",
  // прилавок магазина
  shop: "M4 9 5.5 4h13L20 9M4 9v1.5a2.65 2.65 0 0 0 5.3 0 2.7 2.700 0 0 0 5.4 0 2.65 2.65 0 0 0 5.3 0V9M4 9h16M5.5 13v7h13v-7M10 20v-4h4v4",
  // домик с флажком: постройки
  build: "M3 21h18M5 21V11l7-5 7 5v10M9 21v-6h6v6M12 6V2l4 1.5L12 5",
  // кубок
  cup: "M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4m-4 3v4m-4 3h8m-6 0 .5-3h3l.5 3",
  // свиток заданий с галочкой
  quests: "M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h6m-6 4h3m1.5 3 1.5 1.5 3-3.5",
  // домик: главная
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z",
  // профиль
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0"
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
