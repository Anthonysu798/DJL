// FILE: legacyBundleBridgeRuntime.ts
// Purpose: Runs the legacy bundle bridge at startup with real network, file system and UI.

import * as ChildProcess from "node:child_process";
import * as Crypto from "node:crypto";
import * as FS from "node:fs";
import * as FSP from "node:fs/promises";
import * as OS from "node:os";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { BrowserWindow, dialog, shell } from "electron";

import { installCurrentDjlOverLegacyBundle } from "./legacyBundleBridge";

const CANONICAL_MANIFEST_URL =
  "https://github.com/Anthonysu798/DJL/releases/latest/download/desktop-mac.yml";
const MANUAL_DOWNLOAD_URL = "https://slcor.com/download";

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok || !response.body) throw new Error(`${url} returned HTTP ${response.status}.`);
  return response;
}

function runCommand(command: string, args: readonly string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    ChildProcess.execFile(command, [...args], (error, _stdout, stderr) => {
      if (error) reject(new Error(`${command} failed: ${stderr.trim() || error.message}`));
      else resolve();
    });
  });
}

async function sha512Base64(path: string): Promise<string> {
  const hash = Crypto.createHash("sha512");
  await pipeline(FS.createReadStream(path), hash);
  return hash.digest("base64");
}

function showProgressWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 420,
    height: 150,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: "DJL",
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const html = `<!doctype html><meta charset="utf-8"><body style="font:13px -apple-system,sans-serif;margin:28px;color:#222">
<b style="font-size:15px">Finishing DJL's update…</b>
<p style="color:#666;line-height:1.5">DJL is downloading its latest version. This takes about a minute, then DJL reopens by itself.</p></body>`;
  void window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return window;
}

/**
 * Returns true when the current DJL replaced this bundle and is reopening; the caller must stop
 * starting up. Returns false when the bridge could not finish, after offering a manual download, so
 * this legacy build keeps working until the next launch tries again.
 */
export async function runLegacyBundleBridgeOnStartup(input: {
  readonly genericFeedUrl: string | null;
  readonly isArm64Mac: boolean;
  readonly log: (message: string) => void;
}): Promise<boolean> {
  const progress = showProgressWindow();
  const result = await installCurrentDjlOverLegacyBundle({
    manifestUrls: [
      ...(input.genericFeedUrl
        ? [`${input.genericFeedUrl.replace(/\/+$/, "")}/desktop-mac.yml`]
        : []),
      CANONICAL_MANIFEST_URL,
    ],
    execPath: process.execPath,
    isArm64Mac: input.isArm64Mac,
    tmpdir: OS.tmpdir(),
    fetchText: async (url) => (await fetchOk(url)).text(),
    download: async (url, destination) => {
      const response = await fetchOk(url);
      await pipeline(
        Readable.fromWeb(response.body as import("node:stream/web").ReadableStream),
        FS.createWriteStream(destination),
      );
    },
    fileSize: async (path) => (await FSP.stat(path)).size,
    sha512Base64,
    run: runCommand,
    makeTempDir: (parent, prefix) => FSP.mkdtemp(`${parent}/${prefix}`),
    exists: async (path) => FS.existsSync(path),
    rename: (from, to) => FSP.rename(from, to),
    remove: (path) => FSP.rm(path, { recursive: true, force: true }),
    log: input.log,
  });
  if (!progress.isDestroyed()) progress.destroy();

  if (result.status === "installed") {
    // Reopen once this process has exited and released DJL's single-instance lock.
    ChildProcess.spawn("/bin/sh", ["-c", 'sleep 1; /usr/bin/open "$1"', "sh", result.bundlePath], {
      detached: true,
      stdio: "ignore",
    }).unref();
    return true;
  }

  const choice = await dialog.showMessageBox({
    type: "warning",
    buttons: ["Download DJL", "Not now"],
    defaultId: 0,
    cancelId: 1,
    message: "DJL couldn't finish updating",
    detail:
      "This copy of DJL can't install new versions by itself anymore. Download the latest DJL and drag it into Applications to replace this one. Your chats and settings stay as they are.",
  });
  if (choice.response === 0) await shell.openExternal(MANUAL_DOWNLOAD_URL);
  return false;
}
