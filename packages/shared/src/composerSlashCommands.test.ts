import { describe, expect, it } from "vitest";

import { parseGoalCommand } from "./composerSlashCommands";

describe("parseGoalCommand", () => {
  it("reads a bare /goal and one with arguments", () => {
    expect(parseGoalCommand("/goal")).toEqual({});
    expect(parseGoalCommand("  /goal   ")).toEqual({});
    expect(parseGoalCommand("/goal ship the release")).toEqual({ args: "ship the release" });
    expect(parseGoalCommand("/GOAL clear")).toEqual({ args: "clear" });
  });

  it("keeps multiline arguments", () => {
    expect(parseGoalCommand("/goal fix the tests\nthen open a PR")).toEqual({
      args: "fix the tests\nthen open a PR",
    });
  });

  it("ignores other commands and text", () => {
    expect(parseGoalCommand("/goals")).toBeNull();
    expect(parseGoalCommand("/goalkeeper x")).toBeNull();
    expect(parseGoalCommand("set a /goal")).toBeNull();
    expect(parseGoalCommand("/review")).toBeNull();
  });
});
