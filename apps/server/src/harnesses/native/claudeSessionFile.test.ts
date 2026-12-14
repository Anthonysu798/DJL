import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  claudeProjectBucket,
  claudeSessionSearchDirs,
  ensureClaudeSessionAvailable,
} from "./claudeSessionFile";

let root: string | null = null;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = null;
});

const cwd = "/work/repo/.claude/worktrees/feat";

async function session(configDir: string, bucket: string, id: string, text: string) {
  const dir = path.join(configDir, "projects", bucket);
  await mkdir(path.join(dir, id, "subagents"), { recursive: true });
  await writeFile(path.join(dir, `${id}.jsonl`), text);
  await writeFile(path.join(dir, id, "subagents", "agent-1.jsonl"), "sub");
}

describe("ensureClaudeSessionAvailable", () => {
  it("copies a CLI session into the account folder and leaves the original alone", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-claude-session-"));
    const main = path.join(root, ".claude");
    const account = path.join(root, "terminal-accounts", "claudeAgent", "work");
    await mkdir(account, { recursive: true });
    await session(main, claudeProjectBucket(cwd), "s1", "cli history\n");
    const searchDirs = await claudeSessionSearchDirs({ configDir: account, defaultDir: main });
    expect(
      await ensureClaudeSessionAvailable({ configDir: account, cwd, sessionId: "s1", searchDirs }),
    ).toBe("copied");
    const target = path.join(account, "projects", claudeProjectBucket(cwd));
    expect(await readFile(path.join(target, "s1.jsonl"), "utf8")).toBe("cli history\n");
    expect(await readFile(path.join(target, "s1", "subagents", "agent-1.jsonl"), "utf8")).toBe(
      "sub",
    );
    // Second time it is already there; the CLI's own file is untouched.
    expect(
      await ensureClaudeSessionAvailable({ configDir: account, cwd, sessionId: "s1", searchDirs }),
    ).toBe("present");
    expect(
      await readFile(path.join(main, "projects", claudeProjectBucket(cwd), "s1.jsonl"), "utf8"),
    ).toBe("cli history\n");
  });

  it("finds a session another account made, and reports one that exists nowhere", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-claude-session-"));
    const main = path.join(root, ".claude");
    const accounts = path.join(root, "terminal-accounts", "claudeAgent");
    const work = path.join(accounts, "work");
    const personal = path.join(accounts, "personal");
    await mkdir(work, { recursive: true });
    await session(personal, "-somewhere-else", "s2", "other account\n");
    const searchDirs = await claudeSessionSearchDirs({ configDir: work, defaultDir: main });
    expect(
      await ensureClaudeSessionAvailable({ configDir: work, cwd, sessionId: "s2", searchDirs }),
    ).toBe("copied");
    expect(
      await ensureClaudeSessionAvailable({
        configDir: work,
        cwd,
        sessionId: "dsh-123",
        searchDirs,
      }),
    ).toBe("missing");
  });

  it("counts a session that is already in the account folder under another bucket", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-claude-session-"));
    const main = path.join(root, ".claude");
    await session(main, "-work-repo", "s3", "own\n");
    expect(
      await ensureClaudeSessionAvailable({
        configDir: main,
        cwd,
        sessionId: "s3",
        searchDirs: [main],
      }),
    ).toBe("present");
  });
});
