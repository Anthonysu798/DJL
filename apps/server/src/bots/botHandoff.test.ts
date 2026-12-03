import { BOT_HANDOFF_TASK_MAX, ThreadId } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { handOffToBot, parseBotHandoffRequest, registerBotHandoff } from "./botHandoff";

describe("parseBotHandoffRequest", () => {
  it("puts the bot on one line and keeps the task's lines", () => {
    expect(
      parseBotHandoffRequest({ bot: "  Writer\nBot ", task: "  Brief 1\n\nBrief 2  " }),
    ).toEqual({ bot: "Writer Bot", task: "Brief 1\n\nBrief 2" });
  });

  it("refuses a missing bot or task and a task over the limit", () => {
    expect(() => parseBotHandoffRequest({ task: "x" })).toThrow(/"bot" is required/);
    expect(() => parseBotHandoffRequest({ bot: "Writer", task: " " })).toThrow(
      /"task" is required/,
    );
    expect(() =>
      parseBotHandoffRequest({ bot: "Writer", task: "y".repeat(BOT_HANDOFF_TASK_MAX + 1) }),
    ).toThrow(/shorten/);
  });
});

describe("handOffToBot", () => {
  it("fails plainly when no bot service is running", async () => {
    await expect(
      handOffToBot(ThreadId.makeUnsafe("t1"), { bot: "Writer", task: "Write it." }),
    ).rejects.toThrow(/unavailable/);
  });

  it("says which bot and chat got the task, and that it works on it there", async () => {
    const unregister = registerBotHandoff(async (_threadId, request) => ({
      botId: "b2",
      botName: request.bot,
      threadId: "t2",
    }));
    try {
      const result = await handOffToBot(ThreadId.makeUnsafe("t1"), {
        bot: "Writer",
        task: "Write it.",
      });
      expect(result).toMatchObject({
        handedOff: true,
        bot: { id: "b2", name: "Writer" },
        threadId: "t2",
      });
      expect(result.next).toMatch(/Writer works on it in its own chat/);
    } finally {
      unregister();
    }
  });
});
