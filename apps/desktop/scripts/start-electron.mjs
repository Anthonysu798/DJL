import { spawn } from "node:child_process";

import { buildWindowMaterialAddon } from "./build-window-material-addon.mjs";
import { desktopDir, resolveElectronPath } from "./electron-launcher.mjs";

if (process.platform === "darwin") {
  try {
    buildWindowMaterialAddon({ arch: process.arch });
  } catch (error) {
    // The app falls back to plain vibrancy without the addon.
    console.warn(`[window-material] Addon build failed, blur slider disabled: ${error}`);
  }
}

const childEnv = { ...process.env };
delete childEnv.ELECTRON_RUN_AS_NODE;

const child = spawn(resolveElectronPath(), ["dist-electron/main.js"], {
  stdio: "inherit",
  cwd: desktopDir,
  env: childEnv,
});

child.on("error", (error) => {
  console.error(
    `Electron launch failed (${error.code ?? error.name}). Check the desktop runtime installation and local launch policy.`,
  );
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
