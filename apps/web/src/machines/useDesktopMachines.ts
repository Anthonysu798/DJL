// FILE: useDesktopMachines.ts
// Purpose: One shared subscription to the desktop's machine registry (`desktopBridge.machines`)
//          plus the connected machine's capabilities, for the switcher, settings and gating.
// Layer: Web state hooks

import type { DesktopBridge, DesktopMachinesState, MachineHostCapabilities } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";

import { ensureNativeApi } from "~/nativeApi";

import {
  activeRemoteMachine,
  isRemoteMachineActive,
  machineHiddenSettingsSections,
} from "./machineModel";

export type DesktopMachinesBridge = DesktopBridge["machines"];

/** The bridge, or null in a plain browser (and in desktop builds that predate machines). */
export function getDesktopMachinesBridge(): DesktopMachinesBridge | null {
  if (typeof window === "undefined") return null;
  return window.desktopBridge?.machines ?? null;
}

interface StoreEntry {
  readonly bridge: DesktopMachinesBridge;
  state: DesktopMachinesState | null;
  readonly listeners: Set<() => void>;
  stop: (() => void) | null;
}

let entry: StoreEntry | null = null;

function entryFor(bridge: DesktopMachinesBridge): StoreEntry {
  if (entry?.bridge !== bridge) {
    entry?.stop?.();
    entry = { bridge, state: null, listeners: new Set(), stop: null };
  }
  return entry;
}

function publish(target: StoreEntry, state: DesktopMachinesState) {
  target.state = state;
  for (const listener of target.listeners) listener();
}

function subscribe(listener: () => void): () => void {
  const bridge = getDesktopMachinesBridge();
  if (!bridge) return () => {};
  const target = entryFor(bridge);
  target.listeners.add(listener);
  if (!target.stop) {
    let live = false;
    let active = true;
    const unsubscribe = bridge.onState((state) => {
      live = true;
      publish(target, state);
    });
    void bridge.getState().then(
      (state) => {
        if (active && !live) publish(target, state);
      },
      () => {},
    );
    target.stop = () => {
      active = false;
      unsubscribe();
    };
  }
  return () => {
    target.listeners.delete(listener);
    if (target.listeners.size === 0) {
      target.stop?.();
      target.stop = null;
    }
  };
}

function getSnapshot(): DesktopMachinesState | null {
  const bridge = getDesktopMachinesBridge();
  return bridge && entry?.bridge === bridge ? entry.state : null;
}

/** Pushes the state an action returned so every subscriber updates without waiting for onState. */
export function applyDesktopMachinesState(state: DesktopMachinesState) {
  const bridge = getDesktopMachinesBridge();
  if (bridge) publish(entryFor(bridge), state);
}

/** The machine registry, or null before it loads and in plain browsers. */
export function useDesktopMachines(): DesktopMachinesState | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

export function useIsRemoteMachineActive(): boolean {
  return isRemoteMachineActive(useDesktopMachines());
}

/** The remote machine the window shows, or null for this computer. */
export function useActiveRemoteMachine() {
  return activeRemoteMachine(useDesktopMachines());
}

export const MACHINE_CAPABILITIES_QUERY_KEY = ["machine", "capabilities"] as const;

/**
 * What the connected backend can do. Switching machines reloads the window, so one fetch per
 * window is enough. Null while loading or when the backend predates the call.
 */
export function useMachineCapabilities(
  options: { enabled?: boolean } = {},
): MachineHostCapabilities | null {
  const query = useQuery({
    queryKey: MACHINE_CAPABILITIES_QUERY_KEY,
    queryFn: () => ensureNativeApi().machine.capabilities(),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    enabled: options.enabled ?? true,
  });
  return query.data ?? null;
}

const NO_HIDDEN_SECTIONS: ReadonlySet<string> = new Set();

/** Settings pages the remote machine in this window cannot use; empty on this computer. */
export function useMachineHiddenSettingsSections(): ReadonlySet<string> {
  const remote = useIsRemoteMachineActive();
  const capabilities = useMachineCapabilities({ enabled: remote });
  return useMemo(
    () => (remote ? machineHiddenSettingsSections(remote, capabilities) : NO_HIDDEN_SECTIONS),
    [remote, capabilities],
  );
}
