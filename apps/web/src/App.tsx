import { useCallback, useEffect, useState } from "react";
import { t as tr, type MsgKey } from "@bite/shared";
import { api, ApiError, type GameState, type TournamentInfo } from "./api";
import { TournamentsScreen } from "./screens/TournamentsScreen";
import { FishingScreen } from "./screens/FishingScreen";
import { KeepnetScreen } from "./screens/KeepnetScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { BagScreen } from "./screens/BagScreen";
import { Icon } from "./components/Icon";


type Tab = "fish" | "keepnet" | "bag" | "shop" | "cup" | "profile";
/** Турнир, в зачёт которого игрок сейчас ловит */
export type ActiveTournament = Pick<TournamentInfo, "id" | "title" | "rules" | "endsAt">;
const TABS: { id: Tab; label: MsgKey }[] = [
  { id: "fish", label: "tabFish" },
  { id: "keepnet", label: "tabKeepnet" },
  { id: "bag", label: "tabBag" },
  { id: "shop", label: "tabShop" },
  { id: "cup", label: "tabCup" },
  { id: "profile", label: "tabProfile" }
];

export interface ScreenProps {
  state: GameState;
  setState: (s: GameState) => void;
  t: (k: MsgKey) => string;
  /** Выполняет запрос, обновляет состояние, показывает ошибку */
  run: <T>(fn: () => Promise<{ result: T; state: GameState }>) => Promise<T | undefined>;
}

export function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [tab, setTab] = useState<Tab>("fish");
  const [busy, setBusy] = useState(false); // идёт заброс или бой: вкладки заблокированы
  const [error, setError] = useState<string | null>(null);
  const [tour, setTour] = useState<ActiveTournament | null>(null);

  useEffect(() => {
    api.auth().then(setState).catch((e) => setError(e instanceof ApiError ? e.code : "network"));
  }, []);

  useEffect(() => {
    if (!error || !state) return;
    const id = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(id);
  }, [error, state]);

  const lang = state?.player.lang ?? "en";
  const t = useCallback((k: MsgKey) => tr(lang, k), [lang]);

  const run = useCallback<ScreenProps["run"]>(async (fn) => {
    try {
      const res = await fn();
      setState(res.state);
      return res.result;
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "network");
      return undefined;
    }
  }, []);

  if (!state) return <div className="splash">{error ? `Error: ${error}` : "Bite Spot…"}</div>;

  const props: ScreenProps = { state, setState, t, run };
  const p = state.player;
  const errText: Record<string, MsgKey> = { no_bait: "noBait", bait_mismatch: "baitMismatch", reel_mismatch: "reelMismatch", water_mismatch: "needSeaRod", boat_required: "needBoat", pass_expired: "passExpired", pass_required: "passExpired" };

  return (
    <div className="app" data-tab={tab}>
      <header className="top">
        <span className="pill">{t("level")} {p.level}</span>
        <span className="xpbar" aria-label={t("xp")}>
          <i style={{ width: `${Math.min(100, ((p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart)) * 100)}%` }} />
        </span>
        <span className="pill coin">{p.coins.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>
        <span className="pill pearl">{p.pearls}</span>
      </header>

      <main className="screen">
        {tab === "fish" && <FishingScreen {...props} setBusy={setBusy} tour={tour} setTour={setTour} />}
        {tab === "keepnet" && <KeepnetScreen {...props} />}
        {tab === "bag" && <BagScreen {...props} />}
        {tab === "shop" && <ShopScreen {...props} />}
        {tab === "cup" && <TournamentsScreen {...props} onFish={(t) => { setTour(t); setTab("fish"); }} />}
        {tab === "profile" && <ProfileScreen {...props} />}
      </main>

      {error && <div className="toast" role="alert">{errText[error] ? t(errText[error]!) : `${t("error")}: ${error}`}</div>}

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={tab === x.id ? "on" : ""} disabled={busy && x.id !== "fish"} onClick={() => setTab(x.id)}>
            <span className="ico"><Icon name={x.id} />{x.id === "keepnet" && state.keepnet.length > 0 && <b>{state.keepnet.length}</b>}</span>
            {t(x.label)}
          </button>
        ))}
      </nav>
    </div>
  );
}
