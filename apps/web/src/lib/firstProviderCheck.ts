// FILE: firstProviderCheck.ts
// Purpose: Track whether this session has seen a finished provider check. On a first launch the
//          server is still checking which AI apps are installed, so a provider with no status yet
//          is unknown, not missing.
// Layer: Web domain helper

let state: "idle" | "checking" | "done" = "idle";
const listeners = new Set<() => void>();

/** Asks for the check once per session; later calls are no-ops. */
export function startFirstProviderCheck(refresh: () => Promise<unknown>): void {
  if (state !== "idle") return;
  state = "checking";
  // A failed check must not hold anything back: fall back to the statuses we have.
  void refresh()
    .catch(() => undefined)
    .then(() => {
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
  state = "idle";
  listeners.clear();
}
