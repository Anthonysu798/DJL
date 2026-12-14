import { describe, expect, it } from "vitest";

import { ProviderAdapterRequestError, UnusableSavedSessionError } from "./Errors";
import { isUnusableSavedSessionError } from "./savedSession";

const failure = (provider: string, detail: string) =>
  new ProviderAdapterRequestError({ provider, method: "startSession", detail });

describe("isUnusableSavedSessionError", () => {
  it("recognises saved state the provider can no longer resume, in that provider's words", () => {
    for (const error of [
      new UnusableSavedSessionError({ provider: "claudeAgent", detail: "it was cleared" }),
      failure(
        "claudeAgent",
        "Claude Code returned an error result: No conversation found with session ID: 9db54bba-d330-4fa5-b488-661cab7579c7",
      ),
      failure("codex", "no rollout found for thread id 0ad4f8e9-00a1-4a28-9e45-47a759dcb658"),
      failure("codex", "thread/resume failed: thread not found"),
      failure("opencode", "Session not found: ses_removed_by_restart"),
      failure("gemini", "Session not found: 3f2c9a"),
      failure("qwen", "Resource not found: session 3f2c9a"),
      failure("cursor", 'Invalid params: Session "3f6a043f-b311-4889-8c45-70c4fbb78121" not found'),
    ])
      expect(isUnusableSavedSessionError(error)).toBe(true);
  });

  it("leaves sign-in, usage limit, network and model errors alone", () => {
    for (const error of [
      failure("claudeAgent", "Invalid API key · Please run /login"),
      failure(
        "claudeAgent",
        "OAuth token has expired. Please obtain a new token or refresh your existing token.",
      ),
      failure("claudeAgent", "Claude AI usage limit reached|1796576262"),
      failure("codex", "You've hit your usage limit. Upgrade to Pro or try again later."),
      failure("claudeAgent", "Rate limit exceeded (429)"),
      failure("claudeAgent", "fetch failed: getaddrinfo ENOTFOUND api.anthropic.com"),
      failure("claudeAgent", "Native runtime request timed out"),
      failure("claudeAgent", "model: claude-nope not found"),
      // An ACP agent's sign-in error that happens to mention a session.
      failure("gemini", "Authentication required: login session not found"),
      failure("copilot", "login session not found"),
      failure("cursor", "Invalid params: model not found"),
      // Another provider's phrase is not this provider's saved state.
      failure("claudeAgent", "Session not found: 3f2c9a"),
      failure("gemini", "No conversation found with session ID: 3f2c9a"),
      new Error("No conversation found with session ID: 3f2c9a"),
    ])
      expect(isUnusableSavedSessionError(error)).toBe(false);
  });
});
