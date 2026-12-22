import { type ProviderSessionStartInput, ThreadId } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  chatFolderFor,
  claudeRanInProjectFolder,
  forgetChatFolder,
  holdsDraftContent,
  makeHomeChatSpare,
  PREWARM_REPLACE_DEBOUNCE_MS,
  resolveSessionPrewarm,
  SPARE_KEEPALIVE_MS,
  SPARE_REFILL_DELAY_MS,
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

  it("warms the project draft on screen before anything is typed", () => {
    const workspace = { kind: "folder" as const, cwd: "/work/app" };
    expect(draft("", { workspace, isOpenDraft: true })).toEqual({ cwd: "/work/app" });
    expect(draft("", { workspace, isOpenDraft: true, provider: "codex" })).toBeNull();
  });

  it("warms only Claude's first message", () => {
    expect(draft("Fix the login bug", { provider: "codex" })).toBeNull();
    expect(draft("Fix the login bug", { isFirstMessage: false })).toBeNull();
    expect(draft("Fix the login bug", { workspace: null })).toBeNull();
  });
});

describe("claudeRanInProjectFolder", () => {
  const chat = {
    projectId: "app",
    modelSelection: { provider: "claudeAgent" as const },
    session: null,
    worktreePath: null,
    latestUserMessageAt: "2026-12-22T05:00:00.000Z",
  };
  it("needs a message already sent to Claude in the project's own folder", () => {
    expect(claudeRanInProjectFolder([chat], "app")).toBe(true);
    expect(claudeRanInProjectFolder([], "app")).toBe(false);
    expect(claudeRanInProjectFolder([chat], "other")).toBe(false);
    expect(claudeRanInProjectFolder([{ ...chat, latestUserMessageAt: null }], "app")).toBe(false);
    expect(claudeRanInProjectFolder([{ ...chat, worktreePath: "/work/pr" }], "app")).toBe(false);
    expect(claudeRanInProjectFolder([{ ...chat, session: { provider: "codex" } }], "app")).toBe(
      false,
    );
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

describe("the spare Claude CLI kept for the next Home chat", () => {
  let ids = 0;
  const setup = () => {
    const sent: ProviderSessionStartInput[] = [];
    let fail = false;
    const spare = makeHomeChatSpare({
      send: async (request) => {
        sent.push(request);
        if (fail) throw new Error("server unavailable");
      },
      newThreadId: () => ThreadId.makeUnsafe(`spare-${++ids}`),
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
    const { spare, sent, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    vi.advanceTimersByTime(SPARE_KEEPALIVE_MS);
    expect(sent).toHaveLength(2);
    spare.take(ThreadId.makeUnsafe("another-chat"));
    expect(spare.threadId()).toBe(id);
    spare.take(id);
    expect(spare.threadId()).toBeUndefined();
    expect(spare.isWarm()).toBe(false);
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

  it("never hands its chat id to another tab or a later launch", () => {
    const first = setup();
    const id = first.spare.hold();
    first.spare.warm(first.request(id));
    const other = setup();
    expect(other.spare.threadId()).toBeUndefined();
    expect(other.spare.hold()).not.toBe(id);
  });

  it("keeps one pending swap while the user types, so it still fires on time", () => {
    const { spare, sent, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    // Sonnet is picked, then every keystroke asks for the same settings again.
    spare.warm(request(id, "claude-sonnet-4-6"));
    for (let typed = 0; typed < 3; typed++) {
      vi.advanceTimersByTime(300);
      spare.warm(request(id, "claude-sonnet-4-6"));
    }
    expect(sent).toEqual([request(id), request(id, "claude-sonnet-4-6")]);
  });

  it("asks again when a Home draft appears, in case the server lost the spare", () => {
    const { spare, sent, request } = setup();
    const id = spare.hold();
    spare.warm(request(id));
    spare.warm(request(id));
    expect(sent).toHaveLength(1);
    // The server ignores a repeat it still has; one it evicted or lost starts again.
    spare.warm(request(id), { resend: true });
    expect(sent).toEqual([request(id), request(id)]);
  });

  it("refills with the settings the last Home draft used, never another view's", () => {
    const { spare, sent, request } = setup();
    // Nothing to copy yet: a Home draft on screen is the first spare.
    spare.refill((threadId) => chatFolderFor(threadId, root, now, []));
    expect(sent).toEqual([]);
    const id = spare.hold();
    spare.warm(request(id, "claude-sonnet-4-6"));
    spare.take(id);
    spare.refill((threadId) => chatFolderFor(threadId, root, now, []));
    const next = spare.threadId()!;
    expect(next).not.toBe(id);
    expect(sent.at(-1)).toEqual(request(next, "claude-sonnet-4-6"));
    // Warm already: nothing more.
    spare.refill((threadId) => chatFolderFor(threadId, root, now, []));
    expect(sent).toHaveLength(2);
    // Another provider was chosen for Home chats: no spare is made again.
    spare.drop();
    spare.take(next);
    spare.refill((threadId) => chatFolderFor(threadId, root, now, []));
    expect(sent).toHaveLength(3);
  });
});

describe("the spare after its chat starts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("warms the next spare by itself, whatever the screen does meanwhile", () => {
    const sent: ProviderSessionStartInput[] = [];
    const spare = makeHomeChatSpare({
      send: async (request) => void sent.push(request),
      newThreadId: () => ThreadId.makeUnsafe("next-spare"),
    });
    const folderFor = (threadId: string) => chatFolderFor(threadId, root, now, []);
    const id = spare.hold(ThreadId.makeUnsafe("sent-chat"));
    const request = {
      threadId: id,
      provider: "claudeAgent" as const,
      cwd: folderFor(id),
      runtimeMode: "full-access" as const,
    };
    spare.warm(request);
    spare.take(id, folderFor);
    expect(sent).toHaveLength(1);
    vi.advanceTimersByTime(SPARE_REFILL_DELAY_MS);
    expect(sent.at(-1)).toEqual({
      ...request,
      threadId: "next-spare",
      cwd: folderFor("next-spare"),
    });
    forgetChatFolder("sent-chat");
    forgetChatFolder("next-spare");
  });
});

describe("a chat that already started", () => {
  it("is never taken back as the spare by a late render of its draft", () => {
    const spare = makeHomeChatSpare({
      send: async () => {},
      newThreadId: () => ThreadId.makeUnsafe("fresh-spare"),
    });
    const sent = ThreadId.makeUnsafe("just-sent");
    spare.hold(sent);
    spare.take(sent);
    expect(spare.isTaken(sent)).toBe(true);
    expect(spare.hold(sent)).toBe("fresh-spare");
    expect(spare.threadId()).toBe("fresh-spare");
  });
});

describe("holdsDraftContent", () => {
  const empty = {
    prompt: "",
    images: [],
    files: [],
    persistedAttachments: [],
    terminalContexts: [],
    pastedTexts: [],
    browserFindings: [],
    assistantSelections: [],
    fileComments: [],
  };
  it("counts typed text, attachments and terminal context, but not whitespace", () => {
    expect(holdsDraftContent(undefined)).toBe(false);
    expect(holdsDraftContent(empty)).toBe(false);
    expect(holdsDraftContent({ ...empty, prompt: "  " })).toBe(false);
    expect(holdsDraftContent({ ...empty, prompt: "hi" })).toBe(true);
    expect(holdsDraftContent({ ...empty, images: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, files: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, persistedAttachments: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, terminalContexts: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, pastedTexts: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, browserFindings: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, assistantSelections: [{}] })).toBe(true);
    expect(holdsDraftContent({ ...empty, fileComments: [{}] })).toBe(true);
  });
});
