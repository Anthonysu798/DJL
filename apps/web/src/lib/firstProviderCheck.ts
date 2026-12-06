// FILE: firstProviderCheck.ts
// Purpose: Track whether this session has seen a finished provider check. On a first launch the
//          server is still checking which AI apps are installed, so a provider with no status yet
//          is unknown, not missing.
// Layer: Web domain helper

import type { ServerProviderStatus } from "@djl/contracts";

/** A check that never answers stops holding sends back after this long. */
export const FIRST_PROVIDER_CHECK_TIMEOUT_MS = 30_000;

let state: "idle" | "checking" | "done" = "idle";
let generation = 0;
const listeners = new Set<() => void>();

/** The server has no saved or checked status for any AI app yet, only Local chat. */
export function providerStatusesNeverChecked(
  statuses: ReadonlyArray<Pick<ServerProviderStatus, "provider">>,
): boolean {
  return statuses.every((status) => status.provider === "localChat");
}

/** Asks for the check once per session; later calls are no-ops. `refresh` must not reject. */
export function startFirstProviderCheck(refresh: () => Promise<unknown>): void {
  if (state !== "idle") return;
  state = "checking";
  const started = generation;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, FIRST_PROVIDER_CHECK_TIMEOUT_MS);
  });
  void Promise.race([refresh(), timeout]).then(() => {
    clearTimeout(timer);
    if (started !== generation) return;
    state = "done";
    for (const listener of listeners) listener();
  });
}

export const isFirstProviderCheckDone = (): boolean => state === "done";

export function subscribeFirstProviderCheck(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetFirstProviderCheckForTests(): void {
  generation += 1;
  state = "idle";
  listeners.clear();
}
