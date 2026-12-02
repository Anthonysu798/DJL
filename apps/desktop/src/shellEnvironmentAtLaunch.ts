// FILE: shellEnvironmentAtLaunch.ts
// Purpose: Starts reading the login shell environment the moment the main process starts.
// Layer: Desktop main process
// Exports: the running read, its abort controller, and when it started and settled.

import { syncShellEnvironment } from "./syncShellEnvironment";

// main.ts imports this module before loading the rest of the main process (desktopMain.ts), so the
// login shell (hundreds of milliseconds on macOS) runs while that loads. The backend waits for it.
export const shellEnvironmentStartedAtEpochMs = Date.now();
export const shellEnvironmentAbort = new AbortController();
let settled = false;
export const shellEnvironmentReady = syncShellEnvironment(process.env, {
  signal: shellEnvironmentAbort.signal,
}).finally(() => {
  settled = true;
});

export function isShellEnvironmentSettled(): boolean {
  return settled;
}
