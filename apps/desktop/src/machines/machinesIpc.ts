// FILE: machinesIpc.ts
// Purpose: Shared main/preload channel names for remote DJL machines (DesktopBridge.machines).

export const MACHINES_IPC_CHANNELS = {
  /** Pushed to every DJL window when the list, a status or the active machine changes. */
  state: "desktop:machines-state",
  /** Pushed when windows must reconnect to another backend URL, with the active machine id. */
  endpointChanged: "desktop:machines-endpoint-changed",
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
  tools: "desktop:machines-tools",
  installTools: "desktop:machines-install-tools",
  desktop: "desktop:machines-desktop",
  installDesktop: "desktop:machines-install-desktop",
  openDesktop: "desktop:machines-open-desktop",
  stopDesktop: "desktop:machines-stop-desktop",
  removeDesktop: "desktop:machines-remove-desktop",
  jobs: "desktop:machines-jobs",
  ackJob: "desktop:machines-ack-job",
} as const;
