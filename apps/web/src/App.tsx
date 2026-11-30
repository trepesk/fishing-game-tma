import { useCallback, useEffect, useState } from "react";
import { LOCATION_BY_ID, t as tr, type MsgKey } from "@bite/shared";
import { api, ApiError, type GameState, type TournamentInfo } from "./api";
import { TournamentsScreen } from "./screens/TournamentsScreen";
import { FishingScreen } from "./screens/FishingScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { BuildScreen } from "./screens/BuildScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { BagScreen } from "./screens/BagScreen";
import { QuestsScreen, type MapGoal } from "./screens/QuestsScreen";
import { Icon } from "./components/Icon";
import { Splash } from "./components/Loading";
import { loadImage } from "./loader";


type Tab = "home" | "fish" | "bag" | "shop" | "cup" | "profile" | "quests" | "build";
/** Турнир, в зачёт которого игрок сейчас ловит */
export type ActiveTournament = Pick<TournamentInfo, "id" | "title" | "rules" | "endsAt">;
/** Нижняя панель: «Рыбалка» в центре и выделена, садок лежит в рюкзаке, профиль на главной */
const TABS: { id: Exclude<Tab, "profile" | "quests" | "build">; label: MsgKey }[] = [
  { id: "home", label: "tabHome" },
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
  const [tab, setTab] = useState<Tab>("home");
  /** С какой вкладки открыть рюкзак: с главной сразу на садок */
  const [bagTab, setBagTab] = useState<"keepnet" | undefined>(undefined);
  const [busy, setBusy] = useState(false); // идёт заброс или бой: вкладки заблокированы
  const [error, setError] = useState<string | null>(null);
  const [tour, setTour] = useState<ActiveTournament | null>(null);
  /** С какой вкладки открыть магазин: из шкалы тонуса сразу на еду */
  const [shopTab, setShopTab] = useState<"food" | "pearls" | undefined>(undefined);
  /** Задание отправило на карту: край и водоём, которые открыть на экране рыбалки */
  const [mapGoal, setMapGoal] = useState<MapGoal | null>(null);

  // Экран запуска: вход (до 40%), затем фон текущей локации (до 100%), чтобы рыбалка открылась сразу с картинкой
  const [boot, setBoot] = useState<{ progress: number; step: MsgKey; done: boolean }>({ progress: 3, step: "loadConnect", done: false });
  const [tipN] = useState(() => Math.floor(Math.random() * 5));
  const tip = `tip${1 + tipN}` as MsgKey;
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
    return <Splash title={t("appName")} tagline={t("splashTag")} tipIndex={tipN} progress={boot.progress} step={error && !state ? `${t("error")}: ${error}` : t(boot.step)} tipLabel={t("tipLabel")} tip={t(tip)} />;
  }

  const props: ScreenProps = { state, setState, t, run };
  const p = state.player;
  const errText: Record<string, MsgKey> = { no_bait: "noBait", bait_mismatch: "baitMismatch", reel_mismatch: "reelMismatch", water_mismatch: "needSeaRod", boat_required: "needBoat", pass_expired: "passExpired", pass_required: "passExpired", chum_useless: "err_chum_useless", tonus_full: "tonusIsFull", no_tonus: "noTonus", quest_not_done: "err_quest_not_done", already_claimed: "err_already_claimed" };

  return (
    <div className="app" data-tab={tab}>
      {tab === "fish" && (() => {
        // Рыбалка: аватар с кольцом опыта и уровнем, крупный баланс, жемчуг и постройки
        const xp = Math.min(1, (p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart));
        const C = 2 * Math.PI * 23;
        return (
          <header className="hud-top">
            <button className="hud-ava" disabled={busy} onClick={() => setTab("profile")} aria-label={`${t("tabProfile")} · ${t("level")} ${p.level}`}>
              <svg className="ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23" /><circle className="fill" cx="25" cy="25" r="23" strokeDasharray={C} strokeDashoffset={C * (1 - xp)} /></svg>
              <Icon name="profile" /><i>{p.level}</i>
            </button>
            <div className="hud-bal"><small>{t("homeBalance")}</small><b><span className="cur coin" />{p.coins.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</b></div>
            <button className="hud-pill" disabled={busy} onClick={() => { setShopTab("pearls"); setTab("shop"); }} aria-label={t("slot_pearls")}><small>{t("slot_pearls")}</small><b><span className="cur pearl" />{p.pearls.toLocaleString(p.lang === "ru" ? "ru-RU" : "en-US")}</b></button>
            <button className="hud-sq" disabled={busy} onClick={() => setTab("build")} aria-label={t("tabBuild")}>
              <Icon name="build" />{state.buildings.list.reduce((s, b) => s + b.pending, 0) >= 1 && <b className="dot" />}
            </button>
          </header>
        );
      })()}
      {tab !== "home" && tab !== "bag" && tab !== "shop" && tab !== "fish" && <header className="top">
        <button className={`me${tab === "profile" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "profile" ? "home" : "profile")} aria-label={t("tabProfile")}>
          <Icon name="profile" />
        </button>
        <button className={`me build-btn${tab === "build" ? " on" : ""}`} disabled={busy} onClick={() => setTab(tab === "build" ? "home" : "build")} aria-label={t("tabBuild")}>
          <Icon name="build" />
          {state.buildings.list.reduce((s, b) => s + b.pending, 0) >= 1 && <b className="dot" />}
        </button>
        <span className="pill lvl" title={`${t("level")} ${p.level}`} aria-label={`${t("level")} ${p.level}`}>{p.level}</span>
        <span className="xpbar" aria-label={t("xp")}>
          <i style={{ width: `${Math.min(100, ((p.xp - p.xpLevelStart) / Math.max(1, p.xpNextLevel - p.xpLevelStart)) * 100)}%` }} />
        </span>
        <span className="pill coin">{p.coins.toLocaleString(lang === "ru" ? "ru-RU" : "en-US")}</span>
        <button className="pill pearl" disabled={busy} onClick={() => { setShopTab("pearls"); setTab("shop"); }} aria-label={t("slot_pearls")}>{p.pearls}</button>
      </header>}

      <main className="screen">
        {tab === "fish" && <FishingScreen {...props} setBusy={setBusy} tour={tour} setTour={setTour} toShop={() => { setShopTab("food"); setTab("shop"); }} mapGoal={mapGoal} clearMapGoal={() => setMapGoal(null)} onQuests={() => setTab("quests")} />}
        {tab === "quests" && <QuestsScreen {...props} onGo={(g) => { setTour(null); setMapGoal(g); setTab("fish"); }} />}
        {tab === "home" && <HomeScreen {...props} go={(to) => { if (to === "keepnet") { setBagTab("keepnet"); setTab("bag"); } else setTab(to); }} />}
        {tab === "bag" && <BagScreen key={bagTab ?? "bag"} {...props} startTab={bagTab} />}
        {tab === "shop" && <ShopScreen key={shopTab ?? "shop"} {...props} startTab={shopTab} />}
        {tab === "build" && <BuildScreen {...props} />}
        {tab === "cup" && <TournamentsScreen {...props} onFish={(t) => { setTour(t); setTab("fish"); }} />}
        {tab === "profile" && <ProfileScreen {...props} />}
      </main>

      {error && <div className="toast" role="alert">{errText[error] ? t(errText[error]!) : t(`err_${error}` as MsgKey) !== `err_${error}` ? t(`err_${error}` as MsgKey) : `${t("error")}: ${error}`}</div>}

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={`${tab === x.id ? "on" : ""}${x.id === "fish" ? " main" : ""}`} aria-label={t(x.label)} disabled={busy && x.id !== "fish"} onClick={() => { setShopTab(undefined); setBagTab(undefined); setTab(x.id); }}>
            <span className="ico"><Icon name={x.id} />{x.id === "bag" && state.keepnet.length > 0 && <b>{state.keepnet.length}</b>}</span>
            <span className="lbl">{t(x.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
