import { type ProviderSessionStartInput, ThreadId } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  chatFolderFor,
  forgetChatFolder,
  makeHomeChatSpare,
  PREWARM_REPLACE_DEBOUNCE_MS,
  resolveSessionPrewarm,
  SPARE_KEEPALIVE_MS,
} from "./nativeSessionPrewarm";

const root = "/Users/tester/Documents/DJL";
const now = new Date(2026, 11, 2, 9, 30);
const chatFolder = new RegExp(`^${root}/2026-12-02/[a-z0-9]{8}$`);
const newChat = { kind: "new-chat" as const, chatWorkspaceRoot: root, existingWorkspaceRoots: [] };
const draft = (
  prompt: string,
  overrides: Partial<Parameters<typeof resolveSessionPrewarm>[0]> = {},
) =>
  resolveSessionPrewarm({
    provider: "claudeAgent",
    isFirstMessage: true,
    prompt,
    threadId: "draft",
    workspace: newChat,
    now,
    ...overrides,
  });

describe("resolveSessionPrewarm", () => {
  it("warms a new chat in its own dated folder before anything is typed", () => {
    const cwd = draft("")?.cwd;
    expect(cwd).toMatch(chatFolder);
    // The folder is the draft's: typing never moves it.
    expect(draft("hi")?.cwd).toBe(cwd);
    expect(draft("Fix the login bug")?.cwd).toBe(cwd);
    forgetChatFolder("draft");
  });

  it("warms a chat whose folder is known from its first word", () => {
    const workspace = { kind: "folder" as const, cwd: "/work/app" };
    expect(draft("a", { workspace })).toEqual({ cwd: "/work/app" });
    expect(draft("   ", { workspace })).toBeNull();
  });

  it("warms only Claude's first message", () => {
    expect(draft("Fix the login bug", { provider: "codex" })).toBeNull();
    expect(draft("Fix the login bug", { isFirstMessage: false })).toBeNull();
    expect(draft("Fix the login bug", { workspace: null })).toBeNull();
  });
});

describe("chatFolderFor", () => {
  it("keeps a draft's folder until another chat takes it or the day changes", () => {
    const cwd = chatFolderFor("held", root, now, []);
    expect(cwd).toMatch(chatFolder);
    expect(chatFolderFor("held", root, now, [])).toBe(cwd);
    expect(chatFolderFor("other", root, now, [])).not.toBe(cwd);
    const moved = chatFolderFor("held", root, now, [cwd]);
    expect(moved).toMatch(chatFolder);
    expect(moved).not.toBe(cwd);
    expect(chatFolderFor("held", root, new Date(2026, 11, 3, 8), [])).toMatch(
      new RegExp(`^${root}/2026-12-03/[a-z0-9]{8}$`),
    );
    forgetChatFolder("held");
    forgetChatFolder("other");
  });
});

const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

