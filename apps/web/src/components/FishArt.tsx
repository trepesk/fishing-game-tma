import { useState } from "react";
import { Pic } from "./Loading";

/** Картинка рыбы из /fish/<id>.png. Пока грузится, на её месте блик; если картинки нет, ничего не рисует. */
export function FishArt({ id, width = 96, hidden = false }: { id: string; width?: number; hidden?: boolean }) {
  const [bad, setBad] = useState<string | null>(null);
  if (bad === id) return null;
  return <Pic src={`/fish/${id}.png`} className={hidden ? "fishart unknown" : "fishart"} ph={{ w: width, h: Math.round(width * 0.5), shape: "fish" }}
    style={{ width, flex: "none" }} imgStyle={{ width: "100%", height: "auto", maxHeight: width * 0.62, objectFit: "contain" }} onError={() => setBad(id)} />;
}
