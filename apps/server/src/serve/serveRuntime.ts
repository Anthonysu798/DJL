// FILE: serveRuntime.ts
// Purpose: Process-wide facts about how this backend was started (`djl serve` or not, the
//          machine name, the phone gateway), read by RPC handlers and harness login specs.
// Layer: Server runtime state

import os from "node:os";

import type { MachinePhonePairing } from "@djl/contracts";

export interface PhoneGatewayHandle {
  readonly running: () => boolean;
  readonly pairing: () => MachinePhonePairing;
  readonly refresh: () => Promise<MachinePhonePairing>;
}

interface ServeRuntimeState {
  serveMode: boolean;
  machineName: string | null;
  gateway: PhoneGatewayHandle | null;
}

const state: ServeRuntimeState = { serveMode: false, machineName: null, gateway: null };

export const serveRuntime = {
  get serveMode(): boolean {
    return state.serveMode;
  },
  get gateway(): PhoneGatewayHandle | null {
    return state.gateway;
  },
  machineName(): string {
    return state.machineName?.trim() || os.hostname() || "DJL machine";
  },
  set(patch: Partial<ServeRuntimeState>): void {
    Object.assign(state, patch);
  },
};

/** No display to open a browser on: `djl serve`, or Linux without X11/Wayland. */
export function isHeadlessHost(
  input: {
    readonly serveMode?: boolean;
    readonly platform?: NodeJS.Platform;
    readonly env?: NodeJS.ProcessEnv;
  } = {},
): boolean {
  const serveMode = input.serveMode ?? state.serveMode;
  const platform = input.platform ?? process.platform;
  const env = input.env ?? process.env;
  if (serveMode) return true;
  return platform === "linux" && !env.DISPLAY?.trim() && !env.WAYLAND_DISPLAY?.trim();
}
