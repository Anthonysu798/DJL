// FILE: resolveEngine.ts
// Purpose: Picks the dictation engine a recording would use, from the user's preference and
// each engine's readiness. "auto" prefers Codex (no setup), then Apple on-device, then Whisper.

import type { DictationEngineId, DictationEnginePreference, DictationStatus } from "@djl/contracts";

const AUTO_ORDER: readonly DictationEngineId[] = ["codex", "apple", "whisper"];

export function resolveDictationEngine(
  preference: DictationEnginePreference,
  engines: DictationStatus["engines"],
): DictationEngineId | null {
  const isReady = (engine: DictationEngineId) => engines[engine].state === "ready";
  if (preference !== "auto") return isReady(preference) ? preference : null;
  return AUTO_ORDER.find(isReady) ?? null;
}
