// FILE: computerSurfaceWindow.ts
// Purpose: How the computer-use overlay and floating preview windows are made: macOS panels
//          that never take focus or keys, float over every Space and full-screen app, and (the
//          overlay) let every click through to the user's apps.

import type { BrowserWindowConstructorOptions } from "electron";

import type { Rect } from "./computerOverlayLayout";

export function computerSurfaceWindowOptions(
  kind: "overlay" | "preview",
  bounds: Rect,
  preload: string,
  /** Background test runs render off screen: nothing ever appears on the user's displays. */
  offscreen: boolean,
): BrowserWindowConstructorOptions {
  return {
    ...bounds,
    title: kind === "overlay" ? "DJL Computer Use Overlay" : "DJL Computer Use Preview",
    type: "panel",
    show: false,
    focusable: false,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    enableLargerThanScreen: kind === "overlay",
    ...(kind === "preview" ? { acceptFirstMouse: true } : {}),
    webPreferences: {
      preload,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      ...(offscreen ? { offscreen: true } : {}),
    },
  };
}

const surfaceWindowIds = new Set<number>();

/** Remembers a window as an overlay or preview, never the app's own window. */
export function markComputerSurfaceWindow(id: number): void {
  surfaceWindowIds.add(id);
}

/** The app's own windows: every fallback that picks "a window" must choose from these. */
export function appWindows<T extends { readonly id: number }>(windows: readonly T[]): T[] {
  return windows.filter((window) => !surfaceWindowIds.has(window.id));
}

/** The surface page, served beside the app's own entry page. */
export function computerSurfaceUrl(kind: "overlay" | "preview", entryUrl: string): string {
  const url = new URL("computer-surface.html", entryUrl);
  url.searchParams.set("surface", kind);
  return url.toString();
}
