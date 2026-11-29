import { FISH_BY_ID, sellPrice } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { FishArt } from "../components/FishArt";

export function KeepnetScreen(props: ScreenProps) {
  return (
    <div className="list">
      <Keepnet {...props} />
    </div>
  );
}

function Keepnet({ state, t, run }: ScreenProps) {
  const lang = state.player.lang;
  if (!state.keepnet.length) return <div className="empty inlist">{t("emptyKeepnet")}</div>;

  // Цена с учётом «насыщения» скупщика: считаем в том же порядке, что и сервер (от тяжёлых к лёгким)
  const sold = { ...state.soldToday };
  const priced = [...state.keepnet].sort((a, b) => b.weightKg - a.weightKg).map((c) => {
    const fish = FISH_BY_ID[c.fishId]!;
    const n = sold[c.fishId] ?? 0;
    sold[c.fishId] = n + 1;
    return { ...c, fish, price: sellPrice(fish, c.weightKg, c.locationId, n) };
  });
  const total = priced.reduce((s, c) => s + c.price, 0);

  return <>
    <button className="big" onClick={() => run(() => api.sell("all"))}>{t("sellAll")} · {total}</button>
    {priced.map((c) => (
      <div className="row" key={c.id}>
        <FishArt id={c.fishId} width={64} />
        <span style={{ flex: 1 }}><b>{c.fish.name[lang]}</b><small>{c.weightKg.toFixed(2)} {t("kg")}</small></span>
        <button className="mini" onClick={() => run(() => api.sell([c.id]))}>{t("sell")} · {c.price}</button>
      </div>
    ))}
  </>;
}
