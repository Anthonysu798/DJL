// FILE: microphoneAccess.ts
// Purpose: Remembers the system microphone permission for a few seconds.
// Layer: Desktop permissions utility
// Exports: createMicrophoneAccessCache

const MAX_AGE_MS = 5_000;

/**
 * Reading the permission from macOS blocks the main process for tens of milliseconds, and
 * Chromium checks it several times while a window loads. One read answers a burst of checks.
 */
export function createMicrophoneAccessCache(
  readGranted: () => boolean,
  now: () => number = Date.now,
) {
  let known: { readonly granted: boolean; readonly at: number } | null = null;
  return {
    isGranted(): boolean {
      if (!known || now() - known.at >= MAX_AGE_MS) known = { granted: readGranted(), at: now() };
      return known.granted;
    },
    /** Record an answer the caller has just read or been given by the user. */
    set(granted: boolean): void {
      known = { granted, at: now() };
    },
  };
}
