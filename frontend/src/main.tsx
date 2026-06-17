// Vite entry point. Mounts the React app in StrictMode for dev-time double-render checks.
import React from "react";
import ReactDOM from "react-dom/client";
import "./i18n/config";
import "./index.css";
import App from "./App";

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
