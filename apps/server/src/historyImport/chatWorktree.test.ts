import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { findChatWorktree, findDeletedWorktree } from "./chatWorktree";
import { claudeBucketName, listClaudeChats } from "./claudeHistory";

let root: string | null = null;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = null;
});

/** A repository at <root>/repo with one worktree at `worktree`, on `branch`. */
async function repoWithWorktree(worktree: string, branch: string | null) {
  root = await mkdtemp(path.join(tmpdir(), "djl-worktree-"));
  const repo = path.join(root, "repo");
  const gitDir = path.join(repo, ".git", "worktrees", "feat");
  await mkdir(gitDir, { recursive: true });
  await writeFile(path.join(gitDir, "HEAD"), branch ? `ref: refs/heads/${branch}\n` : "3f2a9c1\n");
  const worktreePath = path.join(root, worktree);
  await mkdir(path.join(worktreePath, "src"), { recursive: true });
  await writeFile(path.join(worktreePath, ".git"), `gitdir: ${gitDir}\n`);
  return { repo, worktreePath };
}

describe("findChatWorktree", () => {
  it("finds a worktree inside its repository, from a subfolder, with its branch", async () => {
    const { repo, worktreePath } = await repoWithWorktree(
      "repo/.claude/worktrees/feat",
      "claude/feat-login",
    );
    expect(await findChatWorktree(path.join(worktreePath, "src"))).toEqual({
      worktreePath,
      repoRoot: repo,
      branch: "claude/feat-login",
    });
  });

  it("finds a worktree another tool keeps outside the repository", async () => {
    const { repo, worktreePath } = await repoWithWorktree("codex-worktrees/abc/repo", null);
    expect(await findChatWorktree(worktreePath)).toEqual({
      worktreePath,
      repoRoot: repo,
      branch: null,
    });
  });

  it("says no for an ordinary repository and for a worktree that was deleted", async () => {
    const { repo } = await repoWithWorktree("repo/.claude/worktrees/feat", "feat");
    expect(await findChatWorktree(path.join(repo, "src"))).toBeNull();
    expect(await findChatWorktree(path.join(repo, ".claude", "worktrees", "gone"))).toBeNull();
  });
});

describe("Claude Code chat that moved into a worktree", () => {
  it("takes the folder Claude Code files it under, not the first one it visited", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-claude-moved-"));
    const worktree = "/work/repo/.claude/worktrees/feat";
    const bucket = path.join(root, "projects", claudeBucketName(worktree));
    await mkdir(bucket, { recursive: true });
    const record = (cwd: string, type: string, content: unknown) => ({
      type,
      cwd,
      sessionId: "moved-1",
      timestamp: "2026-12-13T10:00:00.000Z",
      message: {
        role: type,
        content,
        ...(type === "assistant" ? { model: "claude-opus-5-5" } : {}),
      },
    });
    await writeFile(
      path.join(bucket, "moved-1.jsonl"),
      [
        record("/work/repo", "user", "Start a worktree for the login fix"),
        record(worktree, "assistant", [{ type: "text", text: "Working in the worktree." }]),
      ]
        .map((entry) => JSON.stringify(entry))
        .join("\n") + "\n",
    );
    const chats = await listClaudeChats({ configDir: root, folders: null, limit: 10 });
    expect(chats.map((chat) => chat.cwd)).toEqual([worktree]);
  });
});

describe("findDeletedWorktree", () => {
  it("finds the repository of a deleted worktree inside it, from a subfolder", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-deleted-worktree-"));
    const repo = path.join(root, "repo");
    await mkdir(path.join(repo, ".git"), { recursive: true });
    const gone = path.join(repo, ".claude", "worktrees", "feat");
    expect(await findDeletedWorktree(path.join(gone, "src"), [])).toEqual({
      worktreePath: gone,
      repoRoot: repo,
    });
  });

  it("matches a deleted Codex or Orca worktree to the one project with the repo's name", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-deleted-worktree-"));
    const codex = path.join(root, ".codex", "worktrees", "a1b2", "shop");
    const orca = path.join(root, "orca", "workspaces", "shop", "otter");
    expect(await findDeletedWorktree(codex, ["/work/shop", "/work/blog"])).toEqual({
      worktreePath: codex,
      repoRoot: "/work/shop",
    });
    expect(await findDeletedWorktree(orca, ["/work/shop"])).toEqual({
      worktreePath: orca,
      repoRoot: "/work/shop",
    });
    // Two projects share the name: no guess.
    expect(await findDeletedWorktree(codex, ["/work/shop", "/old/shop"])).toBeNull();
  });

  it("says no for a folder that still exists or is not a worktree", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-deleted-worktree-"));
    expect(await findDeletedWorktree(root, [])).toBeNull();
    expect(await findDeletedWorktree(path.join(root, "plain", "gone"), [])).toBeNull();
  });
});
