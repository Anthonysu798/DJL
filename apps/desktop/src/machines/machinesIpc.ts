// FILE: machinesIpc.ts
// Purpose: Shared main/preload channel names for remote DJL machines (DesktopBridge.machines).

export const MACHINES_IPC_CHANNELS = {
  /** Pushed to every DJL window when the list, a status or the active machine changes. */
  state: "desktop:machines-state",
  getState: "desktop:machines-get-state",
  listSshServers: "desktop:machines-list-ssh-servers",
  addSsh: "desktop:machines-add-ssh",
  addLink: "desktop:machines-add-link",
  rename: "desktop:machines-rename",
  remove: "desktop:machines-remove",
  switchTo: "desktop:machines-switch",
  connect: "desktop:machines-connect",
  update: "desktop:machines-update",
  restart: "desktop:machines-restart",
  stop: "desktop:machines-stop",
  logs: "desktop:machines-logs",
} as const;
