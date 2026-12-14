import { BOT_ROUTINE_INSTRUCTION_MAX, ThreadId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  createBotRoutine,
  parseBotRoutineRequest,
  registerBotRoutineCreator,
} from "./botRoutineCreator";

const NOW = new Date("2026-12-13T10:00:00.000Z");

describe("parseBotRoutineRequest", () => {
  it("reads each clock schedule", () => {
    const parse = (when: unknown) =>
      parseBotRoutineRequest({ instruction: "Check sales", when }, NOW).when;
    expect(parse({ kind: "daily", time: "09:00" })).toEqual({ kind: "daily", time: "09:00" });
    expect(parse({ kind: "weekdays", time: "18:30" })).toEqual({
      kind: "weekdays",
      time: "18:30",
    });
    expect(parse({ kind: "weekly", day: 5, time: "17:00" })).toEqual({
      kind: "weekly",
      day: 5,
      time: "17:00",
    });
    expect(parse({ kind: "every", hours: 4 })).toEqual({ kind: "every", hours: 4 });
    expect(parse({ kind: "once", at: "2026-12-20T09:00:00Z" })).toEqual({
      kind: "once",
      at: "2026-12-20T09:00:00.000Z",
    });
  });

  it("reads a new-file folder and a GitHub event as event routines", () => {
    expect(
      parseBotRoutineRequest(
        { instruction: "File it", when: { kind: "new-file", folder: "~/Downloads" } },
        NOW,
      ).when,
    ).toEqual({ kind: "event", event: { source: "folder", path: "~/Downloads" } });
    expect(
      parseBotRoutineRequest(
        { instruction: "Review it", when: { kind: "github", repo: "acme/site", on: "pr-merged" } },
        NOW,
      ).when,
    ).toEqual({ kind: "event", event: { source: "github", repo: "acme/site", on: "pr-merged" } });
  });

  it("refuses a bad time, day, hours, past date, folder, repo or event", () => {
    const parse = (when: unknown) => () => parseBotRoutineRequest({ instruction: "x", when }, NOW);
    expect(parse({ kind: "daily", time: "9am" })).toThrow(/HH:MM/);
    expect(parse({ kind: "weekly", day: 7, time: "09:00" })).toThrow(/"day"/);
    expect(parse({ kind: "every", hours: 0 })).toThrow(/"hours"/);
    expect(parse({ kind: "once", at: "2026-12-01T09:00:00Z" })).toThrow(/future/);
    expect(parse({ kind: "new-file", folder: "Downloads" })).toThrow(/full folder path/);
    expect(parse({ kind: "github", repo: "site", on: "pr-merged" })).toThrow(/owner\/name/);
    expect(parse({ kind: "github", repo: "acme/site", on: "push" })).toThrow(/"on"/);
    expect(parse({ kind: "hourly" })).toThrow(/when.kind/);
  });

  it("requires an instruction within the limit and cuts a long name", () => {
    expect(() => parseBotRoutineRequest({ when: { kind: "every", hours: 1 } }, NOW)).toThrow(
      /"instruction" is required/,
    );
    expect(() =>
      parseBotRoutineRequest(
        {
          instruction: "y".repeat(BOT_ROUTINE_INSTRUCTION_MAX + 1),
          when: { kind: "every", hours: 1 },
        },
        NOW,
      ),
    ).toThrow(/shorten/);
    const request = parseBotRoutineRequest(
      { instruction: "Do it", name: `  ${"n".repeat(80)}  `, when: { kind: "every", hours: 1 } },
      NOW,
    );
    expect(request.name).toHaveLength(60);
  });
});

describe("createBotRoutine", () => {
  it("saves through the registered creator and says the routine is off", async () => {
    const calls: unknown[] = [];
    const unregister = registerBotRoutineCreator(async (threadId, request) => {
      calls.push({ threadId, request });
      return { automationId: "auto-1", name: "Check sales" };
    });
    try {
      const result = await createBotRoutine(ThreadId.makeUnsafe("thread-1"), {
        instruction: "Check sales",
        when: { kind: "daily", time: "08:00" },
      });
      expect(result).toMatchObject({ created: true, switchedOn: false, id: "auto-1" });
      expect(calls).toHaveLength(1);
    } finally {
      unregister();
    }
  });

  it("says so when no bot service is running", async () => {
    await expect(
      createBotRoutine(ThreadId.makeUnsafe("thread-1"), {
        instruction: "Check sales",
        when: { kind: "daily", time: "08:00" },
      }),
    ).rejects.toThrow(/unavailable/);
  });
});
