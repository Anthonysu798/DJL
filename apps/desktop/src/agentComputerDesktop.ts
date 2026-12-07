// FILE: agentComputerDesktop.ts
// Purpose: Wires DJL's computer-use overlay and floating preview into the desktop app: the
//          activity feed from the server, the surface windows, the user's two switches, the
//          Accessibility and Screen Recording status Settings shows, and Stop. Electron-bound;
//          the decisions live in computerOverlay.ts and computerOverlayLayout.ts.
// Layer: Desktop main process

import * as ChildProcess from "node:child_process";
import * as FS from "node:fs";
import * as Path from "node:path";

import type {
  AgentComputerSurfaceMessage,
  DesktopComputerOverlayPreferences,
  DesktopComputerPermissions,
} from "@djl/contracts";
import {
  app,
  BrowserWindow,
  desktopCapturer,
  ipcMain,
  nativeImage,
  screen,
  shell,
  systemPreferences,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from "electron";

import { APP_SNAP_SETTINGS_PANE_URLS } from "./appSnapIpc";
import { startAgentComputerFeed, stopAgentComputerWork } from "./computerActivityFeed";
import { AgentComputerSurfaces, type SurfaceWindow } from "./computerOverlay";
import { normalizeOverlayPreferences, type DisplayInfo, type Rect } from "./computerOverlayLayout";
import { COMPUTER_SURFACE_CHANNELS } from "./computerSurfaceChannels";
import { computerSurfaceUrl, computerSurfaceWindowOptions } from "./computerSurfaceWindow";

export const AGENT_COMPUTER_IPC = {
  permissions: "desktop:computer-permissions",
  openPrivacyPane: "desktop:computer-open-privacy-pane",
  overlayPreferences: "desktop:computer-overlay-preferences",
} as const;

export function readDesktopComputerPermissions(): DesktopComputerPermissions {
  if (process.platform !== "darwin") return { accessibility: false, screenRecording: false };
  return {
    // Reading never prompts: `false` asks macOS not to show its dialog.
    accessibility: systemPreferences.isTrustedAccessibilityClient(false),
    screenRecording: systemPreferences.getMediaAccessStatus("screen") === "granted",
  };
}

function displays(): DisplayInfo[] {
  return screen
    .getAllDisplays()
    .map((display) => ({ id: display.id, bounds: display.bounds, workArea: display.workArea }));
}

async function captureWindow(windowNumber: number) {
  const sources = await desktopCapturer.getSources({
    types: ["window"],
    thumbnailSize: { width: 640, height: 400 },
    fetchWindowIcons: false,
  });
  const source = sources.find((entry) => entry.id.startsWith(`window:${windowNumber}:`));
  if (!source || source.thumbnail.isEmpty()) return null;
  const size = source.thumbnail.getSize();
  return {
    dataUrl: `data:image/jpeg;base64,${source.thumbnail.toJPEG(72).toString("base64")}`,
    width: size.width,
    height: size.height,
  };
}

const appIcons = new Map<string, Promise<string | null>>();
function appIcon(target: { bundleId: string; pid?: number }): Promise<string | null> {
  const { pid } = target;
  if (pid === undefined) return Promise.resolve(null);
  let icon = appIcons.get(target.bundleId);
  if (!icon) {
    icon = new Promise<string | null>((resolve) => {
      ChildProcess.execFile(
        "lsappinfo",
        ["info", "-only", "bundlepath", String(pid)],
        (error, stdout) => {
          const bundle = error ? undefined : /"LSBundlePath"="([^"]+\.app)"/.exec(stdout)?.[1];
          if (!bundle) return resolve(null);
          // Quick Look's thumbnail of an app bundle is its icon (app.getFileIcon can crash here).
          nativeImage
            .createThumbnailFromPath(bundle, { width: 64, height: 64 })
            .then((image) => resolve(image.isEmpty() ? null : image.toDataURL()))
            .catch(() => resolve(null));
        },
      );
    });
    appIcons.set(target.bundleId, icon);
  }
  return icon;
}

