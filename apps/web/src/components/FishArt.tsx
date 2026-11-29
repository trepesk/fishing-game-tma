import { useState } from "react";

/** Картинка рыбы из /fish/<id>.png. Пока картинки нет, ничего не рисует. */
export function FishArt({ id, width = 96 }: { id: string; width?: number }) {
  const [bad, setBad] = useState<string | null>(null);
  if (bad === id) return null;
  return <img className="fishart" src={`/fish/${id}.png`} alt="" draggable={false} style={{ width, height: "auto", maxHeight: width * 0.62, objectFit: "contain", flex: "none" }} onError={() => setBad(id)} />;
}
