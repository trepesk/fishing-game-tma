import { useCallback, useEffect, useState } from "react";
import { LOCATION_BY_ID, t as tr, type MsgKey } from "@bite/shared";
import { api, ApiError, type GameState, type TournamentInfo } from "./api";
import { TournamentsScreen } from "./screens/TournamentsScreen";
import { FishingScreen } from "./screens/FishingScreen";
import { KeepnetScreen } from "./screens/KeepnetScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { BagScreen } from "./screens/BagScreen";
import { Icon } from "./components/Icon";
import { Splash } from "./components/Loading";
import { loadImage } from "./loader";


type Tab = "fish" | "keepnet" | "bag" | "shop" | "cup" | "profile";
/** Турнир, в зачёт которого игрок сейчас ловит */
export type ActiveTournament = Pick<TournamentInfo, "id" | "title" | "rules" | "endsAt">;
/** Нижняя панель: «Рыбалка» в центре и выделена, профиль открывается из шапки */
const TABS: { id: Exclude<Tab, "profile">; label: MsgKey }[] = [
  { id: "keepnet", label: "tabKeepnet" },
  { id: "bag", label: "tabBag" },
  { id: "fish", label: "tabFish" },
  { id: "shop", label: "tabShop" },
  { id: "cup", label: "tabCup" }
];
/** Вид главной кнопки (демо, выбирается ?nav=a|b|c|c1|c2|c3|d1|d2|d3|e1|e2) */
const NAV = (() => { const v = new URLSearchParams(location.search).get("nav") ?? ""; return ["b", "c", "c1", "c2", "c3", "d1", "d2", "d3", "e1", "e2"].includes(v) ? v : "a"; })();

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

  // Экран запуска: вход (до 40%), затем фон текущей локации (до 100%), чтобы рыбалка открылась сразу с картинкой
  const [boot, setBoot] = useState<{ progress: number; step: MsgKey; done: boolean }>({ progress: 3, step: "loadConnect", done: false });
  const [tip] = useState(() => `tip${1 + Math.floor(Math.random() * 5)}` as MsgKey);
  useEffect(() => {
    let alive = true;
    // Пока ждём сервер, полоска медленно ползёт к 35%
    const creep = setInterval(() => setBoot((b) => (b.step === "loadConnect" && b.progress < 35 ? { ...b, progress: b.progress + 2 } : b)), 120);
    api.auth().then((s) => {
      if (!alive) return;
      clearInterval(creep);
      setState(s);
      const loc = LOCATION_BY_ID[s.player.locationId];
      setBoot({ progress: 40, step: "loadLocation", done: false });
      const finish = () => { if (alive) setBoot((b) => ({ ...b, progress: 100, done: true })); };
      // Медленная сеть не держит игрока на заставке дольше 6 с: дальше фон догрузится на экране рыбалки
      const cap = setTimeout(finish, 6000);
      if (!loc) { finish(); return; }
      void loadImage(`/locations/${loc.art ?? loc.id}.jpg`, (p) => { if (alive) setBoot((b) => ({ ...b, progress: Math.max(b.progress, 40 + Math.round(p * 0.6)) })); })
        .then(() => { clearTimeout(cap); finish(); });
    }).catch((e) => { clearInterval(creep); setError(e instanceof ApiError ? e.code : "network"); });
    return () => { alive = false; clearInterval(creep); };
  }, []);

  useEffect(() => {
    if (!error || !state) return;
    const id = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(id);
  }, [error, state]);

  const lang = state?.player.lang ?? (navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en");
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

  if (!state || !boot.done) {
    return <Splash title={t("appName")} progress={boot.progress} step={error && !state ? `${t("error")}: ${error}` : t(boot.step)} tipLabel={t("tipLabel")} tip={t(tip)} />;
  }

  const props: ScreenProps = { state, setState, t, run };
  const p = state.player;
  const errText: Record<string, MsgKey> = { no_bait: "noBait", bait_mismatch: "baitMismatch", reel_mismatch: "reelMismatch", water_mismatch: "needSeaRod", boat_required: "needBoat", pass_expired: "passExpired", pass_required: "passExpired" };

  return (
    <div className="app" data-tab={tab} data-nav={NAV}>
      <header className="top">
        <button className={`me${tab === "profile" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "profile" ? "fish" : "profile")} aria-label={t("tabProfile")}>
          <Icon name="profile" />
        </button>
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
          <button key={x.id} className={`${tab === x.id ? "on" : ""}${x.id === "fish" ? " main" : ""}`} aria-label={t(x.label)} disabled={busy && x.id !== "fish"} onClick={() => setTab(x.id)}>
            <span className="ico"><Icon name={x.id} />{x.id === "keepnet" && state.keepnet.length > 0 && <b>{state.keepnet.length}</b>}</span>
            <span className="lbl">{t(x.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
