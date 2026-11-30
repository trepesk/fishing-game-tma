import { useEffect, useMemo, useRef, useState } from "react";
import { TONUS, Retrieve, castMeters, castPowerAt, isRetrieve, retrieveParams, FIGHT_START_TENSION, FISH_BY_ID, GEAR_BY_ID, REGIONS, karmaForRelease, Fight, LOCATIONS, LOCATION_BY_ID, gearRisk, pressedAt, resolveLoadout, spinRetrieveMs, tackleProblem, type MsgKey, type Treasure } from "@bite/shared";
import { api } from "../api";
import type { ActiveTournament, ScreenProps } from "../App";
import { CatchDialog } from "../components/CatchDialog";
import { chumLeft } from "./BagScreen";
import { formatLeft, formatScore } from "./TournamentsScreen";
import { Scene, type SceneView } from "../components/Scene";
import { WorldMap } from "../components/WorldMap";
import { QuestChip, type MapGoal } from "./QuestsScreen";
import { Gauge } from "../components/Gauge";
import { BiteVignette, HoldPill, StrikeZone } from "../components/StrikeZone";
import { RetrieveMeter } from "../components/RetrieveMeter";
import { CastPower } from "../components/CastPower";
import { renderRod } from "../rodArt";
import { FLOAT_BY_ID } from "../floatArt";
import { haptic } from "../telegram";
import { useLocationBg } from "../loader";
import { LocationLoading } from "../components/Loading";
import { GearDock } from "../components/GearDock";
import { SnackSheet, TonusChip, useTonus } from "../components/Tonus";
import { TourRail } from "../components/TourRail";
import { KarmaChip, KarmaSheet, fmtKarma, useKarma } from "../components/Karma";

type Phase = "idle" | "casting" | "waiting" | "bite" | "hooking" | "fighting" | "finishing" | "result";
interface Result { found?: string | null; treasure?: Treasure | null; badge?: MsgKey; catchId?: number; price?: number; released?: boolean; note?: MsgKey; coins?: number; karma?: number; key: MsgKey; lost?: string[]; fishId?: string; weightKg?: number; xp?: number; tournament?: { counted: boolean; score: number } }

interface Props extends ScreenProps {
  setBusy: (b: boolean) => void;
  /** Турнир, в зачёт которого идёт ловля; null для обычной рыбалки */
  tour: ActiveTournament | null;
  setTour: (t: ActiveTournament | null) => void;
  /** Открыть магазин на вкладке еды */
  toShop: () => void;
  /** Задание прислало игрока на карту: открыть край и водоём */
  mapGoal?: MapGoal | null;
  clearMapGoal?: () => void;
  /** Открыть задания: кнопка в колонке слева под турнирами */
  onQuests?: () => void;
}

