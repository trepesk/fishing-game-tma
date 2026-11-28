import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initTelegram } from "./telegram";
import "./styles.css";
import "./themes.css";

initTelegram();
createRoot(document.getElementById("root")!).render(<App />);
