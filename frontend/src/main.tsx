import React from "react";
import { createRoot } from "react-dom/client";
import "dockview/dist/styles/dockview.css";
import "./styles/tokens.css";
import "./styles/dockview-paper.css";
import "./styles/broadsheet.css";
import App from "./App";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
