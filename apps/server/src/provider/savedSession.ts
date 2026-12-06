// Purpose: Recognises a chat start or turn that failed because of the chat's saved provider state
//          (a cursor that will not decode, was cleared, or names a session the CLI no longer has),
//          as opposed to the provider itself failing. Only these are safe to retry in a new session.
// Layer: Server provider utility

import { isOpenCodeSessionNotFoundDetail } from "./openCodeSessionRecovery.ts";

/** Starts every error a native runtime raises for saved state it cannot use. */
export const UNUSABLE_SAVED_SESSION = "The saved session for this chat can't be used";

const SAVED_SESSION_GONE = [
  UNUSABLE_SAVED_SESSION.toLowerCase(),
  // Claude Code: `--resume <id>` for a conversation it does not have.
  "no conversation found with session id",
  // Codex: `thread/resume` for a thread whose rollout is gone.
  "no rollout found",
  "thread not found",
];

export function isUnusableSavedSessionError(error: unknown): boolean {
  const detail =
    error && typeof error === "object" && "detail" in error && typeof error.detail === "string"
      ? error.detail
      : String(error);
  const normalized = detail.toLowerCase();
  return (
    SAVED_SESSION_GONE.some((pattern) => normalized.includes(pattern)) ||
    isOpenCodeSessionNotFoundDetail(detail)
  );
}
