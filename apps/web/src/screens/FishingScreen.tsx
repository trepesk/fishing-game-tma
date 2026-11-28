import { useEffect, useMemo, useRef, useState } from "react";
import { FIGHT_START_TENSION, FISH_BY_ID, GEAR_BY_ID, Fight, LOCATIONS, LOCATION_BY_ID, pressedAt, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ActiveTournament, ScreenProps } from "../App";
import { formatLeft, formatScore } from "./TournamentsScreen";
import { Scene, type SceneView } from "../components/Scene";
import { WorldMap } from "../components/WorldMap";
import { Gauge } from "../components/Gauge";
import { renderRod } from "../rodArt";
import { haptic } from "../telegram";

type Phase = "idle" | "casting" | "waiting" | "bite" | "hooking" | "fighting" | "finishing" | "result";
interface Result { key: MsgKey; fishId?: string; weightKg?: number; xp?: number; tournament?: { counted: boolean; score: number } }

interface Props extends ScreenProps {
  setBusy: (b: boolean) => void;
  /** Турнир, в зачёт которого идёт ловля; null для обычной рыбалки */
  tour: ActiveTournament | null;
  setTour: (t: ActiveTournament | null) => void;
}

export function FishingScreen({ state, t, run, setBusy, tour, setTour }: Props) {
  const lang = state.player.lang;
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [hud, setHud] = useState({ tension: 0, distance: 0 });
  const [pickLoc, setPickLoc] = useState(false);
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
  const timers = useRef<number[]>([]);
  const fight = useRef<{ f: Fight; start: number; toggles: number[]; cur: { i: number }; pressed: boolean } | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { clearTimers(); setBusy(false); }, [setBusy]);
  useEffect(() => { setBusy(!["idle", "result"].includes(phase)); }, [phase, setBusy]);

  const end = (r: Result) => {
    clearTimers();
    fight.current = null;
    view.current = { mode: "idle", far: 0, tension: 0, surging: false };
    setResult(r);
    go("result");
    if (r.key === "landed") haptic.ok(); else haptic.fail();
  };

  const cast = async () => {
    setResult(null);
    go("casting");
    const res = await run(() => api.cast(tour?.id));
    if (!res) {
      // Турнир мог закончиться, пока игрок был на экране
      if (tour && Date.parse(tour.endsAt) <= Date.now() + 2000) setTour(null);
      return go("idle");
    }
    castId.current = res.castId;
    view.current = { mode: "float", far: 0, tension: 0, surging: false };
    go("waiting");
    timers.current.push(window.setTimeout(() => {
      view.current.mode = "bite";
      haptic.bite();
      go("bite");
      // Окно прошло: сообщаем серверу, чтобы закрыть заброс
      timers.current.push(window.setTimeout(() => { if (phaseRef.current === "bite") void strike(); }, res.hookWindowMs + 300));
    }, res.biteDelayMs));
  };

  const strike = async () => {
    if (phaseRef.current !== "waiting" && phaseRef.current !== "bite") return;
    clearTimers();
    go("hooking");
    const res = await run(() => api.hook(castId.current));
    if (!res) return end({ key: "error" });
    if (!res.ok) return end({ key: res.reason === "too_early" ? "tooEarly" : "missed" });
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
    const res = await run(() => api.finish(castId.current, s.toggles));
    if (!res) return end({ key: "error" });
    if (res.outcome === "landed") {
      if (res.tournament) setScore(res.tournament.score);
      return end({ key: "landed", fishId: res.fishId, weightKg: res.weightKg, xp: res.xp, tournament: res.tournament });
    }
    const keys: Record<string, MsgKey> = { line_broke: "lineBroke", escaped: "escaped", timeout: "timeout", rejected: "error" };
    end({ key: keys[res.outcome] ?? "error" });
  };

  const loc = LOCATION_BY_ID[tour ? tour.rules.locationId : state.player.locationId]!;
  const kit = tour?.rules.gear === "kit";
  // Что в руках: в турнире с выданным комплектом это снасть турнира
  const inHands = kit ? tour!.rules.kit! : state.player.loadout;
  const bait = state.player.loadout.bait;
  const baitLeft = kit ? Infinity : state.inventory[bait] ?? 0;
  const idle = phase === "idle" || phase === "result";
  const fighting = phase === "fighting" || phase === "finishing";

  const rodGear = GEAR_BY_ID[inHands.rod];
  const rodSource = useMemo(() => (rodGear?.slot === "rod" ? renderRod(rodGear.look, true) : undefined), [rodGear]);

  return (
    <div className="fishing">
      <Scene view={view} palette={LOCATIONS.indexOf(loc)} locationId={loc.id} bgHorizon={loc.bgHorizon} bgFocusX={loc.bgFocusX} bottomInset={150}
        rodSource={rodSource} lineTint={GEAR_BY_ID[inHands.line]?.tint?.[0]} />

      {tour ? (
        <div className="tourbar">
          <div>
            <b>{tour.title[lang]}</b>
            <small>{t("tEndsIn")} {formatLeft(tourLeft, lang)}{score !== null ? ` · ${t("tScore")}: ${formatScore(tour.rules, score, t)}` : ""}</small>
          </div>
          <button className="mini ghost" disabled={!idle} onClick={() => setTour(null)}>{t("tLeave")}</button>
        </div>
      ) : (
        <button className="locbtn" disabled={!idle} onClick={() => setPickLoc((v) => !v)}>
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2z M7 3v12 M13 5v12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          {loc.name[lang]}{loc.reserve ? ` · ${t("reserve")}` : ""}
        </button>
      )}

      {pickLoc && idle && !tour && (
        <WorldMap state={state} lang={lang} t={t} onClose={() => setPickLoc(false)}
          onGo={async (id) => { setPickLoc(false); await run(() => api.location(id)); }} />
      )}

      {fighting && <Gauge low={Boolean(tour)} tension={hud.tension} distance={hud.distance} unit={t("m")} label={t("tension")} />}

      <div className="overlay">
        {fighting ? (
          <p className="hint">{t("holdHint")}</p>
        ) : result ? (
          <div className={`result ${result.key === "landed" ? "good" : ""}`}>
            <b>{t(result.key)}</b>
            {result.fishId && <span>{FISH_BY_ID[result.fishId]!.name[lang]}, {result.weightKg!.toFixed(2)} {t("kg")} · +{result.xp} {t("xp")}{result.tournament ? ` · ${t(result.tournament.counted ? "tCounted" : "tNotCounted")}` : ""}</span>}
          </div>
        ) : (
          <p className="hint">{phase === "waiting" ? t("waiting") : phase === "bite" ? t("bite") : kit ? t("tGear_kit") : `${t("slot_bait")}: ${baitLeft} ${t("pcs")}`}</p>
        )}

        {idle && <button className="big" onClick={cast} disabled={baitLeft <= 0}>{baitLeft <= 0 ? t("noBait") : result ? t("castAgain") : t("cast")}</button>}
        {phase === "casting" && <button className="big" disabled>…</button>}
        {(phase === "waiting" || phase === "bite" || phase === "hooking") && (
          <button className={`big ${phase === "bite" ? "alert" : ""}`} disabled={phase === "hooking"} onPointerDown={() => void strike()}>{t("hookIt")}</button>
        )}
        {fighting && (
          <button className="big reel" disabled={phase === "finishing"} onPointerDown={(e) => { e.preventDefault(); setPressed(true); }}
            onContextMenu={(e) => e.preventDefault()}>{t("reel")}</button>
        )}
      </div>
    </div>
  );
}
