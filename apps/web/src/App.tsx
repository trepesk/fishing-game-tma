import { useCallback, useEffect, useState } from "react";
import { LOCATION_BY_ID, QUESTS, questTarget, questVisible, t as tr, type MsgKey } from "@bite/shared";
import { api, ApiError, type GameState, type TournamentInfo } from "./api";
import { TournamentsScreen } from "./screens/TournamentsScreen";
import { FishingScreen } from "./screens/FishingScreen";
import { KeepnetScreen } from "./screens/KeepnetScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { BuildScreen } from "./screens/BuildScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { BagScreen } from "./screens/BagScreen";
import { QuestsScreen, type MapGoal } from "./screens/QuestsScreen";
import { Icon } from "./components/Icon";
import { Splash } from "./components/Loading";
import { loadImage } from "./loader";


type Tab = "fish" | "keepnet" | "bag" | "shop" | "cup" | "profile" | "quests" | "build";
/** Турнир, в зачёт которого игрок сейчас ловит */
export type ActiveTournament = Pick<TournamentInfo, "id" | "title" | "rules" | "endsAt">;
/** Нижняя панель: «Рыбалка» в центре и выделена, профиль открывается из шапки */
const TABS: { id: Exclude<Tab, "profile" | "quests" | "build">; label: MsgKey }[] = [
  { id: "keepnet", label: "tabKeepnet" },
  { id: "bag", label: "tabBag" },
  { id: "fish", label: "tabFish" },
  { id: "shop", label: "tabShop" },
  { id: "cup", label: "tabCup" }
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
  /** С какой вкладки открыть магазин: из шкалы тонуса сразу на еду */
  const [shopTab, setShopTab] = useState<"food" | undefined>(undefined);
  /** Задание отправило на карту: край и водоём, которые открыть на экране рыбалки */
  const [mapGoal, setMapGoal] = useState<MapGoal | null>(null);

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
  // Сколько заданий выполнено и ждут награды: число на кнопке заданий
  const questsReady = QUESTS.filter((q) => questVisible(q, p.level) && !state.quests.claimed.includes(q.id) && (state.quests.progress[q.id] ?? 0) >= questTarget(q.goal)).length;
  const errText: Record<string, MsgKey> = { no_bait: "noBait", bait_mismatch: "baitMismatch", reel_mismatch: "reelMismatch", water_mismatch: "needSeaRod", boat_required: "needBoat", pass_expired: "passExpired", pass_required: "passExpired", chum_useless: "err_chum_useless", tonus_full: "tonusIsFull", no_tonus: "noTonus", quest_not_done: "err_quest_not_done", already_claimed: "err_already_claimed" };

  return (
    <div className="app" data-tab={tab}>
      <header className="top">
        <button className={`me${tab === "profile" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "profile" ? "fish" : "profile")} aria-label={t("tabProfile")}>
          <Icon name="profile" />
        </button>
        <button className={`me quests${tab === "quests" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "quests" ? "fish" : "quests")} aria-label={t("questsTitle")}>
          <Icon name="quests" />{questsReady > 0 && <b className="badge">{questsReady}</b>}
        </button>
        <button className={`me build-btn${tab === "build" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "build" ? "fish" : "build")} aria-label={t("tabBuild")}>
          <Icon name="build" />
          {state.buildings.list.reduce((s, b) => s + b.pending, 0) >= 1 && <b className="dot" />}
        </button>
        <span className="pill lvl" title={`${t("level")} ${p.level}`} aria-label={`${t("level")} ${p.level}`}>{p.level}</span>
        <span className="xpbar" aria-label={t("xp")}>
          <i style={{ width: `${Math.min(100, ((p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart)) * 100)}%` }} />
        </span>
        <span className="pill coin">{p.coins.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>
        <span className="pill pearl">{p.pearls}</span>
      </header>

      <main className="screen">
        {tab === "fish" && <FishingScreen {...props} setBusy={setBusy} tour={tour} setTour={setTour} toShop={() => { setShopTab("food"); setTab("shop"); }} mapGoal={mapGoal} clearMapGoal={() => setMapGoal(null)} />}
        {tab === "quests" && <QuestsScreen {...props} onGo={(g) => { setTour(null); setMapGoal(g); setTab("fish"); }} />}
        {tab === "keepnet" && <KeepnetScreen {...props} />}
        {tab === "bag" && <BagScreen {...props} />}
        {tab === "shop" && <ShopScreen {...props} startTab={shopTab} />}
        {tab === "build" && <BuildScreen {...props} />}
        {tab === "cup" && <TournamentsScreen {...props} onFish={(t) => { setTour(t); setTab("fish"); }} />}
        {tab === "profile" && <ProfileScreen {...props} />}
      </main>

      {error && <div className="toast" role="alert">{errText[error] ? t(errText[error]!) : t(`err_${error}` as MsgKey) !== `err_${error}` ? t(`err_${error}` as MsgKey) : `${t("error")}: ${error}`}</div>}

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={`${tab === x.id ? "on" : ""}${x.id === "fish" ? " main" : ""}`} aria-label={t(x.label)} disabled={busy && x.id !== "fish"} onClick={() => { setShopTab(undefined); setTab(x.id); }}>
            <span className="ico"><Icon name={x.id} />{x.id === "keepnet" && state.keepnet.length > 0 && <b>{state.keepnet.length}</b>}</span>
            <span className="lbl">{t(x.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
