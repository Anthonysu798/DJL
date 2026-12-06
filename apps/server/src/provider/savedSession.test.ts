import { describe, expect, it } from "vitest";

import { ProviderAdapterRequestError } from "./Errors";
import { isUnusableSavedSessionError } from "./savedSession";

const failure = (provider: string, detail: string) =>
  new ProviderAdapterRequestError({ provider, method: "startSession", detail });

describe("isUnusableSavedSessionError", () => {
  it("recognises saved state the provider can no longer resume", () => {
    for (const error of [
      failure(
        "claudeAgent",
        "Claude Code returned an error result: No conversation found with session ID: 9db54bba-d330-4fa5-b488-661cab7579c7",
      ),
      failure("codex", "no rollout found for thread id 0ad4f8e9-00a1-4a28-9e45-47a759dcb658"),
      failure("opencode", "Session not found: ses_removed_by_restart"),
    ])
      expect(isUnusableSavedSessionError(error)).toBe(true);
  });

  it("leaves sign-in, usage limit, network and model errors alone", () => {
    for (const detail of [
      "Invalid API key · Please run /login",
      "OAuth token has expired. Please obtain a new token or refresh your existing token.",
      "Claude AI usage limit reached|1796576262",
      "You've hit your usage limit. Upgrade to Pro or try again later.",
      "Rate limit exceeded (429)",
      "fetch failed: getaddrinfo ENOTFOUND api.anthropic.com",
      "Native runtime request timed out",
      "model: claude-nope not found",
      "Working folder is unavailable: /gone. Choose an existing project folder before retrying.",
    ])
      expect(isUnusableSavedSessionError(failure("claudeAgent", detail))).toBe(false);
  });
});
