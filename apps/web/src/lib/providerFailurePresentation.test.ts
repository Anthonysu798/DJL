import { describe, expect, it } from "vitest";

import { classifyProviderFailure } from "./providerFailurePresentation";

describe("classifyProviderFailure", () => {
  it.each([
    ["401 unauthorized: invalid API key", "authentication"],
    ["spawn codex ENOENT", "commandMissing"],
    [
      "Working folder is unavailable: /tmp/deleted. Choose an existing project folder before retrying.",
      "workspaceMissing",
    ],
    ["EACCES: permission denied", "permission"],
    ["429 too many requests", "rateLimit"],
    ["You've hit your usage limit. Try again at 3:40 PM.", "rateLimit"],
    ["socket connection timed out", "connection"],
    ["All fibers interrupted without error", "connection"],
    ["Transport disposed", "connection"],
    ["provider exited with code 1", "generic"],
    ["API Error: Connection error.", "connection"],
    ["read ECONNRESET", "connection"],
    [
      "Git command failed in GitCore.createWorktree: git worktree add -b djl/fce69235 /Users/me/.djl/worktrees/DJL/djl-fce69235 main (/Users/me/Documents/DJL) - fatal: invalid reference: main",
      "worktree",
    ],
    [
      "Git command failed in GitCore.checkoutBranch: git checkout feature (/Users/me/repo) - error: pathspec 'feature' did not match any file(s) known to git",
      "git",
    ],
    ["fatal: not a git repository (or any of the parent directories): .git", "git"],
    [
      "The 'gpt-6-astra' model is not supported when using Codex with a ChatGPT account.",
      "modelUnavailable",
    ],
    ["The model `gpt-9` does not exist or you do not have access to it.", "modelUnavailable"],
    ["model_not_found: claude-opus-9", "modelUnavailable"],
    ["Unsupported model: grok-2", "modelUnavailable"],
    ["The model `gpt-4.1` does not exist or you do not have access to it.", "modelUnavailable"],
    ["Model gpt-5.5 is not available", "modelUnavailable"],
    [
      "There's an issue with the selected model (claude-opus-9-9). It may not exist or you may not have access to it. Run /model to pick a different model.",
      "modelUnavailable",
    ],
    ["The model provider is not available", "generic"],
    ["Model context protocol server github is not available", "generic"],
    ["model: gpt-5 tool not supported", "generic"],
    ["The model gpt-5.5 is not available: please sign in", "authentication"],
  ] as const)("classifies %s", (detail, expected) => {
    expect(classifyProviderFailure(detail)).toBe(expected);
  });

  it("ignores words that only appear inside file paths and URLs", () => {
    expect(
      classifyProviderFailure(
        "provider exited (/Users/me/.claude/worktrees/lan-tailscale-connection-dc2d16/app)",
      ),
    ).toBe("generic");
    expect(
      classifyProviderFailure(
        "C:\\Users\\me\\network-share\\socket-tools\\run.cmd exited with code 1",
      ),
    ).toBe("generic");
    expect(classifyProviderFailure("see https://example.com/network/timed-out for help")).toBe(
      "generic",
    );
    expect(classifyProviderFailure("branch lan-tailscale-connection was rebased")).toBe("generic");
  });
});
