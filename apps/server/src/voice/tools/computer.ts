// FILE: computer.ts
// Purpose: Opening apps and websites for the voice agent. Arguments go to `open` as an array, never
// through a shell, and only http(s) links are opened.

import { execFile } from "node:child_process";

export type RunCommand = (command: string, args: readonly string[]) => Promise<void>;

export const runCommand: RunCommand = (command, args) =>
  new Promise((resolve, reject) => {
    execFile(command, [...args], { timeout: 15_000 }, (error) =>
      error ? reject(error) : resolve(),
    );
  });

export interface ComputerTools {
  /** Resolves false when no app has that name. */
  readonly openApp: (name: string) => Promise<boolean>;
  readonly openUrl: (url: string) => Promise<boolean>;
  /** 0 to 100. Resolves false where DJL can't set it (only macOS today). */
  readonly setVolume: (percent: number) => Promise<boolean>;
}

/** A name that could be an app; nothing that looks like a path or a flag. */
const APP_NAME = /^[\p{L}\p{N}][\p{L}\p{N} .&'+-]{0,79}$/u;
/** Windows opens apps through cmd.exe `start`, so its operators (& here) are never allowed. */
const WINDOWS_APP_NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'+-]{0,79}$/u;

export function safeWebUrl(raw: string): string | null {
  const text = raw.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function computerTools(
  options: { readonly platform?: NodeJS.Platform; readonly run?: RunCommand } = {},
): ComputerTools {
  const platform = options.platform ?? process.platform;
  const run = options.run ?? runCommand;
  return {
    openApp: async (name) => {
      const app = name.trim().replace(/\.app$/i, "");
      if (!(platform === "win32" ? WINDOWS_APP_NAME : APP_NAME).test(app)) return false;
      try {
        if (platform === "darwin") await run("open", ["-a", app]);
        else if (platform === "win32") await run("cmd", ["/c", "start", "", app]);
        else await run("gtk-launch", [app.toLowerCase()]);
        return true;
      } catch {
        return false;
      }
    },
    setVolume: async (percent) => {
      if (platform !== "darwin" || !Number.isFinite(percent)) return false;
      const level = Math.round(Math.min(100, Math.max(0, percent)));
      try {
        await run("osascript", ["-e", `set volume output volume ${level}`]);
        return true;
      } catch {
        return false;
      }
    },
    openUrl: async (raw) => {
      const url = safeWebUrl(raw);
      if (!url) return false;
      try {
        if (platform === "darwin") await run("open", [url]);
        else if (platform === "win32") await run("explorer", [url]);
        else await run("xdg-open", [url]);
        return true;
      } catch {
        return false;
      }
    },
  };
}
