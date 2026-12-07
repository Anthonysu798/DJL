// IPC between the main process and the computer-use overlay and preview windows.
export const COMPUTER_SURFACE_CHANNELS = {
  message: "desktop:computer-surface-message",
  ready: "desktop:computer-surface-ready",
  stop: "desktop:computer-surface-stop",
  openScreenSettings: "desktop:computer-surface-open-screen-settings",
} as const;
