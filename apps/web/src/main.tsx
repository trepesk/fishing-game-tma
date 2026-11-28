import { createRoot } from "react-dom/client";
import { App } from "./App";
import { RodsDemo } from "./screens/RodsDemo";
import { ShopDemo } from "./screens/ShopDemo";
import { initTelegram } from "./telegram";
import "./styles.css";

initTelegram();
const demo = new URLSearchParams(location.search).get("demo");
createRoot(document.getElementById("root")!).render(demo === "rods" ? <RodsDemo /> : demo === "shop" ? <ShopDemo /> : <App />);
