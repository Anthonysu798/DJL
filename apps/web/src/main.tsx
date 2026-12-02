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
import { installGlassOverlayCutout } from "./lib/glassOverlayCutout";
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
  // On whole-window glass a backdrop blur cannot hide the page behind a translucent menu or
  // dialog, so the page is cut out from under each overlay instead. Idle unless one is open.
  const disposeGlassOverlayCutout = installGlassOverlayCutout(
    document.getElementById("root") as HTMLElement,
  );
  if (import.meta.hot) import.meta.hot.dispose(disposeGlassOverlayCutout);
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
