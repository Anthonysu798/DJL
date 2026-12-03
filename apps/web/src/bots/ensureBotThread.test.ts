import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BotThreadLike } from "./botLogic";

const state = vi.hoisted(() => ({ threads: [] as BotThreadLike[] }));
const promoteThreadCreate = vi.hoisted(() =>
  vi.fn(async (_command: unknown) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return "created" as const;
  }),
);
vi.mock("~/store", () => ({
  useStore: { getState: () => ({ threads: state.threads }) },
}));
vi.mock("~/storeSelectors", () => ({
  createSidebarThreadSummariesSelector: () => (s: { threads: BotThreadLike[] }) => s.threads,
}));
vi.mock("~/lib/threadCreatePromotion", () => ({ promoteThreadCreate }));
vi.mock("~/nativeApi", () => ({ ensureNativeApi: () => ({}) }));

import { ensureBotThread } from "./ensureBotThread";

const bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  permission: "ask",
} as Bot;

const thread = (id: string, activity: string, worktreePath: string | null): BotThreadLike => ({
  id: ThreadId.makeUnsafe(id),
  projectId: bot.projectId,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: activity,
  latestUserMessageAt: null,
  archivedAt: null,
  worktreePath,
});

afterEach(() => {
  state.threads = [];
  promoteThreadCreate.mockClear();
});

describe("ensureBotThread", () => {
  it("picks the latest local chat over a newer worktree chat", async () => {
    state.threads = [
      thread("local", "2026-11-02T00:00:00.000Z", null),
      thread("worktree", "2026-11-05T00:00:00.000Z", "/tmp/wt"),
    ];
    await expect(ensureBotThread(bot)).resolves.toBe("local");
    expect(promoteThreadCreate).not.toHaveBeenCalled();
  });

  it("with only a worktree chat, creates a local chat in the bot's home", async () => {
    state.threads = [thread("worktree", "2026-11-05T00:00:00.000Z", "/tmp/wt")];
    const threadId = await ensureBotThread(bot);
    expect(threadId).not.toBe("worktree");
    expect(promoteThreadCreate).toHaveBeenCalledTimes(1);
    expect(promoteThreadCreate.mock.calls[0]![0]).toMatchObject({
      type: "thread.create",
      threadId,
      projectId: "p-scout",
      envMode: "local",
      worktreePath: null,
      runtimeMode: "approval-required",
    });
  });

  it("concurrent calls for one bot create one chat", async () => {
    const [first, second] = await Promise.all([ensureBotThread(bot), ensureBotThread(bot)]);
    expect(first).toBe(second);
    expect(promoteThreadCreate).toHaveBeenCalledTimes(1);
  });
});
