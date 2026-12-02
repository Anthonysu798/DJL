// FILE: main.ts
// Purpose: Electron entry point. Starts the login shell read, then loads the main process.
// Layer: Desktop main process
// Depends on: shellEnvironmentAtLaunch, desktopMain.

// The backend waits for the login shell, which takes hundreds of milliseconds on macOS. Loading
// the main process pulls in large libraries first, so start the shell before loading it.
import "./shellEnvironmentAtLaunch";

// Loaded as a separate chunk so its libraries load after the shell has started. It runs before
// Electron's `ready` event, which needs the event loop.
void import("./desktopMain").catch((error: unknown) => {
  // Report a failure the way a startup error in the main process always has.
  setImmediate(() => {
    throw error;
  });
});
