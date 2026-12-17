// FILE: machineBackgroundTasks.ts
// Purpose: Long machine setups (install over SSH, remote desktop) keep running after their dialog
//          closes. This tracks which ones are running so a reopened dialog shows it and a second
//          start is refused; the callers report the result with a toast.
// Layer: Machines (web)

import { useSyncExternalStore } from "react";

/** Running task keys and when each started. */
const running = new Map<string, number>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Runs `run` under `key` unless a task with that key is already running (then returns null).
 * The task outlives the component that started it.
 */
export function startMachineTask<T>(key: string, run: () => Promise<T>): Promise<T> | null {
  if (running.has(key)) return null;
  running.set(key, Date.now());
  emit();
  return run().finally(() => {
    running.delete(key);
    emit();
  });
}

/** When the task under `key` started, or null when none is running. */
export function useMachineTaskStartedAt(key: string | null): number | null {
  useSyncExternalStore(subscribe, () => version);
  return key === null ? null : (running.get(key) ?? null);
}
