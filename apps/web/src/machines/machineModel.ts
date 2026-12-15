// FILE: machineModel.ts
// Purpose: Pure helpers for remote DJL machines: which machine is active, status tones, the
//          subtitle a machine row shows, and the menu order.
// Layer: Web logic (no React)

import type {
  DesktopMachine,
  DesktopMachineSshServer,
  DesktopMachineStatus,
  DesktopMachinesState,
  MachineAccessAddress,
  MachineHostCapabilities,
} from "@djl/contracts";

export const LOCAL_MACHINE_ID = "local";

export type MachineStatusTone = "neutral" | "success" | "warning" | "danger";

const STATUS_TONE: Record<DesktopMachineStatus, MachineStatusTone> = {
  connected: "success",
  connecting: "warning",
  installing: "warning",
  offline: "neutral",
  error: "danger",
};

export function machineStatusTone(status: DesktopMachineStatus): MachineStatusTone {
  return STATUS_TONE[status];
}

/** Connecting and installing breathe; everything else holds still. */
export function machineStatusBusy(status: DesktopMachineStatus): boolean {
  return status === "connecting" || status === "installing";
}

/** True when the window shows a machine other than this computer. */
export function isRemoteMachineActive(state: DesktopMachinesState | null | undefined): boolean {
  return Boolean(state && state.activeId !== LOCAL_MACHINE_ID);
}

/** The machine the window shows, or null for this computer (or before state arrives). */
export function activeRemoteMachine(
  state: DesktopMachinesState | null | undefined,
): DesktopMachine | null {
  if (!state || state.activeId === LOCAL_MACHINE_ID) return null;
  return state.machines.find((machine) => machine.id === state.activeId) ?? null;
}

/** Saved machines only (the registry may or may not list "local"), in a stable name order. */
export function savedMachines(
  state: DesktopMachinesState | null | undefined,
): ReadonlyArray<DesktopMachine> {
  return (state?.machines ?? [])
    .filter((machine) => machine.id !== LOCAL_MACHINE_ID && machine.kind !== "local")
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

/** `user@host` for an SSH machine, the endpoint host for a link machine, else null. */
export function machineAddress(
  machine: DesktopMachine,
  sshServers: ReadonlyArray<DesktopMachineSshServer>,
): string | null {
  if (machine.kind === "ssh") {
    const server = sshServers.find((candidate) => candidate.id === machine.serverId);
    return server ? `${server.username}@${server.host}` : null;
  }
  if (machine.kind === "link" && machine.endpoint) {
    try {
      return new URL(machine.endpoint).host;
    } catch {
      return machine.endpoint;
    }
  }
  return null;
}

/** Tailscale first, then LAN, public and loopback; the server's order is kept within a kind. */
export function sortAccessAddresses(
  addresses: ReadonlyArray<MachineAccessAddress>,
): ReadonlyArray<MachineAccessAddress> {
  const rank: Record<MachineAccessAddress["kind"], number> = {
    tailscale: 0,
    lan: 1,
    public: 2,
    loopback: 3,
  };
  return addresses.toSorted((a, b) => rank[a.kind] - rank[b.kind]);
}

/** Minutes left until `expiresAt`, never below zero. */
export function minutesUntil(expiresAt: number, now: number): number {
  return Math.max(0, Math.ceil((expiresAt - now) / 60_000));
}

/** Settings pages that act on a capability the connected machine may not have. */
const SETTINGS_SECTION_CAPABILITY = {
  computer: "computerUse",
  "local-models": "localModels",
  dictation: "dictation",
} as const satisfies Record<string, keyof MachineHostCapabilities>;

/**
 * Settings pages to hide while the window shows a remote machine that lacks what they need.
 * Nothing is hidden on this computer or before the capabilities load.
 */
export function machineHiddenSettingsSections(
  remote: boolean,
  capabilities: MachineHostCapabilities | null,
): ReadonlySet<string> {
  if (!remote || !capabilities) return new Set();
  return new Set(
    Object.entries(SETTINGS_SECTION_CAPABILITY)
      .filter(([, capability]) => !capabilities[capability])
      .map(([section]) => section),
  );
}
