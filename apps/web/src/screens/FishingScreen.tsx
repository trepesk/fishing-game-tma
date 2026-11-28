import { useEffect, useRef, useState } from "react";
import { FISH_BY_ID, Fight, LOCATIONS, LOCATION_BY_ID, pressedAt, type MsgKey } from "@bite/shared";
import { api } from "../api";
import type { ScreenProps } from "../App";
import { Scene, type SceneView } from "../components/Scene";
import { haptic } from "../telegram";

type Phase = "idle" | "casting" | "waiting" | "bite" | "hooking" | "fighting" | "finishing" | "result";
interface Result { key: MsgKey; fishId?: string; weightKg?: number; xp?: number }

export function FishingScreen({ state, t, run, setBusy }: ScreenProps & { setBusy: (b: boolean) => void }) {
  const lang = state.player.lang;
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [hud, setHud] = useState({ tension: 0, distance: 0 });
  const [pickLoc, setPickLoc] = useState(false);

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
    const res = await run(() => api.cast());
    if (!res) return go("idle");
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
    view.current = { mode: "fight", far: 1, tension: 0.3, surging: false };
    setHud({ tension: 0.3, distance: res.fight.startDistance });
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
    if (res.outcome === "landed") return end({ key: "landed", fishId: res.fishId, weightKg: res.weightKg, xp: res.xp });
    const keys: Record<string, MsgKey> = { line_broke: "lineBroke", escaped: "escaped", timeout: "timeout", rejected: "error" };
    end({ key: keys[res.outcome] ?? "error" });
  };

  const loc = LOCATION_BY_ID[state.player.locationId]!;
  const bait = state.player.loadout.bait;
  const baitLeft = state.inventory[bait] ?? 0;
  const idle = phase === "idle" || phase === "result";
  const tensionPct = Math.min(100, hud.tension * 100);
  const fighting = phase === "fighting" || phase === "finishing";

  return (
    <div className="fishing">
      <Scene view={view} palette={LOCATIONS.indexOf(loc)} locationId={loc.id} bgHorizon={loc.bgHorizon} bgFocusX={loc.bgFocusX} bottomInset={150} />

      <button className="locbtn" disabled={!idle} onClick={() => setPickLoc((v) => !v)}>
        {loc.name[lang]}{loc.reserve ? ` · ${t("reserve")}` : ""} ▾
      </button>

      {pickLoc && idle && (
        <div className="locdialog">
          <div className="lochead">
            <h2>{t("chooseLocation")}</h2>
            <button className="mini ghost" onClick={() => setPickLoc(false)}>{t("close")}</button>
          </div>
          {LOCATIONS.map((l) => {
            const locked = state.player.level < l.minLevel;
            const paid = l.dailyFee === 0 || state.permits.includes(l.id);
            const here = l.id === loc.id;
            return (
              <article key={l.id} className={`loccard ${locked ? "locked" : ""} ${here ? "here" : ""}`}>
                <div className="locimg" style={{ backgroundImage: `url(/locations/${l.id}.jpg)`, backgroundPositionY: `${Math.round((l.bgHorizon ?? 0.4) * 100)}%` }}>
                  {l.reserve && <em>{t("reserve")}</em>}
                </div>
                <div className="locbody">
                  <h3>{l.name[lang]}</h3>
                  <p>{l.description[lang]}</p>
                  <p className="locfish">{t("fishHere")}: {l.spawns.map((sp) => FISH_BY_ID[sp.fishId]!.name[lang]).join(", ")}</p>
                  {here ? (
                    <span className="tagon">{t("youAreHere")}</span>
                  ) : locked ? (
                    <span className="lock">{t("needLevel")} {l.minLevel}</span>
                  ) : (
                    <button className="mini" onClick={async () => { setPickLoc(false); await run(() => api.location(l.id)); }}>
                      {t("go")}{paid ? "" : ` · ${t("dailyFee").toLowerCase()} ${l.dailyFee}`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {fighting && (
        <div className="hud">
          <div className="meter" aria-label={t("tension")}>
            <i className={hud.tension > 0.85 ? "hot" : hud.tension < 0.15 ? "cold" : ""} style={{ width: `${tensionPct}%` }} />
            <span className="redzone" />
          </div>
          <div className="hudrow"><span>{t("tension")}</span><span>{t("distance")}: {hud.distance.toFixed(1)} {t("m")}</span></div>
        </div>
      )}

      <div className="overlay">
        {fighting ? (
          <p className="hint">{t("holdHint")}</p>
        ) : result ? (
          <div className={`result ${result.key === "landed" ? "good" : ""}`}>
            <b>{t(result.key)}</b>
            {result.fishId && <span>{FISH_BY_ID[result.fishId]!.name[lang]}, {result.weightKg!.toFixed(2)} {t("kg")} · +{result.xp} {t("xp")}</span>}
          </div>
        ) : (
          <p className="hint">{phase === "waiting" ? t("waiting") : phase === "bite" ? t("bite") : `${t("slot_bait")}: ${baitLeft} ${t("pcs")}`}</p>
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
