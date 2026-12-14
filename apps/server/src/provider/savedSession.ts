// Purpose: Recognises a chat start or turn that failed because of the chat's saved provider state
//          (a cursor that will not decode, was cleared, or names a session the CLI no longer has),
//          as opposed to the provider itself failing. Only these are safe to retry in a new session.
// Layer: Server provider utility

import { Schema } from "effect";

import { ProviderAdapterRequestError, UnusableSavedSessionError } from "./Errors.ts";
import { isOpenCodeSessionNotFoundDetail } from "./openCodeSessionRecovery.ts";

// Claude Code (and the plans that run it): `--resume <id>` for a conversation it does not have.
const CLAUDE_GONE = /no conversation found with session id/i;
// ACP agents answer `session/load` for an unknown session with a JSON-RPC error, whose message
// leads the detail. Only a message that starts so counts: "login session not found" is sign-in.
// cursor-agent says `Invalid params: Session "<id>" not found` (it cannot load any saved session,
// verified 2026.11.22), so the chat goes on in a new one with its transcript.
const ACP_GONE =
  /^(session not found|resource not found)\b|^invalid params: session "[^"]*" not found/i;

/** How each provider's runtime says the session it was asked to resume is gone. */
const SAVED_SESSION_GONE: Readonly<Record<string, { test(detail: string): boolean }>> = {
  claudeAgent: CLAUDE_GONE,
  doubao: CLAUDE_GONE,
  deepseek: CLAUDE_GONE,
  // `thread/resume` for a thread whose rollout is gone.
  codex: /no rollout found|thread not found|missing thread|unknown thread/i,
  opencode: { test: isOpenCodeSessionNotFoundDetail },
  codebuddy: ACP_GONE,
  copilot: ACP_GONE,
  cursor: ACP_GONE,
  gemini: ACP_GONE,
  grok: ACP_GONE,
  iflow: ACP_GONE,
  kimi: ACP_GONE,
  muse: ACP_GONE,
  qwen: ACP_GONE,
};

export function isUnusableSavedSessionError(error: unknown): boolean {
  if (Schema.is(UnusableSavedSessionError)(error)) return true;
  return (
    Schema.is(ProviderAdapterRequestError)(error) &&
    SAVED_SESSION_GONE[error.provider]?.test(error.detail) === true
  );
}
