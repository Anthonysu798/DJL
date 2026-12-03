import { type Bot, BotId, ProjectId, ThreadId } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";

const newThreadId = ThreadId.makeUnsafe("draft-bot-chat");
const handleNewThread = vi.hoisted(() => vi.fn());
const calls = vi.hoisted(() => [] as string[]);
const api = vi.hoisted(() => ({
  orchestration: {
    getShellSnapshot: vi.fn(async () => {
      calls.push("snapshot");
      return {
        snapshotSequence: 0,
        projects: [],
        threads: [],
        updatedAt: "2026-12-01T00:00:00.000Z",
      };
    }),
  },
}));
vi.mock("~/nativeApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/nativeApi")>()),
  ensureNativeApi: () => api,
  readNativeApi: () => api,
}));
vi.mock("~/hooks/useHandleNewThread", () => ({
  useHandleNewThread: () => ({ handleNewThread }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));

const bot: Bot = {
  id: BotId.makeUnsafe("scout"),
  projectId: ProjectId.makeUnsafe("p-scout"),
  homePath: "/tmp/bots/scout",
  name: "Scout",
  description: "",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  modelSelection: { provider: "claudeAgent", model: "claude-sonnet-5", options: { effort: "max" } },
  computerUse: false,
  skills: [],
  starters: [],
  presetId: null,
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "auto",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

let open: ReturnType<typeof useOpenBotChat> | null = null;
function Probe() {
  open = useOpenBotChat();
  return null;
}

afterEach(async () => {
  await cleanup();
  useComposerDraftStore.setState({ draftsByThreadId: {}, draftThreadsByThreadId: {} });
  open = null;
  handleNewThread.mockReset();
  api.orchestration.getShellSnapshot.mockClear();
  calls.length = 0;
});

describe("opening a bot chat", () => {
  it("a new bot chat starts on the bot's AI, not the last one used", async () => {
    handleNewThread.mockResolvedValue(newThreadId);
    useComposerDraftStore.getState().setModelSelection(newThreadId, {
      provider: "codex",
      model: "gpt-5.5",
    });
    await render(<Probe />);
    await open!(bot, { fresh: true });
    expect(handleNewThread).toHaveBeenCalledWith(bot.projectId, { fresh: true });
    const draft = useComposerDraftStore.getState().draftsByThreadId[newThreadId];
    expect(draft?.activeProvider).toBe("claudeAgent");
    expect(draft?.modelSelectionByProvider.claudeAgent).toMatchObject({
      model: "claude-sonnet-5",
      options: { effort: "max" },
    });
  });
  it("syncs projects from the server first when the bot's project is not known yet", async () => {
    handleNewThread.mockImplementation(async () => {
      calls.push("newThread");
      return newThreadId;
    });
    await render(<Probe />);
    await open!(bot);
    expect(calls).toEqual(["snapshot", "newThread"]);
  });
  it("a new chat for an ask bot starts in approval-required", async () => {
    handleNewThread.mockResolvedValue(newThreadId);
    await render(<Probe />);
    await open!({ ...bot, permission: "ask" }, { fresh: true });
    expect(useComposerDraftStore.getState().draftsByThreadId[newThreadId]?.runtimeMode).toBe(
      "approval-required",
    );
  });
  it("a new chat for an auto bot starts in full access", async () => {
    handleNewThread.mockResolvedValue(newThreadId);
    useComposerDraftStore.getState().setRuntimeMode(newThreadId, "approval-required");
    await render(<Probe />);
    await open!(bot, { fresh: true });
    expect(useComposerDraftStore.getState().draftsByThreadId[newThreadId]?.runtimeMode).toBe(
      "full-access",
    );
  });
  it("a draft the person already has keeps the mode they chose", async () => {
    useComposerDraftStore
      .getState()
      .registerDraftThread(newThreadId, { projectId: bot.projectId, runtimeMode: "full-access" });
    useComposerDraftStore.getState().setRuntimeMode(newThreadId, "full-access");
    handleNewThread.mockResolvedValue(newThreadId);
    await render(<Probe />);
    await open!({ ...bot, permission: "ask" });
    expect(useComposerDraftStore.getState().draftsByThreadId[newThreadId]?.runtimeMode).toBe(
      "full-access",
    );
    expect(useComposerDraftStore.getState().draftThreadsByThreadId[newThreadId]?.runtimeMode).toBe(
      "full-access",
    );
  });
});