export function FishingScreen({ state, t, run, setBusy, tour, setTour, toShop, mapGoal, clearMapGoal, onQuests }: Props) {
  const lang = state.player.lang;
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [acting, setActing] = useState(false);
  const [hud, setHud] = useState({ tension: 0, distance: 0 });
  const [pickLoc, setPickLoc] = useState(!!mapGoal);
  useEffect(() => { if (mapGoal) setPickLoc(true); }, [mapGoal]);
  const [snacks, setSnacks] = useState(false);
  const { tonus, max: tonusMax } = useTonus(state);
  const noTonus = tonus < TONUS.minToCast;
  const { karma, max: karmaMax } = useKarma(state);
  const [karmaOpen, setKarmaOpen] = useState(false);
  /** Игрок уже зажимал экран в этом забросе: подсказку про экран больше не показываем */
  const [, setTouched] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [score, setScore] = useState<number | null>(null);
  const tourLeft = tour ? Date.parse(tour.endsAt) - now : 0;

  useEffect(() => {
    if (!tour) return;
    setScore(null);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [tour]);

  const view = useRef<SceneView>({ mode: "idle", far: 0, tension: 0, surging: false });
  const castId = useRef("");
  /** Заброс без поклёвки и зажата ли кнопка проводки (спиннинг) */
  const noBite = useRef(false);
  const holding = useRef(false);
  const timers = useRef<number[]>([]);
  const fight = useRef<{ f: Fight; start: number; toggles: number[]; cur: { i: number }; pressed: boolean } | null>(null);
  /** Проводка приманкой: модель, журнал нажатий от начала проводки */
  const retr = useRef<{ r: Retrieve; start: number; toggles: number[]; cur: { i: number }; pressed: boolean } | null>(null);
  const [retrHud, setRetrHud] = useState({ speed: 0, dist: 0 });
  // Сила заброса приманкой: пока кнопку держат, метка ходит 0→1→0 по кругу
  const charge = useRef<{ start: number; raf: number } | null>(null);
  const [chargePower, setChargePower] = useState<number | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const hookWindow = useRef(0);
  const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { clearTimers(); setBusy(false); }, [setBusy]);
  useEffect(() => { setBusy(!["idle", "result"].includes(phase)); }, [phase, setBusy]);

  const end = (r: Result) => {
    clearTimers();
    fight.current = null;
    retr.current = null;
    view.current = { mode: "idle", far: 0, tension: 0, surging: false };
    setResult(r);
    go("result");
    if (r.key === "landed") haptic.ok(); else haptic.fail();
  };

  const startCharge = (e: React.PointerEvent) => {
    if (charge.current) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const c = { start: performance.now(), raf: 0 };
    const tick = () => {
      setChargePower(castPowerAt(performance.now() - c.start));
      c.raf = requestAnimationFrame(tick);
    };
    charge.current = c;
    setChargePower(0);
    haptic.tap?.();
    c.raf = requestAnimationFrame(tick);
  };
  const releaseCharge = () => {
    const c = charge.current;
    if (!c) return;
    cancelAnimationFrame(c.raf);
    charge.current = null;
    setChargePower(null);
    void cast(castPowerAt(performance.now() - c.start));
  };
  useEffect(() => () => { if (charge.current) cancelAnimationFrame(charge.current.raf); }, []);

  const cast = async (power?: number) => {
    setResult(null);
    // Анимация заброса начинается сразу по нажатию, ответ сервера её не ждёт
    const castAt = performance.now();
    view.current = { mode: "idle", far: kind === "spin" || lureMode ? 1 : 0, bare: kind !== "float", tension: 0, surging: false, castAt };
    go("casting");
    const res = await run(() => api.cast(tour?.id, power));
    if (!res) {
      // Турнир мог закончиться, пока игрок был на экране
      if (tour && Date.parse(tour.endsAt) <= Date.now() + 2000) setTour(null);
      view.current = { mode: "idle", far: 0, tension: 0, surging: false };
      return go("idle");
    }
    castId.current = res.castId;
    noBite.current = res.noBite;
    holding.current = false;
    setTouched(false);
    if (lureMode) {
      // Проводка: приманку ведём к берегу, клюёт на играющую приманку. Цикл проводки ниже, в эффекте.
      const roll = { noBite: res.noBite, fishId: "", weightKg: 0, biteDelayMs: res.biteDelayMs, fightSeed: 0, castM: res.castM };
      retr.current = { r: new Retrieve(retrieveParams(roll, resolveLoadout(inHands))), start: performance.now(), toggles: [], cur: { i: 0 }, pressed: false };
      setRetrHud({ speed: 0, dist: res.castM ?? 0 });
      view.current = { mode: "float", far: 1, bare: true, retrieve: 0, tension: 0, surging: false, castAt };
      hookWindow.current = res.hookWindowMs;
      return go("waiting");
    }
    view.current = { mode: "float", far: kind === "spin" ? 1 : 0, bare: kind !== "float", tension: 0, surging: false, castAt };
    go("waiting");
    if (kind === "spin") {
      // Проводка: приманка идёт к берегу, пока зажата кнопка
      const total = spinRetrieveMs(loc);
      const id = window.setInterval(() => {
        if (phaseRef.current !== "waiting") return clearInterval(id);
        if (holding.current) view.current.far = Math.max(0.06, view.current.far - 50 / total);
      }, 50);
      timers.current.push(id);
    }
    timers.current.push(window.setTimeout(() => {
      if (res.noBite) return end({ key: kind === "spin" ? "emptyRetrieve" : "noBiteHere" });
      // Спиннинг: рыба бьёт только по приманке, которую ведут
      if (kind === "spin" && !holding.current) return end({ key: "spinIdle" });
      holding.current = false;
      view.current.mode = "bite";
      haptic.bite();
      go("bite");
      // Окно прошло: сообщаем серверу, чтобы закрыть заброс
      timers.current.push(window.setTimeout(() => { if (phaseRef.current === "bite") void strike(); }, res.hookWindowMs + 300));
    }, res.biteDelayMs));
  };

  const strike = async () => {
    if (phaseRef.current !== "waiting" && phaseRef.current !== "bite") return;
    // До поклёвки это «достать удилище»: заброс заканчивается без рыбы
    const early = phaseRef.current === "waiting";
    clearTimers();
    // Поклёвки в этом забросе не будет, сервер заброс уже закрыл
    if (noBite.current) return end({ key: "rodOut" });
    go("hooking");
    const res = await run(() => api.hook(castId.current, retr.current?.toggles));
    if (!res) return end({ key: "error" });
    if (!res.ok) return end({ key: res.reason === "too_early" ? (early ? "rodOut" : "tooEarly") : "missed" });
    setTouched(false);
    fight.current = { f: new Fight(res.fight), start: performance.now(), toggles: [], cur: { i: 0 }, pressed: false };
    view.current = { mode: "fight", far: 1, tension: FIGHT_START_TENSION, surging: false };
    setHud({ tension: FIGHT_START_TENSION, distance: res.fight.startDistance });
    go("fighting");
  };

  const setPressed = (down: boolean) => {
    const s = fight.current;
    if (!s || s.pressed === down || s.f.state.done) return;
    s.pressed = down;
    // Отметка не раньше следующего необработанного тика: так сервер повторит бой точь-в-точь
    s.toggles.push(Math.max(Math.round(performance.now() - s.start), s.f.state.t));
    if (down) haptic.tap();
  };

  // Проводка спиннингом: кнопку можно отпустить где угодно
  useEffect(() => {
    if (phase !== "waiting") return;
    const up = () => { holding.current = false; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
    };
  }, [phase]);

  const setRetrPressed = (down: boolean) => {
    const s = retr.current;
    if (!s || s.pressed === down || s.r.state.done) return;
    s.pressed = down;
    s.toggles.push(Math.max(Math.round(performance.now() - s.start), s.r.state.t));
  };

  // Цикл проводки: шаги модели по реальному времени, как в бою; поклёвка, когда приманка наиграла своё
  useEffect(() => {
    if (phase !== "waiting" || !retr.current) return;
    let raf = 0;
    const up = () => setRetrPressed(false);
    const loop = () => {
      const s = retr.current;
      if (!s) return;
      const elapsed = performance.now() - s.start;
      while (!s.r.state.done && s.r.state.t <= elapsed) s.r.step(pressedAt(s.toggles, s.r.state.t, s.cur));
      const st = s.r.state;
      view.current = { ...view.current, far: Math.max(0.04, st.dist / s.r.p.castM), retrieve: st.speed };
      setRetrHud({ speed: st.speed, dist: st.dist });
      if (st.done === "bite") {
        view.current = { ...view.current, mode: "bite", retrieve: 0 };
        haptic.bite();
        go("bite");
        timers.current.push(window.setTimeout(() => { if (phaseRef.current === "bite") void strike(); }, hookWindow.current + 300));
        return;
      }
      if (st.done) return end({ key: st.done === "shore" ? "emptyRetrieve" : "spinIdle" });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Игровой цикл боя
  useEffect(() => {
    if (phase !== "fighting") return;
    let raf = 0;
    const up = () => setPressed(false);
    const loop = () => {
      const s = fight.current;
      if (!s) return;
      const elapsed = performance.now() - s.start;
      while (!s.f.state.done && s.f.state.t <= elapsed) s.f.step(pressedAt(s.toggles, s.f.state.t, s.cur));
      const st = s.f.state;
      view.current = { mode: "fight", far: st.distance / s.f.p.startDistance, tension: st.tension, surging: st.surging };
      setHud({ tension: st.tension, distance: st.distance });
      if (st.done) { void finish(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const finish = async () => {
    const s = fight.current;
    if (!s) return;
    go("finishing");
    const before = state.trophies;
    const res = await run(() => api.finish(castId.current, s.toggles));
    if (!res) return end({ key: "error" });
    if (res.outcome === "landed") {
      if (res.tournament) setScore(res.tournament.score);
      const old = before[res.fishId];
      const badge: MsgKey | undefined = !old ? "trophyNew" : res.weightKg > old.kg ? "trophyBest" : undefined;
      return end({ badge, key: "landed", fishId: res.fishId, weightKg: res.weightKg, xp: res.xp, tournament: res.tournament, catchId: res.catchId, price: res.price, released: res.released, found: res.found, treasure: res.treasure });
    }
    const keys: Record<string, MsgKey> = { line_broke: "lineBroke", reel_broke: "reelBroke", rod_broke: "rodBroke", escaped: "escaped", timeout: "timeout", rejected: "error" };
    end({ key: keys[res.outcome] ?? "error", lost: res.lost });
  };

  const loc = LOCATION_BY_ID[tour ? tour.rules.locationId : state.player.locationId]!;
  // Прикормка действует только в своей локации и не в турнире
  const chumOn = !tour && !!state.chum && state.chum.locationId === loc.id && Date.parse(state.chum.until) > Date.now();
  const kit = tour?.rules.gear === "kit";
  // Что в руках: в турнире с выданным комплектом это снасть турнира
  const inHands = kit ? tour!.rules.kit! : state.player.loadout;
  const baitLeft = kit ? Infinity : state.inventory[inHands.bait] ?? 0;
  const idle = phase === "idle" || phase === "result";
  const fighting = phase === "fighting" || phase === "finishing";

  const rodGear = GEAR_BY_ID[inHands.rod];
  // Приманка на спиннинге или морском удилище: активная проводка вместо ожидания
  const lureMode = useMemo(() => { try { return isRetrieve(resolveLoadout(inHands)); } catch { return false; } }, [inHands]);
  // Вываживание и проводка спиннингом: нажимать можно в любом месте экрана, а не только на кнопку
  const pressAnywhere = fighting || phase === "bite" || (phase === "waiting" && rodGear?.slot === "rod" && rodGear.kind !== "float" && lureMode);
  const pressScreen = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    tapRipple(e);
    // Поклёвка: тап в любом месте экрана подсекает
    if (phaseRef.current === "bite") { haptic.tap(); void strike(); return; }
    setTouched(true);
    if (fighting) setPressed(true);
    else if (retr.current) setRetrPressed(true);
    else { holding.current = true; haptic.tap(); }
  };
  const baitGear = GEAR_BY_ID[inHands.bait];
  const kind = rodGear?.slot === "rod" ? rodGear.kind : "float";
  // Снасть не подходит к приманке или к воде: забросить нельзя, объясняем почему
  const reelGear = GEAR_BY_ID[inHands.reel];
  const problem = rodGear?.slot === "rod" && baitGear?.slot === "bait" ? tackleProblem(rodGear, baitGear, loc, reelGear?.slot === "reel" ? reelGear : undefined) : null;
  const problemText = problem === "reel_mismatch" ? t(`reelMismatch_${kind}` as MsgKey) : problem === "bait_mismatch" ? t("baitMismatch") : problem === "water_mismatch" ? t(loc.water === "sea" ? "needSeaRod" : "needFreshRod") : null;
  // Оценка снасти для этой локации: предупреждаем до заброса, поломка не должна быть сюрпризом
  const risk = useMemo(() => {
    try { return problem ? "safe" : gearRisk(loc, resolveLoadout(inHands)); } catch { return "safe"; }
  }, [loc, inHands, problem]);
  const rodSource = useMemo(() => (rodGear?.slot === "rod" ? renderRod(rodGear.look, true) : undefined), [rodGear]);
  // Фон локации грузим с процентами: пока он не готов, поверх размытой миниатюры карточка загрузки
  const bg = useLocationBg(loc.art ?? loc.id);
  const bgLoading = !bg.src && !bg.failed;

  return (
    <div className={`fishing ${pressAnywhere ? "press" : ""}`} onPointerDown={pressAnywhere ? pressScreen : undefined} onContextMenu={pressAnywhere ? (e) => e.preventDefault() : undefined}>
      <Scene view={view} palette={LOCATIONS.indexOf(loc)} locationId={loc.art ?? loc.id} bgHorizon={loc.bgHorizon} bgFocusX={loc.bgFocusX} bottomInset={150} bgSrc={bg.failed ? undefined : bg.src}
        rodSource={rodSource} floatStyle={rodGear?.slot === "rod" && rodGear.premium ? FLOAT_BY_ID.pearl : FLOAT_BY_ID.classic} lineTint={GEAR_BY_ID[inHands.line]?.tint?.[0]} />

      {tour ? (
        <div className="tourbar">
          <div>
            <b>{tour.title[lang]}</b>
            <small>{t("tEndsIn")} {formatLeft(tourLeft, lang)}{score !== null ? ` · ${t("tScore")}: ${formatScore(tour.rules, score, t)}` : ""}</small>
          </div>
          <button className="mini ghost" disabled={!idle} onClick={() => setTour(null)}>{t("tLeave")}</button>
        </div>
      ) : idle && chargePower == null && !pickLoc && (
        // Сводка сверху, пока удочка на берегу: водоём, тонус и карма, турнир и задания. Во время ловли не мешает
        <div className="hud-panel">
          <div className="hud-loc">
            <button className="hud-loc-name" onClick={() => setPickLoc(true)}>
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2z M7 3v12 M13 5v12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
              <b>{loc.name[lang]}</b>
              <em>{loc.reserve ? t("reserve") : REGIONS.find((r) => r.id === loc.regionId)?.name[lang]}</em>
            </button>
            <button className="hud-chg" onClick={() => setPickLoc(true)}>{t("hudChange")}</button>
          </div>
          {chumOn && <p className="hud-chum">{GEAR_BY_ID[state.chum!.id]?.name[lang]} · {chumLeft(state.chum!.until, t)}</p>}
          <div className="hud-meters">
            <button className={`hud-meter tn ${tonus / Math.max(1, tonusMax) < 0.25 ? "low" : ""}`} onClick={() => setSnacks(true)} aria-label={`${t("tonus")} ${Math.floor(tonus)} / ${tonusMax}`}>
              <small><span>{t("tonus")}</span><span className="plus">+</span></small>
              <b>{Math.floor(tonus)}</b>
              <i><em style={{ width: `${Math.min(100, (tonus / Math.max(1, tonusMax)) * 100)}%` }} /></i>
            </button>
            <button className="hud-meter km" onClick={() => setKarmaOpen(true)} aria-label={`${t("karma")} ${Math.floor(karma)} / ${karmaMax}`}>
              <small><span>{t("karma")}</span></small>
              <b>{fmtKarma(karma)}</b>
              <i><em style={{ width: `${Math.min(100, (karma / Math.max(1, karmaMax)) * 100)}%` }} /></i>
            </button>
          </div>
          <TourRail variant="panel" state={state} t={t} run={run} hidden={snacks || karmaOpen} onFish={setTour}
            after={onQuests && <QuestChip state={state} t={t} onClick={onQuests} />} />
        </div>
      )}

      {/* Тонус виден, только пока удочка на берегу: нажатие открывает перекус */}
      {!pickLoc && chargePower == null && idle && tour && (
        <div className={`tonus-slot ${tour ? "tour" : ""}`}>
          <TonusChip value={tonus} max={tonusMax} t={t} onClick={() => setSnacks(true)} />
          {/* Карма: в турнире не действует, поэтому там не показываем */}
          {!tour && <KarmaChip value={karma} max={karmaMax} t={t} onClick={() => setKarmaOpen(true)} />}
        </div>
      )}
      {/* Идущие турниры колонкой слева: таймер до конца, по нажатию подробности. Во время ловли в зачёт не нужны */}
      {karmaOpen && idle && <KarmaSheet state={state} t={t} onClose={() => setKarmaOpen(false)} />}
      {snacks && idle && <SnackSheet state={state} t={t} run={run} onClose={() => setSnacks(false)} onShop={() => { setSnacks(false); toShop(); }} />}

      {pickLoc && idle && !tour && (
        <WorldMap state={state} lang={lang} t={t} start={mapGoal ?? undefined} onClose={() => { setPickLoc(false); clearMapGoal?.(); }}
          onGo={async (id, pass) => { setPickLoc(false); clearMapGoal?.(); await run(() => api.location(id, pass)); }} />
      )}

      {idle && !pickLoc && chargePower == null && (
        <GearDock strip state={state} t={t} run={run} inHands={inHands} locked={kit} bad={problem === "reel_mismatch" ? "reel" : problem === "bait_mismatch" ? "bait" : problem === "water_mismatch" ? "rod" : null} />
      )}
      {bgLoading && idle && !pickLoc && <LocationLoading loc={loc} lang={lang} progress={bg.progress} t={t} known={state.trophies} />}
      {idle && chargePower != null && (
        <CastPower low={Boolean(tour)} power={chargePower} meters={`${castMeters(kind, chargePower)} ${t("m")}`}
          label={t(chargePower > 0.92 ? "castPowerMax" : "castPowerLabel")} />
      )}
      {phase === "bite" && <BiteVignette />}
      {phase === "waiting" && retr.current && (
        <RetrieveMeter low={Boolean(tour)} speed={retrHud.speed} lo={retr.current.r.p.lo} hi={retr.current.r.p.hi} meters={`${Math.round(retrHud.dist)} ${t("m")}`}
          labels={{ slow: t("lureSinks"), good: t("lurePlays"), fast: t("lureTooFast") }} />
      )}
      {fighting && <Gauge low={Boolean(tour)} tension={hud.tension} distance={hud.distance} unit={t("m")} label={t("tension")} landAt={fight.current?.f.p.landAt} landLabel={t("landHint")}
        start={fight.current?.f.p.startDistance} hotLabel={t("tensionHot")} slackLabel={t("tensionSlack")} />}

      {phase === "result" && result?.key === "landed" && result.fishId && !result.note && (
        <CatchDialog lang={lang} t={t} busy={acting}
          info={{ fishId: result.fishId, weightKg: result.weightKg!, xp: result.xp!, price: result.price ?? 0, badge: result.badge, tournament: result.tournament, released: result.released, found: result.found, treasure: result.treasure, karma: karmaForRelease(FISH_BY_ID[result.fishId]!, result.weightKg!) }}
          onClose={() => setResult({ ...result, note: result.released ? "catchReleased" : "catchKeep" })}
          onSell={async () => {
            setActing(true);
            const r = await run(() => api.sell([result.catchId!]));
            setActing(false);
            if (r) setResult({ ...result, note: "catchSold", coins: r.coins });
          }}
          onRelease={async () => {
            setActing(true);
            const r = await run(() => api.release(result.catchId!));
            setActing(false);
            if (r) setResult({ ...result, note: "catchReleased", karma: r.karmaGain });
          }} />
      )}

      <div className="overlay">
        {/* Пока удочка в воде, над кнопкой текста нет: что делать, говорит сама кнопка */}
        {!idle ? (
          fighting && fight.current?.f.p.vigor !== undefined && fight.current.f.p.vigor < 0.2
            ? <p className="hint tn-hint low">{t("tonusFightLow")}</p>
          : null
        ) : result ? (
          result.key === "landed" ? (result.note ? <p className="hint">{t(result.note)}{result.coins ? ` · +${result.coins}` : ""}{result.karma ? ` · +${fmtKarma(result.karma)} ${t("karmaUnit")}` : ""}</p> : null) :
          <div className={`result ${LOSS.has(result.key) ? "bad" : ""}`}>
            <b>{t(result.key)}</b>
            {result.lost?.some((id) => !state.broken.includes(id)) ? <span>{t("lostGear")}: {result.lost.filter((id) => !state.broken.includes(id)).map((id) => GEAR_BY_ID[id]?.name[lang]).filter(Boolean).join(", ")}</span> : null}
            {result.lost?.some((id) => state.broken.includes(id)) ? <span>{t("brokenGear")}</span> : null}
          </div>
        ) : (
          (problemText || kit) ? <p className={`hint ${problemText ? "problem" : ""}`}>{problemText ?? t("tGear_kit")}</p> : null
        )}

        {idle && !problem && risk !== "safe" && <p className={`hint risk ${risk}`}>{t(risk === "danger" ? "riskDanger" : "riskTrophy")}</p>}
        {/* Место под полосу снастей: она лежит над кнопкой заброса */}
        {idle && !pickLoc && chargePower == null && <div className="gstrip-space" />}
        {idle && (bgLoading
          ? <button className="big" disabled>{t("loadingShort")}</button>
          : noTonus && baitLeft > 0 && !problem
            // Нет сил: вместо заброса кнопка ведёт к перекусу
            ? <button className="big amber" onClick={() => setSnacks(true)}>{t("noTonusBtn")}</button>
          : lureMode
            // Приманка: зажали — метка силы бежит по шкале сверху, отпустили — заброс на эту дальность
            ? <button className={`big ${chargePower != null ? "charging" : ""}`} disabled={baitLeft <= 0 || Boolean(problem)}
                onPointerDown={startCharge} onPointerUp={releaseCharge} onPointerCancel={releaseCharge}
                onClick={(e) => { if (e.detail === 0) void cast(1); }} onContextMenu={(e) => e.preventDefault()}>
                {baitLeft <= 0 ? t("noBait") : chargePower != null ? t("castRelease") : result ? t("castAgain") : t("castHold")}
                {/* Сила заброса заливает кнопку лаймом слева направо */}
                {chargePower != null && <span className="charge-fill" style={{ clipPath: `inset(0 ${100 - Math.round(chargePower * 100)}% 0 0)` }}>{t("castRelease")}</span>}
              </button>
            : <button className="big" onClick={() => void cast()} disabled={baitLeft <= 0 || Boolean(problem)}>{baitLeft <= 0 ? t("noBait") : result ? t("castAgain") : t("cast")}</button>)}
        {phase === "casting" && <button className="big" disabled>…</button>}
        {/* Удочка в воде: вместо кнопки зона-подсказка. Подсекают тапом в любом месте экрана, достать можно маленькой кнопкой. */}
        {(phase === "waiting" || phase === "bite" || phase === "hooking") && (
          <StrikeZone state={phase === "waiting" ? "wait" : phase} text={t(phase === "waiting" ? (lureMode || kind === "spin" ? "pressToRetrieve" : "waitBite") : "tapToStrike")}
            sub={phase === "waiting" ? t(lureMode || kind === "spin" ? "retrieveSub" : "waitBiteSub") : undefined}
            pullOut={t("pullOutShort")} onPullOut={() => void strike()} />
        )}
        {/* Вываживание: таблетка подсказывает зажать экран и горит лаймом, пока он зажат */}
        {fighting && <HoldPill on={Boolean(fight.current?.pressed) && phase === "fighting"} text={t(fight.current?.pressed && phase === "fighting" ? "reeling" : "pressToReel")} />}
      </div>
    </div>
  );
}

/** Итоги заброса, где что-то потеряли: красная плашка */
const LOSS = new Set<string>(["lineBroke", "reelBroke", "rodBroke", "escaped", "missed", "tooEarly", "error"]);

/** Короткие еле заметные круги в точке касания: отклик на нажатие, пока тянем рыбу. DOM напрямую, без перерисовки React. */
function tapRipple(e: React.PointerEvent) {
  const host = e.currentTarget as HTMLElement;
  const r = host.getBoundingClientRect();
  for (const delay of [0, 90]) {
    const el = document.createElement("span");
    el.className = "tap-ripple";
    el.style.left = `${e.clientX - r.left}px`;
    el.style.top = `${e.clientY - r.top}px`;
    el.style.animationDelay = `${delay}ms`;
    el.addEventListener("animationend", () => el.remove());
    host.appendChild(el);
  }
}
