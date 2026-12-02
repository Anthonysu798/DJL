import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import "@fontsource-variable/jetbrains-mono";
import "./bundledFonts.css";
import "./index.css";

import { appHistory } from "./appNavigation";
import { getRouter } from "./router";
import { APP_DISPLAY_NAME } from "./branding";
import { isElectron } from "./env";
import { initializeRendererI18n } from "./i18n";
import { prewarmThreadRoute } from "./startup/prewarmThreadRoute";
import { markStartup } from "./startup/timeline";
import { useStore } from "./store";
import { addWsTransportStateListener } from "./wsTransportEvents";

// The application graph has been fetched and evaluated by the time this line runs.
markStartup("app-loaded");
addWsTransportStateListener(
  (state) => {
    if (state === "open") markStartup("ws-open");
  },
  { replayCurrent: true },
);
const stopWatchingHydration = useStore.subscribe((state) => {
  if (!state.threadsHydrated) return;
  markStartup("snapshot-applied");
  stopWatchingHydration();
});

const router = getRouter(appHistory);

document.title = APP_DISPLAY_NAME;

if (isElectron) {
  document.documentElement.dataset.runtime = "electron";
}

async function renderApp(): Promise<void> {
  await initializeRendererI18n();

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
  // The first navigation always lands on a thread. Fetch that chunk now, in
  // parallel with the backend boot, instead of after the thread is created.
  prewarmThreadRoute(router);
}

void renderApp();
