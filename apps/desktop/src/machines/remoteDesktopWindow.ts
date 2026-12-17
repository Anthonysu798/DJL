// FILE: remoteDesktopWindow.ts
// Purpose: The "Take control" viewer: KasmVNC's web client for an SSH machine's desktop, in its
//          own window, through the local end of DJL's SSH tunnel.
// Layer: Desktop main process (machines)
//
// The window gets a throwaway in-memory session: no cookies or storage shared with DJL or its
// browser, no preload, sandboxed. It may load only http/ws on 127.0.0.1:<tunnel port>; the
// session password goes in an Authorization header for that origin and never into a URL.

import { randomUUID } from "node:crypto";

import { BrowserWindow, session as electronSession } from "electron";

export interface RemoteDesktopViewerInput {
  readonly title: string;
  readonly localPort: number;
  readonly username: string;
  readonly password: string;
  readonly devTools: boolean;
  readonly onClosed: () => void;
}

export interface RemoteDesktopViewer {
  focus(): void;
  close(): void;
}

const ALLOWED_PERMISSIONS: ReadonlySet<string> = new Set([
  "clipboard-read",
  "clipboard-sanitized-write",
  "fullscreen",
  "pointerLock",
  "keyboardLock",
]);

/** True for the tunnel's own http/ws origin and the blob:/data: URLs its page makes. */
export function isAllowedViewerUrl(rawUrl: string, localPort: number): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol === "data:") return true;
  if (url.protocol === "blob:") return url.origin === `http://127.0.0.1:${localPort}`;
  return (
    (url.protocol === "http:" || url.protocol === "ws:") &&
    url.hostname === "127.0.0.1" &&
    url.port === String(localPort) &&
    url.username === "" &&
    url.password === ""
  );
}

export function basicAuthHeader(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`, "utf8").toString("base64")}`;
}

export function openRemoteDesktopWindow(input: RemoteDesktopViewerInput): RemoteDesktopViewer {
  const port = input.localPort;
  // No "persist:" prefix: Electron keeps this session in memory only.
  const partition = `djl-remote-desktop-${randomUUID()}`;
  const ses = electronSession.fromPartition(partition, { cache: false });
  const authorization = basicAuthHeader(input.username, input.password);

  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedViewerUrl(details.url, port) });
  });
  ses.webRequest.onBeforeSendHeaders(
    { urls: [`http://127.0.0.1:${port}/*`, `ws://127.0.0.1:${port}/*`] },
    (details, callback) => {
      callback({ requestHeaders: { ...details.requestHeaders, Authorization: authorization } });
    },
  );
  ses.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(ALLOWED_PERMISSIONS.has(permission)),
  );
  ses.setPermissionCheckHandler((_contents, permission) => ALLOWED_PERMISSIONS.has(permission));
  ses.on("will-download", (event) => event.preventDefault());

  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 640,
    minHeight: 400,
    title: input.title,
    backgroundColor: "#000000",
    autoHideMenuBar: true,
    webPreferences: {
      partition,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      devTools: input.devTools,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const guard = (event: Electron.Event, url: string) => {
    if (!isAllowedViewerUrl(url, port)) event.preventDefault();
  };
  window.webContents.on("will-navigate", guard);
  window.webContents.on("will-redirect", guard);
  // Keep "Take control — <machine>" instead of the page's own title.
  window.on("page-title-updated", (event) => event.preventDefault());
  window.once("closed", () => {
    void ses.clearStorageData().catch(() => undefined);
    input.onClosed();
  });
  void window.loadURL(`http://127.0.0.1:${port}/`);

  return {
    focus: () => {
      if (window.isDestroyed()) return;
      if (window.isMinimized()) window.restore();
      window.focus();
    },
    close: () => {
      if (!window.isDestroyed()) window.close();
    },
  };
}
