import { describe, expect, it } from "vitest";

import {
  forgetChatFolderPrewarm,
  rememberChatFolderPrewarm,
  resolveSessionPrewarm,
  warmedChatFolderFor,
} from "./nativeSessionPrewarm";

const root = "/Users/tester/Documents/DJL";
const now = new Date(2026, 11, 2, 9, 30);
const newChat = { kind: "new-chat" as const, chatWorkspaceRoot: root, existingWorkspaceRoots: [] };
const draft = (
  prompt: string,
  overrides: Partial<Parameters<typeof resolveSessionPrewarm>[0]> = {},
) =>
  resolveSessionPrewarm({
    provider: "claudeAgent",
    isFirstMessage: true,
    prompt,
    workspace: newChat,
    warmed: undefined,
    paused: true,
    now,
    ...overrides,
  });

describe("resolveSessionPrewarm", () => {
  it("warms a new chat in the folder its message will name, once a few words are typed", () => {
    expect(draft("fix the")).toBeNull();
    // While typing goes on, six words name the folder; a pause settles it at three.
    expect(draft("Fix the login bug", { paused: false })).toBeNull();
    // A word still being typed does not name the folder.
    expect(draft("Reply with only the word PONG", { paused: false })).toBeNull();
    expect(draft("Reply with only the word PONG ", { paused: false })?.cwd).toBe(
      `${root}/2026-12-02/reply-with-only-the-word-pong`,
    );
    expect(draft("Reply with only the word PONG and noth", { paused: false })?.cwd).toBe(
      `${root}/2026-12-02/reply-with-only-the-word-pong-and`,
    );
    expect(draft("Fix the login bug")).toEqual({
      cwd: `${root}/2026-12-02/fix-the-login-bug`,
      chatFolder: { cwd: `${root}/2026-12-02/fix-the-login-bug`, slug: "fix-the-login-bug" },
    });
    // Text with no Latin letters names its folder the same way however long it gets.
    expect(draft("修复登录", { paused: false })?.cwd).toBe(`${root}/2026-12-02/new-thread`);
  });

  it("keeps the warmed folder while the message only grows, and moves when it changes", () => {
    const warmed = { cwd: `${root}/2026-12-02/fix-the-login`, slug: "fix-the-login" };
    expect(draft("Fix the login bug on mobile", { warmed, paused: false })).toEqual({
      cwd: warmed.cwd,
      chatFolder: warmed,
    });
    expect(draft("Write docs for the API", { warmed })?.cwd).toBe(
      `${root}/2026-12-02/write-docs-for-the-api`,
    );
    // A folder another chat has taken since is never shared.
    expect(
      draft("Fix the login bug", {
        warmed,
        workspace: { ...newChat, existingWorkspaceRoots: [warmed.cwd] },
      })?.cwd,
    ).toBe(`${root}/2026-12-02/fix-the-login-bug`);
  });

  it("warms a chat whose folder is known from its first word", () => {
    expect(draft("a", { workspace: { kind: "folder", cwd: "/work/app" }, paused: false })).toEqual({
      cwd: "/work/app",
    });
  });

  it("warms only Claude's first message, and only with something typed", () => {
    expect(draft("Fix the login bug", { provider: "codex" })).toBeNull();
    expect(draft("Fix the login bug", { isFirstMessage: false })).toBeNull();
    expect(draft("Fix the login bug", { workspace: null })).toBeNull();
    expect(draft("   ", { workspace: { kind: "folder", cwd: "/work/app" } })).toBeNull();
  });
});

describe("warmedChatFolderFor", () => {
  it("gives a new chat the folder warmed for its draft when the message still fits it", () => {
    const warmed = { cwd: `${root}/2026-12-02/fix-the-login`, slug: "fix-the-login" };
    rememberChatFolderPrewarm("draft", warmed);
    expect(warmedChatFolderFor("draft", "Fix the login bug", [])).toBe(warmed.cwd);
    expect(warmedChatFolderFor("draft", "Fix the logout bug", [])).toBeNull();
    expect(warmedChatFolderFor("draft", "Fix the login bug", [warmed.cwd])).toBeNull();
    expect(warmedChatFolderFor("other", "Fix the login bug", [])).toBeNull();
    forgetChatFolderPrewarm("draft");
    expect(warmedChatFolderFor("draft", "Fix the login bug", [])).toBeNull();
  });
});
