import React from "react";
import { createRoot } from "react-dom/client";
import AccountShell from "./AccountShell.jsx";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./styles.css";
import "./upgrade.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AccountShell />
  </React.StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
}
