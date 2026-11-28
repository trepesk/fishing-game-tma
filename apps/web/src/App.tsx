import { useCallback, useEffect, useState } from "react";
import { t as tr, type MsgKey } from "@bite/shared";
import { api, ApiError, type GameState } from "./api";
import { FishingScreen } from "./screens/FishingScreen";
import { KeepnetScreen } from "./screens/KeepnetScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { BagScreen } from "./screens/BagScreen";
import { Icon } from "./components/Icon";

/** Варианты оформления: три современных и прежний «дерево и латунь» */
export const UI_STYLES = ["tg", "glass", "pro", "wood"] as const;
export type UiStyle = (typeof UI_STYLES)[number];
function initialUi(): UiStyle {
  const q = new URLSearchParams(location.search).get("ui") ?? localStorage.getItem("ui");
  return (UI_STYLES as readonly string[]).includes(q ?? "") ? (q as UiStyle) : "tg";
}

type Tab = "fish" | "keepnet" | "bag" | "shop" | "profile";
const TABS: { id: Tab; label: MsgKey }[] = [
  { id: "fish", label: "tabFish" },
  { id: "keepnet", label: "tabKeepnet" },
  { id: "bag", label: "tabBag" },
  { id: "shop", label: "tabShop" },
  { id: "profile", label: "tabProfile" }
];

export interface ScreenProps {
  state: GameState;
  setState: (s: GameState) => void;
  t: (k: MsgKey) => string;
  /** Выполняет запрос, обновляет состояние, показывает ошибку */
  ui: UiStyle;
  setUi: (u: UiStyle) => void;
  run: <T>(fn: () => Promise<{ result: T; state: GameState }>) => Promise<T | undefined>;
}

export function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [tab, setTab] = useState<Tab>("fish");
  const [busy, setBusy] = useState(false); // идёт заброс или бой: вкладки заблокированы
  const [error, setError] = useState<string | null>(null);
  const [ui, setUi] = useState<UiStyle>(initialUi);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ui = ui;
    if (ui === "wood") delete root.dataset.modern; else root.dataset.modern = "";
    localStorage.setItem("ui", ui);
  }, [ui]);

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

  const props: ScreenProps = { state, setState, t, run, ui, setUi };
  const p = state.player;
  const errText: Record<string, MsgKey> = { no_bait: "noBait" };

  return (
    <div className="app">
      <header className="top">
        <span className="pill">{t("level")} {p.level}</span>
        <span className="xpbar" aria-label={t("xp")}>
          <i style={{ width: `${Math.min(100, ((p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart)) * 100)}%` }} />
        </span>
        <span className="pill coin">{p.coins}</span>
        <span className="pill pearl">{p.pearls}</span>
      </header>

      <main className="screen">
        {tab === "fish" && <FishingScreen {...props} setBusy={setBusy} />}
        {tab === "keepnet" && <KeepnetScreen {...props} />}
        {tab === "bag" && <BagScreen {...props} />}
        {tab === "shop" && <ShopScreen {...props} />}
        {tab === "profile" && <ProfileScreen {...props} />}
      </main>

      {error && <div className="toast" role="alert">{errText[error] ? t(errText[error]!) : `${t("error")}: ${error}`}</div>}

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={tab === x.id ? "on" : ""} disabled={busy && x.id !== "fish"} onClick={() => setTab(x.id)}>
            <span className="ico">{ui === "wood" ? <img src={`/ui/tab-${x.id}.png`} alt="" draggable={false} /> : <Icon name={x.id} />}{x.id === "keepnet" && state.keepnet.length > 0 && <b>{state.keepnet.length}</b>}</span>
            {t(x.label)}
          </button>
        ))}
      </nav>
    </div>
  );
}
