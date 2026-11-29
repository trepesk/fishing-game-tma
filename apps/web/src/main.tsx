import { createRoot } from "react-dom/client";
import { App } from "./App";
import { LinesDemo } from "./screens/LinesDemo";
import { TackleDemo } from "./screens/TackleDemo";
import { ReelsDemo } from "./screens/ReelsDemo";
import { RodsDemo } from "./screens/RodsDemo";
import { FloatsDemo } from "./screens/FloatsDemo";
import { initTelegram } from "./telegram";
import "./styles.css";
import "./themes.css";

initTelegram();
// Демо оформления меню: ?ui=a|b|c (запоминается на этом устройстве), ?ui=off возвращает текущее
const ui = new URLSearchParams(location.search).get("ui");
try { if (ui) localStorage.setItem("ui", ui); } catch { /* приватный режим */ }
const uiNow = ui ?? (() => { try { return localStorage.getItem("ui"); } catch { return null; } })();
if (uiNow && uiNow !== "off") document.documentElement.dataset.ui = uiNow;
const demo = new URLSearchParams(location.search).get("demo");
createRoot(document.getElementById("root")!).render(demo === "rods" ? <RodsDemo /> : demo === "reels" ? <ReelsDemo /> : demo === "lines" ? <LinesDemo /> : demo === "tackle" ? <TackleDemo /> : demo === "floats" ? <FloatsDemo /> : <App />);
