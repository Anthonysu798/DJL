// FILE: machineSwitch.ts
// Purpose: Moves this window to another DJL machine in place when main says its backend URL
//          changed. The socket reconnects, the old machine's data is dropped, and the window
//          settles on the new machine once its chats and paths have loaded. No page reload.
// Layer: Machines runtime

import { useSyncExternalStore } from "react";

/** A switch that never finishes loading still lets the window go after this long. */
export const MACHINE_SWITCH_SETTLE_TIMEOUT_MS = 20_000;

export interface MachineSwitchState {
  /** The machine this window asked to switch to, from the click until the switch settles. */
  readonly requestedId: string | null;
  /** True from the endpoint change until the new machine's chats and paths are loaded. */
  readonly switching: boolean;
  /** Bumped when a switch settles; the route tree remounts on it, like a fresh window. */
  readonly generation: number;
}

const IDLE: MachineSwitchState = { requestedId: null, switching: false, generation: 0 };
let state: MachineSwitchState = IDLE;
const listeners = new Set<() => void>();

function setState(next: MachineSwitchState) {
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeMachineSwitch(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMachineSwitchState(): MachineSwitchState {
  return state;
}

export function useMachineSwitchState(): MachineSwitchState {
  return useSyncExternalStore(subscribeMachineSwitch, getMachineSwitchState, getMachineSwitchState);
}

const getGeneration = () => state.generation;

/** Only the generation, so the whole app re-renders when a switch settles and not before. */
export function useMachineSwitchGeneration(): number {
  return useSyncExternalStore(subscribeMachineSwitch, getGeneration, getGeneration);
}

/** True while a switch is asked for or under way, in this window or started by another. */
export function machineSwitchBusy(current: MachineSwitchState): boolean {
  return current.requestedId !== null || current.switching;
}

/** If main has not started moving the window this long after it said yes, stop waiting. */
export const MACHINE_SWITCH_START_TIMEOUT_MS = 5_000;

/**
 * Asks main to show machine `id` and keeps the window busy until the switch settles. Main's
 * answer can arrive before or after its endpoint change, so the request is only dropped when
 * the switch fails, never just because the answer came first. Throws when the machine did not
 * answer (the window then stays where it is).
 */
export async function requestMachineSwitch<S extends { readonly activeId: string }>(
  id: string,
  switchTo: (id: string) => Promise<S>,
  failureMessage: (state: S) => string,
): Promise<S> {
  setState({ ...state, requestedId: id });
  const clearIfStillRequested = () => {
    if (state.requestedId === id && !state.switching) setState({ ...state, requestedId: null });
  };
  let next: S;
  try {
    next = await switchTo(id);
  } catch (error) {
    clearIfStillRequested();
    throw error;
  }
  if (next.activeId !== id) {
    clearIfStillRequested();
    throw new Error(failureMessage(next));
  }
  globalThis.setTimeout(clearIfStillRequested, MACHINE_SWITCH_START_TIMEOUT_MS);
  return next;
}

/** Pages that list a machine's things and make sense on any machine. */
const MACHINE_NEUTRAL_PAGES = new Set([
  "automations",
  "bots",
  "kanban",
  "marketing",
  "multi-agents",
  "plugins",
  "studio",
  "work",
  "workspace",
  "workspaces",
  "worldcup",
]);

/**
 * Whether the window may stay on `pathname` after a switch. A chat, or a page for one project,
 * bot or plugin, belongs to the old machine; Settings and the top-level pages do not.
 */
export function canStayOnPathAfterMachineSwitch(pathname: string): boolean {
  const segments = pathname.split("/").filter((segment) => segment.length > 0);
  if (segments[0] === "settings") return true;
  return segments.length === 1 && MACHINE_NEUTRAL_PAGES.has(segments[0]!);
}

const MACHINE_ROUTES_KEY = "djl.machineRoutes";

function readMachineRoutes(storage: Storage): Record<string, string> {
  try {
    const parsed = JSON.parse(storage.getItem(MACHINE_ROUTES_KEY) ?? "{}") as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Remembers the chat this window had open on a machine, for switching back to it. */
export function rememberMachineRoute(
  machineId: string,
  href: string,
  storage: Storage = sessionStorage,
): void {
  try {
    storage.setItem(
      MACHINE_ROUTES_KEY,
      JSON.stringify({ ...readMachineRoutes(storage), [machineId]: href }),
    );
  } catch {
    /* Storage can be unavailable; the switch then opens a new chat instead. */
  }
}

/** The chat this window last had open on a machine, if any. */
export function rememberedMachineRoute(
  machineId: string,
  storage: Storage = sessionStorage,
): string | null {
  const href = readMachineRoutes(storage)[machineId];
  return typeof href === "string" && href.startsWith("/") ? href : null;
}

export interface MachineSwitchDeps {
  /** Reconnects the socket to the URL main reports now. */
  readonly retarget: (newBackend: boolean) => void;
  /** Drops what the window holds of the old machine and leaves its page if needed. */
  readonly leaveOldMachine: () => void;
  /** True once the new machine's chats and paths are in. */
  readonly isLoaded: () => boolean;
  /** Calls `listener` whenever something `isLoaded` reads changes. */
  readonly subscribeLoaded: (listener: () => void) => () => void;
  /** Runs once the switch settles, just before the route tree remounts. */
  readonly settled?: () => void;
  readonly setTimeout?: (run: () => void, ms: number) => unknown;
  readonly clearTimeout?: (handle: unknown) => void;
}

let cancelCurrent: (() => void) | null = null;

/**
 * Follows one endpoint change from main. The same machine on a new port only reconnects. A new
 * machine marks the window as switching, swaps the connection and waits for its data, then
 * remounts the routes so every page starts over on it. A newer change supersedes this one.
 */
export function followMachineEndpointChange(
  event: { readonly newBackend: boolean },
  deps: MachineSwitchDeps,
): void {
  if (!event.newBackend) {
    deps.retarget(false);
    return;
  }
  cancelCurrent?.();
  setState({ ...state, switching: true });
  // Reconnect first: anything the window asks for from here on goes to the new machine.
  deps.retarget(true);
  deps.leaveOldMachine();

  const setTimer = deps.setTimeout ?? ((run, ms) => globalThis.setTimeout(run, ms));
  const clearTimer =
    deps.clearTimeout ??
    ((handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));
  let done = false;
  let unsubscribe: (() => void) | null = null;
  let timer: unknown = null;
  const stop = () => {
    done = true;
    unsubscribe?.();
    if (timer !== null) clearTimer(timer);
    if (cancelCurrent === stop) cancelCurrent = null;
  };
  const settle = () => {
    if (done) return;
    stop();
    deps.settled?.();
    setState({ requestedId: null, switching: false, generation: state.generation + 1 });
  };
  cancelCurrent = stop;
  unsubscribe = deps.subscribeLoaded(() => {
    if (deps.isLoaded()) settle();
  });
  timer = setTimer(settle, MACHINE_SWITCH_SETTLE_TIMEOUT_MS);
  // The new machine may have answered before the subscription started.
  if (deps.isLoaded()) settle();
}

export function resetMachineSwitchForTest(): void {
  cancelCurrent?.();
  cancelCurrent = null;
  setState(IDLE);
}
