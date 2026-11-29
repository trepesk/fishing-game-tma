import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ReelsDemo } from "./screens/ReelsDemo";
import { RodsDemo } from "./screens/RodsDemo";
import { initTelegram } from "./telegram";
import "./styles.css";

initTelegram();
const demo = new URLSearchParams(location.search).get("demo");
createRoot(document.getElementById("root")!).render(demo === "rods" ? <RodsDemo /> : demo === "reels" ? <ReelsDemo /> : <App />);
