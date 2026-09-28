import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initializeAnalytics } from "./lib/analytics";
import "./styles.css";
import "./free-report-v2.css";
import "./ink-atmosphere.css";

initializeAnalytics();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Installation is optional; the web experience remains available.
    });
  });
} else if ("serviceWorker" in navigator) {
  // A production PWA may previously have been opened on this localhost origin.
  // Do not let its cache serve stale source modules during local development.
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => void registration.unregister());
  });
}
