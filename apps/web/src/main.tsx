import { createRoot } from "react-dom/client";
import { App } from "./App";
import { LinesDemo } from "./screens/LinesDemo";
import { ReelsDemo } from "./screens/ReelsDemo";
import { RodsDemo } from "./screens/RodsDemo";
import { FloatsDemo } from "./screens/FloatsDemo";
import { initTelegram } from "./telegram";
import "./styles.css";

initTelegram();
const demo = new URLSearchParams(location.search).get("demo");
createRoot(document.getElementById("root")!).render(demo === "rods" ? <RodsDemo /> : demo === "reels" ? <ReelsDemo /> : demo === "lines" ? <LinesDemo /> : demo === "floats" ? <FloatsDemo /> : <App />);
