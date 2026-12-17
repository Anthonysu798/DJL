// FILE: addMachineProgress.ts
// Purpose: What the Add machine dialog shows while DJL installs over SSH: the step that runs now,
//          read from the status the desktop reports, and IPC errors without Electron's wrapper.
// Layer: Settings UI logic (machines)

import type { DesktopMachinesState } from "@djl/contracts";

export type InstallStep = "check" | "install" | "start";
export const INSTALL_STEPS: ReadonlyArray<InstallStep> = ["check", "install", "start"];

/** The desktop adds the machine as "installing" once the server checks out, then connects it. */
export function installStepFor(
  state: DesktopMachinesState | null,
  serverId: string | null,
): InstallStep {
  const machine = state?.machines.find((m) => m.kind === "ssh" && m.serverId === serverId);
  if (!machine) return "check";
  return machine.status === "installing" ? "install" : "start";
}

/** Electron wraps IPC errors as "Error invoking remote method 'x': Error: …"; show only the cause. */
export function cleanIpcErrorMessage(message: string): string {
  return message
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*/i, "")
    .replace(/^(Error:\s*)+/i, "")
    .trim();
}
