import { describe, expect, it } from "vitest";
import { codexGoalPayload, parseCodexGoalArgs } from "./codexGoal";

describe("parseCodexGoalArgs", () => {
  it("maps each /goal form to what the Codex TUI does", () => {
    expect(parseCodexGoalArgs(undefined)).toEqual({ kind: "view" });
    expect(parseCodexGoalArgs("  ")).toEqual({ kind: "view" });
    expect(parseCodexGoalArgs("clear")).toEqual({ kind: "clear" });
    expect(parseCodexGoalArgs("Pause")).toEqual({ kind: "pause" });
    expect(parseCodexGoalArgs("resume")).toEqual({ kind: "resume" });
    expect(parseCodexGoalArgs("edit")).toEqual({ kind: "edit" });
    expect(parseCodexGoalArgs("clear the backlog")).toEqual({
      kind: "set",
      objective: "clear the backlog",
    });
  });
});

describe("codexGoalPayload", () => {
  it("keeps the goal's status, objective and usage", () => {
    expect(
      codexGoalPayload({
        threadId: "t",
        objective: " ship it ",
        status: "budgetLimited",
        tokenBudget: null,
        tokensUsed: 120.7,
        timeUsedSeconds: 30,
      }),
    ).toEqual({
      status: "budgetLimited",
      objective: "ship it",
      tokensUsed: 120,
      tokenBudget: null,
      timeUsedSeconds: 30,
    });
    expect(codexGoalPayload({ status: "active", objective: "x" }, true)).toEqual({
      status: "active",
      objective: "x",
      snapshot: true,
    });
  });
});
