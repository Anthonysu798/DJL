// FILE: machineSetupLanding.ts
// Purpose: After "Switch and sign in" on a newly added machine, the window moves onto that
//          machine; this note (kept in sessionStorage, so a window restored onto the machine at
//          launch sees it too) sends it straight to the machine's AI accounts, so signing in is
//          the next thing on screen.
// Layer: Machines UI helper

import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { useDesktopMachines } from "./useDesktopMachines";

const KEY = "djl.machineSetupLanding";

/** Marks that the window's move onto this machine should open its AI accounts. */
export function markMachineSetupLanding(machineId: string, storage: Storage = sessionStorage) {
  try {
    storage.setItem(KEY, machineId);
  } catch {
    /* Storage can be unavailable; the switch still works, only the landing is skipped. */
  }
}

/** True once, for the move onto the marked machine; any other move or load drops the mark. */
export function takeMachineSetupLanding(
  activeMachineId: string,
  storage: Storage = sessionStorage,
): boolean {
  try {
    const marked = storage.getItem(KEY);
    if (marked === null) return false;
    storage.removeItem(KEY);
    return marked === activeMachineId;
  } catch {
    return false;
  }
}

/**
 * Opens the AI accounts when a page loads already showing a marked machine. A switch in a
 * running window takes the mark itself (useMachineSwitchFollower); this covers the rest. Only
 * the first machine state a page sees counts.
 */
export function useMachineSetupLanding() {
  const navigate = useNavigate();
  const activeId = useDesktopMachines()?.activeId;
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current || !activeId) return;
    checked.current = true;
    if (takeMachineSetupLanding(activeId))
      void navigate({ to: "/settings", search: { section: "accounts" } });
  }, [activeId, navigate]);
}
