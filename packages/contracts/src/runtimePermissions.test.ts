import { describe, expect, it } from "vitest";
import {
  effectiveRuntimeMode,
  permissionModesForProvider,
  runtimeModeForProviderSwitch,
} from "./runtimePermissions";

describe("provider permission modes", () => {
  it("keeps legacy Claude full-access at Ask and distinguishes explicit bypass", () => {
    expect(effectiveRuntimeMode("claudeAgent", "full-access")).toBe("approval-required");
    expect(effectiveRuntimeMode("claudeAgent", "bypass-permissions")).toBe("bypass-permissions");
    expect(effectiveRuntimeMode("codex", "bypass-permissions")).toBe("approval-required");
    expect(
      effectiveRuntimeMode("claudeAgent", effectiveRuntimeMode("codex", "bypass-permissions")),
    ).toBe("approval-required");
    expect(permissionModesForProvider("claudeAgent")).toEqual([
      "approval-required",
      "accept-edits",
      "auto-approval",
      "bypass-permissions",
    ]);
  });
});

describe("runtimeModeForProviderSwitch", () => {
  it.each([
    ["claudeAgent", "full-access", "bypass-permissions"],
    ["codex", "bypass-permissions", "full-access"],
    ["cursor", "bypass-permissions", "full-access"],
    ["codex", "auto-approval", "auto-approval"],
    ["cursor", "auto-approval", "approval-required"],
    ["codex", "accept-edits", "approval-required"],
    ["claudeAgent", "auto-approval", "auto-approval"],
    ["claudeAgent", "approval-required", "approval-required"],
    ["opencode", "full-access", "full-access"],
    ["cursor", "approval-required", "approval-required"],
  ] as const)("switching to %s maps %s to %s", (to, mode, expected) => {
    expect(runtimeModeForProviderSwitch(to, mode)).toBe(expected);
  });

  it("never returns a mode the target provider does not offer", () => {
    for (const to of ["claudeAgent", "codex", "cursor", "opencode", "gemini"] as const) {
      for (const mode of [
        "approval-required",
        "accept-edits",
        "auto-approval",
        "full-access",
        "bypass-permissions",
      ] as const) {
        expect(permissionModesForProvider(to)).toContain(runtimeModeForProviderSwitch(to, mode));
      }
    }
  });
});