describe("the spare Claude CLI kept for the next Home chat", () => {
  let ids = 0;
  const setup = (storage = memoryStorage()) => {
    const sent: ProviderSessionStartInput[] = [];
    let fail = false;
    const spare = makeHomeChatSpare({
      send: async (request) => {
        sent.push(request);
        if (fail) throw new Error("server unavailable");
      },
      newThreadId: () => ThreadId.makeUnsafe(`spare-${++ids}`),
      storage,
    });
    const request = (threadId: ThreadId, model = "claude-opus-4-7") => ({
      threadId,
      provider: "claudeAgent" as const,
      cwd: chatFolderFor(threadId, root, now, []),
      modelSelection: { provider: "claudeAgent" as const, model },
      runtimeMode: "full-access" as const,
    });
    return {
      spare,
      sent,
      storage,
      request,
      failSends: () => {
        fail = true;
      },
    };
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates one spare and warms it once, however often it is asked", () => {
    const { spare, sent, request } = setup();
    expect(spare.threadId()).toBeUndefined();
    const id = spare.hold();
    expect(spare.hold()).toBe(id);
    expect(spare.threadId()).toBe(id);
    expect(spare.isWarm()).toBe(false);
    spare.warm(request(id));
    spare.warm(request(id));
    expect(sent).toEqual([request(id)]);
    expect(spare.isWarm()).toBe(true);
    // A request for any other chat is not the spare's.
    spare.warm(request(ThreadId.makeUnsafe("someone-else")));
    expect(sent).toHaveLength(1);
  });

  it("replaces the CLI once, after the settings stop changing", () => {
    const { spare, sent, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    spare.warm(request(id, "claude-sonnet-4-6"));
    vi.advanceTimersByTime(PREWARM_REPLACE_DEBOUNCE_MS / 2);
    spare.warm(request(id, "claude-haiku-4-5"));
    spare.warm(request(id, "claude-opus-4-7-1m"));
    expect(sent).toHaveLength(1);
    vi.advanceTimersByTime(PREWARM_REPLACE_DEBOUNCE_MS);
    expect(sent).toEqual([request(id), request(id, "claude-opus-4-7-1m")]);
    // Changing back before the replacement leaves the running CLI alone.
    spare.warm(request(id, "claude-sonnet-4-6"));
    spare.warm(request(id, "claude-opus-4-7-1m"));
    vi.advanceTimersByTime(PREWARM_REPLACE_DEBOUNCE_MS);
    expect(sent).toHaveLength(2);
  });

  it("is used up when its chat starts, and stops being kept alive", () => {
    const { spare, sent, storage, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    vi.advanceTimersByTime(SPARE_KEEPALIVE_MS);
    expect(sent).toHaveLength(2);
    spare.take(ThreadId.makeUnsafe("another-chat"));
    expect(spare.threadId()).toBe(id);
    spare.take(id);
    expect(spare.threadId()).toBeUndefined();
    expect(spare.isWarm()).toBe(false);
    expect(storage.getItem("djl.homeChatSpare.v1")).toBeNull();
    vi.advanceTimersByTime(SPARE_KEEPALIVE_MS * 3);
    expect(sent).toHaveLength(2);
    expect(spare.hold()).not.toBe(id);
  });

  it("follows the Home draft on screen, so only one spare is ever warm", () => {
    const { spare, sent, request } = setup();
    const first = spare.hold();
    spare.warm(request(first));
    const draftId = ThreadId.makeUnsafe("draft-on-screen");
    expect(spare.hold(draftId)).toBe(draftId);
    expect(spare.isWarm()).toBe(false);
    // The draft warms at once; the server closes the old spare's CLI when it does.
    spare.warm(request(draftId));
    expect(sent).toEqual([request(first), request(draftId)]);
    vi.advanceTimersByTime(SPARE_KEEPALIVE_MS);
    expect(sent.at(-1)).toEqual(request(draftId));
    forgetChatFolder(draftId);
  });

  it("closes the CLI when Claude is no longer chosen, keeping the spare's chat and folder", () => {
    const { spare, sent, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    spare.drop();
    spare.drop();
    expect(sent).toEqual([
      request(id),
      { threadId: id, provider: "claudeAgent", runtimeMode: "full-access" },
    ]);
    expect(spare.threadId()).toBe(id);
    vi.advanceTimersByTime(SPARE_KEEPALIVE_MS);
    expect(sent).toHaveLength(2);
    // Choosing Claude again warms it at once.
    spare.warm(request(id));
    expect(sent).toHaveLength(3);
  });

  it("tries again after the server could not warm it", async () => {
    const { spare, sent, request, failSends } = setup();
    failSends();
    const id = spare.hold();
    spare.warm(request(id));
    await vi.advanceTimersByTimeAsync(0);
    expect(spare.isWarm()).toBe(false);
    spare.warm(request(id));
    expect(sent).toHaveLength(2);
  });

  it("reuses the same spare chat and folder after the app restarts", () => {
    const first = setup();
    const id = first.spare.hold();
    first.spare.warm(first.request(id));
    const cwd = chatFolderFor(id, root, now, []);
    forgetChatFolder(id);
    const restarted = setup(first.storage);
    expect(restarted.spare.threadId()).toBe(id);
    expect(chatFolderFor(id, root, now, [])).toBe(cwd);
    // A spare whose folder a chat took after all is never reused.
    expect(chatFolderFor(id, root, now, [cwd])).not.toBe(cwd);
  });
});
