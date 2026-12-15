import { ThreadId } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import { codexPermissions, codexRunsUnsandboxed } from "./codex";

describe("Codex native permission profiles", () => {
  it.each([
    ["approval-required", "untrusted", "workspace-write", "user"],
    ["auto-approval", "on-request", "workspace-write", "auto_review"],
    ["full-access", "never", "danger-full-access", "user"],
  ] as const)(
    "maps %s to the native policy, sandbox and reviewer",
    (runtimeMode, approvalPolicy, sandbox, approvalsReviewer) => {
      expect(
        codexPermissions({ threadId: ThreadId.makeUnsafe("permissions"), runtimeMode }),
      ).toEqual({ approvalPolicy, sandbox, approvalsReviewer });
    },
  );
  it("rejects combinations that would disable automatic review", () => {
    const input = {
      threadId: ThreadId.makeUnsafe("permissions"),
      runtimeMode: "auto-approval" as const,
    };
    expect(() => codexPermissions({ ...input, approvalPolicy: "never" })).toThrow(
      "requires on-request",
    );
    expect(() => codexPermissions({ ...input, sandboxMode: "danger-full-access" })).toThrow(
      "requires on-request",
    );
    expect(codexPermissions({ ...input, sandboxMode: "read-only" })).toMatchObject({
      sandbox: "read-only",
      approvalsReviewer: "auto_review",
    });
  });
  it("runs a Linux `djl serve` machine without Codex's sandbox, like a dedicated server", () => {
    expect(codexRunsUnsandboxed({ serveMode: true, platform: "linux" })).toBe(true);
    expect(codexRunsUnsandboxed({ serveMode: true, platform: "darwin" })).toBe(false);
    expect(codexRunsUnsandboxed({ serveMode: false, platform: "linux" })).toBe(false);
    const thread = { threadId: ThreadId.makeUnsafe("permissions") };
    // Approve for me and Full access both run freely; Ask still asks before each command.
    expect(codexPermissions({ ...thread, runtimeMode: "auto-approval" }, true)).toEqual({
      approvalPolicy: "never",
      sandbox: "danger-full-access",
      approvalsReviewer: "user",
    });
    expect(codexPermissions({ ...thread, runtimeMode: "full-access" }, true)).toEqual({
      approvalPolicy: "never",
      sandbox: "danger-full-access",
      approvalsReviewer: "user",
    });
    expect(codexPermissions({ ...thread, runtimeMode: "approval-required" }, true)).toEqual({
      approvalPolicy: "untrusted",
      sandbox: "danger-full-access",
      approvalsReviewer: "user",
    });
  });
});
