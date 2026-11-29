import { createRoot } from "react-dom/client";
import { App } from "./App";
import { LinesDemo } from "./screens/LinesDemo";
import { TackleDemo } from "./screens/TackleDemo";
import { ReelsDemo } from "./screens/ReelsDemo";
import { RodsDemo } from "./screens/RodsDemo";
import { FloatsDemo } from "./screens/FloatsDemo";
import { StrikeDemo } from "./screens/StrikeDemo";
import { initTelegram } from "./telegram";
import { initTheme } from "./theme";
import "./styles.css";
import "./themes.css";
import "./loading.css";
import { LoadingDemo } from "./screens/LoadingDemo";

initTelegram();
initTheme();
const demo = new URLSearchParams(location.search).get("demo");
createRoot(document.getElementById("root")!).render(demo === "loading" ? <LoadingDemo /> : demo === "rods" ? <RodsDemo /> : demo === "reels" ? <ReelsDemo /> : demo === "lines" ? <LinesDemo /> : demo === "tackle" ? <TackleDemo /> : demo === "floats" ? <FloatsDemo /> : demo === "strike" ? <StrikeDemo /> : <App />);
