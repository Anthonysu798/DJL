import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { isNewChatFolder, makeChatFolderPrewarms } from "./chatFolderPrewarm";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("isNewChatFolder", () => {
  const root = join(tmpdir(), "DJL");
  it("accepts only a dated chat folder directly under the chat root", () => {
    expect(isNewChatFolder(root, join(root, "2026-12-02", "fix-the-login-bug"))).toBe(true);
    expect(isNewChatFolder(root, join(root, "2026-12-02", "fix-the-login-bug-2"))).toBe(true);
    expect(isNewChatFolder(root, join(root, "2026-12-06", "k3x9q2ab"))).toBe(true);
    for (const cwd of [
      root,
      join(root, "2026-12-02"),
      join(root, "2026-12-02", "fix", "deeper"),
      join(root, "notes", "fix"),
      join(root, "2026-12-02", "Fix The Bug"),
      join(root, "2026-12-02", ".."),
      join(root, "..", "2026-12-02", "fix"),
      join(tmpdir(), "elsewhere", "2026-12-02", "fix"),
    ])
      expect(isNewChatFolder(root, cwd), cwd).toBe(false);
  });
});

describe("chat folders warmed for drafts", () => {
  const setup = (inUse: (folder: string) => boolean = () => false, idleMs = 60_000) => {
    const root = mkdtempSync(join(tmpdir(), "djl-chat-root-"));
    const folder = (slug: string) => join(root, "2026-12-02", slug);
    const prewarms = makeChatFolderPrewarms({
      chatRoot: root,
      inUse: async (path) => inUse(path),
      idleMs,
    });
    return { root, folder, prewarms };
  };

  it("creates the draft's chat folder and leaves other folders to exist on their own", async () => {
    const { folder, prewarms } = setup();
    await prewarms.prepare("draft", folder("fix-the-bug"));
    expect(existsSync(folder("fix-the-bug"))).toBe(true);
    const project = mkdtempSync(join(tmpdir(), "djl-project-"));
    await prewarms.prepare("project-draft", project);
    await expect(prewarms.prepare("missing", join(project, "nope"))).resolves.toEqual([]);
    expect(existsSync(join(project, "nope"))).toBe(false);
  });

  it("removes the folder a draft moved away from, unless something is in it or uses it", async () => {
    let busy = "";
    const { folder, prewarms } = setup((path) => path === busy);
    await prewarms.prepare("draft", folder("fix"));
    await prewarms.prepare("draft", folder("build-a-site"));
    expect(existsSync(folder("fix"))).toBe(false);
    expect(existsSync(folder("build-a-site"))).toBe(true);

    writeFileSync(join(folder("build-a-site"), "index.html"), "<p>kept</p>");
    await prewarms.prepare("draft", folder("write-docs"));
    expect(existsSync(folder("build-a-site"))).toBe(true);

    busy = folder("write-docs");
    await prewarms.prepare("draft", folder("plan-a-trip"));
    expect(existsSync(folder("write-docs"))).toBe(true);
  });

  it("keeps one warmed new chat folder, telling which draft's folder it replaced", async () => {
    const { folder, prewarms } = setup();
    await expect(prewarms.prepare("spare", folder("k3x9q2ab"))).resolves.toEqual([]);
    await expect(prewarms.prepare("spare", folder("k3x9q2ab"))).resolves.toEqual([]);
    await expect(prewarms.prepare("draft", folder("m4p8z1cd"))).resolves.toEqual(["spare"]);
    expect(existsSync(folder("k3x9q2ab"))).toBe(false);
    expect(existsSync(folder("m4p8z1cd"))).toBe(true);
    // A project's folder is the project's own: it never counts as a warmed chat folder.
    const project = mkdtempSync(join(tmpdir(), "djl-project-"));
    await expect(prewarms.prepare("project-draft", project)).resolves.toEqual([]);
    await expect(prewarms.prepare("spare", folder("k3x9q2ab"))).resolves.toEqual(["draft"]);
  });

  it("removes every unused warmed folder when the app quits", async () => {
    const { folder, prewarms } = setup();
    await prewarms.prepare("sent", folder("sent"));
    await prewarms.started("sent", folder("sent"));
    await prewarms.prepare("spare", folder("k3x9q2ab"));
    await prewarms.releaseAll();
    expect(existsSync(folder("k3x9q2ab"))).toBe(false);
    expect(existsSync(folder("sent"))).toBe(true);
  });

  it("keeps the folder a chat started in and removes one it did not use", async () => {
    const { folder, prewarms } = setup();
    await prewarms.prepare("used", folder("used"));
    await prewarms.started("used", folder("used"));
    expect(existsSync(folder("used"))).toBe(true);

    await prewarms.prepare("moved", folder("first-words"));
    mkdirSync(folder("first-words-and-more"), { recursive: true });
    await prewarms.started("moved", folder("first-words-and-more"));
    expect(existsSync(folder("first-words"))).toBe(false);
  });

  it("removes an abandoned draft's empty folder after it sits idle", async () => {
    const { folder, prewarms } = setup(() => false, 30);
    await prewarms.prepare("draft", folder("never-sent"));
    await prewarms.prepare("sent", folder("sent"));
    await prewarms.started("sent", folder("sent"));
    await wait(80);
    expect(existsSync(folder("never-sent"))).toBe(false);
    expect(existsSync(folder("sent"))).toBe(true);
  });
});