/** One surface window; messages wait until its page says it is ready. */
function createSurfaceWindow(
  kind: "overlay" | "preview",
  bounds: Rect,
  options: { readonly entryUrl: string; readonly preload: string; readonly offscreen: boolean },
  surfaces: Map<number, (event: IpcMainEvent) => void>,
): SurfaceWindow {
  const window = new BrowserWindow(
    computerSurfaceWindowOptions(kind, bounds, options.preload, options.offscreen),
  );
  if (kind === "overlay") window.setIgnoreMouseEvents(true);
  window.setAlwaysOnTop(true, "screen-saver");
  window.setVisibleOnAllWorkspaces(true, {
    visibleOnFullScreen: true,
    skipTransformProcessType: true,
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  const queue: AgentComputerSurfaceMessage[] = [];
  let ready = false;
  const contentsId = window.webContents.id;
  surfaces.set(contentsId, () => {
    ready = true;
    for (const message of queue.splice(0))
      window.webContents.send(COMPUTER_SURFACE_CHANNELS.message, message);
  });
  window.once("closed", () => surfaces.delete(contentsId));
  void window.loadURL(computerSurfaceUrl(kind, options.entryUrl)).catch(() => undefined);
  return {
    send: (message) => {
      if (window.isDestroyed()) return;
      if (ready) window.webContents.send(COMPUTER_SURFACE_CHANNELS.message, message);
      else queue.push(message);
    },
    showInactive: () => {
      if (!window.isDestroyed()) window.showInactive();
    },
    hide: () => {
      if (!window.isDestroyed()) window.hide();
    },
    setBounds: (next) => {
      if (!window.isDestroyed()) window.setBounds(next);
    },
    isDestroyed: () => window.isDestroyed(),
    destroy: () => {
      if (!window.isDestroyed()) window.destroy();
    },
  };
}

export function startAgentComputerDesktop(options: {
  /** The renderer's entry page; the surface page sits beside it. */
  readonly entryUrl: string;
  readonly preload: string;
  /** Background test runs: the surfaces render off screen and never show. */
  readonly background: boolean;
  readonly backendWsUrl: () => string;
  /** Whether an IPC sender is DJL's own main window. */
  readonly isTrustedSender: (event: IpcMainInvokeEvent) => boolean;
  readonly onError: (message: string, error: unknown) => void;
}): { dispose(): void } {
  const preferencesPath = Path.join(app.getPath("userData"), "computer-overlay.json");
  let preferences: DesktopComputerOverlayPreferences = (() => {
    try {
      return normalizeOverlayPreferences(JSON.parse(FS.readFileSync(preferencesPath, "utf8")));
    } catch {
      return normalizeOverlayPreferences(undefined);
    }
  })();
  const ready = new Map<number, (event: IpcMainEvent) => void>();
  const surfaces = new AgentComputerSurfaces({
    createWindow: (kind, bounds) =>
      createSurfaceWindow(
        kind,
        bounds,
        { entryUrl: options.entryUrl, preload: options.preload, offscreen: options.background },
        ready,
      ),
    displays,
    primary: () => {
      const display = screen.getPrimaryDisplay();
      return { id: display.id, bounds: display.bounds, workArea: display.workArea };
    },
    preferences: () => preferences,
    showWindows: !options.background,
    screenAccess: () => readDesktopComputerPermissions().screenRecording,
    // Background test runs never capture the screen: capturing shows macOS's recording indicator.
    ...(options.background ? {} : { captureWindow }),
    appIcon,
  });
  const feed = startAgentComputerFeed({
    url: options.backendWsUrl,
    cursor: () => preferences.cursor,
    onEvent: (event) => surfaces.handle(event),
  });

  const onReady = (event: IpcMainEvent) => ready.get(event.sender.id)?.(event);
  const onStop = (event: IpcMainEvent, threadId: unknown) => {
    if (!ready.has(event.sender.id) || typeof threadId !== "string") return;
    void stopAgentComputerWork(options.backendWsUrl(), threadId).catch((error) =>
      options.onError("[DJL computer] Preview Stop could not reach the server", error),
    );
  };
  const onOpenScreenSettings = (event: IpcMainEvent) => {
    if (!ready.has(event.sender.id)) return;
    void shell.openExternal(APP_SNAP_SETTINGS_PANE_URLS["screen-recording"]).catch(() => undefined);
  };
  ipcMain.on(COMPUTER_SURFACE_CHANNELS.ready, onReady);
  ipcMain.on(COMPUTER_SURFACE_CHANNELS.stop, onStop);
  ipcMain.on(COMPUTER_SURFACE_CHANNELS.openScreenSettings, onOpenScreenSettings);
  ipcMain.handle(AGENT_COMPUTER_IPC.permissions, (event) => {
    if (!options.isTrustedSender(event)) throw new Error("Untrusted Computer sender.");
    return readDesktopComputerPermissions();
  });
  ipcMain.handle(AGENT_COMPUTER_IPC.openPrivacyPane, async (event, pane: unknown) => {
    if (!options.isTrustedSender(event)) throw new Error("Untrusted Computer sender.");
    if (pane !== "accessibility" && pane !== "screen-recording") return;
    // Opens the pane only: the user decides there, and DJL never changes it.
    await shell.openExternal(APP_SNAP_SETTINGS_PANE_URLS[pane]);
  });
  ipcMain.handle(AGENT_COMPUTER_IPC.overlayPreferences, (event, value: unknown) => {
    if (!options.isTrustedSender(event)) throw new Error("Untrusted Computer sender.");
    const next = normalizeOverlayPreferences(value);
    const cursorChanged = next.cursor !== preferences.cursor;
    preferences = next;
    try {
      FS.writeFileSync(preferencesPath, JSON.stringify(next));
    } catch (error) {
      options.onError("[DJL computer] Could not save the overlay switches", error);
    }
    // The server waits for the on-screen cursor only while someone draws it.
    if (cursorChanged) feed.restart();
  });

  return {
    dispose: () => {
      feed.dispose();
      surfaces.dispose();
      ipcMain.removeListener(COMPUTER_SURFACE_CHANNELS.ready, onReady);
      ipcMain.removeListener(COMPUTER_SURFACE_CHANNELS.stop, onStop);
      ipcMain.removeListener(COMPUTER_SURFACE_CHANNELS.openScreenSettings, onOpenScreenSettings);
      ipcMain.removeHandler(AGENT_COMPUTER_IPC.permissions);
      ipcMain.removeHandler(AGENT_COMPUTER_IPC.openPrivacyPane);
      ipcMain.removeHandler(AGENT_COMPUTER_IPC.overlayPreferences);
    },
  };
}
