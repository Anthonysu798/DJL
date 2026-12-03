import {
  AutomationCreateInput,
  type AutomationDefinition,
  type Bot,
  BOT_LIMITS,
  BotId,
  ProjectId,
  ThreadId,
} from "@djl/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  botRoutinesOf,
  buildBotRoutineInput,
  findTidyRoutine,
  isAtRoutineLimit,
  routineName,
  routineSchedule,
  TIDY_MEMORY_MARKER,
  TIDY_MEMORY_PROMPT,
  tidyRoutineInput,
} from "./botRoutines";

const scout: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/Users/me/bots/scout",
  name: "Scout",
  description: "",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [],
  starters: [],
  presetId: null,
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "ask",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};
const threadId = ThreadId.makeUnsafe("thread-scout");
const TZ = "Asia/Shanghai";

const definition = (
  id: string,
  projectId: ProjectId,
  extra: Partial<AutomationDefinition> = {},
): AutomationDefinition =>
  ({ id, projectId, name: id, prompt: `do ${id}`, ...extra }) as unknown as AutomationDefinition;

describe("routineSchedule", () => {
  it("weekdays 09:00 maps to the weekdays schedule", () => {
    expect(routineSchedule({ kind: "weekdays", time: "09:00" }, TZ)).toEqual({
      type: "weekdays",
      timeOfDay: "09:00",
      timezone: TZ,
    });
  });

  it("every 4 hours maps to interval", () => {
    expect(routineSchedule({ kind: "every", hours: 4 }, TZ)).toEqual({
      type: "interval",
      everySeconds: 4 * 3600,
    });
  });

  it("daily, weekly and once map to their schedules", () => {
    expect(routineSchedule({ kind: "daily", time: "07:30" }, TZ)).toEqual({
      type: "daily",
      timeOfDay: "07:30",
      timezone: TZ,
    });
    expect(routineSchedule({ kind: "weekly", day: 5, time: "18:00" }, TZ)).toEqual({
      type: "weekly",
      dayOfWeek: 5,
      timeOfDay: "18:00",
      timezone: TZ,
    });
    expect(routineSchedule({ kind: "once", at: "2026-12-24T10:00:00.000Z" }, TZ)).toEqual({
      type: "once",
      runAt: "2026-12-24T10:00:00.000Z",
    });
  });
});

describe("buildBotRoutineInput", () => {
  it("routine input uses heartbeat, the bot project, the bot model and the runtime mode from permission", () => {
    const input = buildBotRoutineInput(
      scout,
      threadId,
      "  Check the news\nand send me a summary  ",
      { kind: "daily", time: "08:00" },
      TZ,
    );
    expect(input).toMatchObject({
      projectId: scout.projectId,
      mode: "heartbeat",
      targetThreadId: threadId,
      modelSelection: scout.modelSelection,
      runtimeMode: "approval-required",
      prompt: "Check the news\nand send me a summary",
      name: "Check the news and send me a summary",
      stopOnError: false,
      enabled: true,
      schedule: { type: "daily", timeOfDay: "08:00", timezone: TZ },
      acknowledgedRisks: [],
    });
    // The server decodes what the client sends; the input must be valid as it stands.
    expect(() => Schema.decodeUnknownSync(AutomationCreateInput)(input)).not.toThrow();
  });

  it("an auto bot's routine runs in full access, acknowledged only once the person confirmed", () => {
    const build = (fullAccessConfirmed: boolean) =>
      buildBotRoutineInput(
        { ...scout, permission: "auto" },
        threadId,
        "Water the plants",
        { kind: "every", hours: 6 },
        TZ,
        { fullAccessConfirmed },
      );
    expect(build(false).runtimeMode).toBe("full-access");
    expect(build(false).acknowledgedRisks).toEqual([]);
    expect(build(true).acknowledgedRisks).toEqual(["full-access"]);
    // An ask bot never acknowledges full access.
    expect(
      buildBotRoutineInput(scout, threadId, "x", { kind: "every", hours: 6 }, TZ, {
        fullAccessConfirmed: true,
      }).acknowledgedRisks,
    ).toEqual([]);
  });

  it("the name is the instruction on one line, up to 60 characters", () => {
    expect(routineName("  Sum up\n the   news ")).toBe("Sum up the news");
    expect(routineName("x".repeat(60))).toBe("x".repeat(60));
  });

  it("a longer instruction is cut at a word, with an ellipsis", () => {
    expect(
      routineName(
        "Run this week's SEO check on my site. With Semrush if it's connected, use its data.",
      ),
    ).toBe("Run this week's SEO check on my site. With Semrush if it's…");
    // No space to cut at (one long word, or Chinese): cut at 59 and add the ellipsis.
    expect(routineName("x".repeat(80))).toBe(`${"x".repeat(59)}…`);
    expect(routineName("a".repeat(59) + " bcdefgh")).toBe(`${"a".repeat(59)}…`);
  });
});

describe("limits and lookups", () => {
  it("refuses a 21st routine", () => {
    expect(BOT_LIMITS.routines).toBe(20);
    expect(isAtRoutineLimit(19)).toBe(false);
    expect(isAtRoutineLimit(20)).toBe(true);
  });

  it("lists only the bot's routines and finds its tidy-up by the fixed prompt", () => {
    const other = ProjectId.makeUnsafe("p-other");
    const tidy = definition("tidy", scout.projectId, {
      name: "Tidy memory",
      prompt: TIDY_MEMORY_PROMPT,
    });
    const definitions = [
      definition("a", scout.projectId),
      definition("b", other, { prompt: TIDY_MEMORY_PROMPT }),
      tidy,
    ];
    expect(botRoutinesOf(definitions, scout).map((entry) => entry.id)).toEqual(["a", "tidy"]);
    expect(findTidyRoutine(definitions, scout)).toBe(tidy);
    expect(findTidyRoutine(definitions.slice(0, 2), scout)).toBeNull();
  });

  it("a routine whose prompt starts with the tidy marker counts as the tidy-up", () => {
    expect(TIDY_MEMORY_PROMPT.split("\n")[0]).toBe(TIDY_MEMORY_MARKER);
    const edited = definition("edited", scout.projectId, {
      prompt: `${TIDY_MEMORY_MARKER}\nTidy it, but keep my recipes.`,
    });
    expect(findTidyRoutine([definition("a", scout.projectId), edited], scout)).toBe(edited);
  });

  it("the tidy-up runs daily at 03:00 with the fixed prompt", () => {
    const input = tidyRoutineInput(scout, threadId, TZ, { fullAccessConfirmed: false });
    expect(input).toMatchObject({
      name: "Tidy memory",
      prompt: TIDY_MEMORY_PROMPT,
      mode: "heartbeat",
      targetThreadId: threadId,
      schedule: { type: "daily", timeOfDay: "03:00", timezone: TZ },
    });
    expect(TIDY_MEMORY_PROMPT).toMatch(/duplicate/i);
    expect(TIDY_MEMORY_PROMPT).toMatch(/never add/i);
  });
});
