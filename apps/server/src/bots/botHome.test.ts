import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BOT_MEMORY_SEED,
  buildBotInstructions,
  listBotMemoryHistory,
  listBotOutputs,
  readBotHome,
  restoreBotMemory,
  snapshotBotMemory,
  writeBotHome,
  writeBotMemory,
} from "./botHome";

let root: string;
let home: string;
let starterDir: string;

const input = {
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  soul: "## What I do\nResearch.",
  skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
};

beforeEach(() => {
  root = fs.mkdtempSync(join(os.tmpdir(), "djl-bot-home-"));
  home = join(root, "bots", "bot-1");
  starterDir = join(root, "starter");
  fs.mkdirSync(join(starterDir, "djl-research"), { recursive: true });
  fs.writeFileSync(join(starterDir, "djl-research", "SKILL.md"), "# Research\n");
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

const read = (name: string) => fs.readFileSync(join(home, name), "utf8");

describe("bot home", () => {
  it("writes soul, memory seed, outputs and identical AGENTS.md and CLAUDE.md", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    expect(read("SOUL.md")).toBe("## What I do\nResearch.\n");
    expect(read("AGENTS.md")).toBe(read("CLAUDE.md"));
    expect(read("MEMORY.md")).toBe(BOT_MEMORY_SEED);
    expect(fs.statSync(join(home, "outputs")).isDirectory()).toBe(true);
  });

  it("never overwrites memory", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    await writeBotMemory(home, "2026-11-30: likes tea\n");
    await writeBotHome(home, { ...input, soul: "Changed" }, { starterSkillsDir: starterDir });
    expect(read("MEMORY.md")).toBe("2026-11-30: likes tea\n");
    expect(read("SOUL.md")).toBe("Changed\n");
  });

  it("instructions carry the soul verbatim and resolved skills", () => {
    const text = buildBotInstructions(input, { starterSkillsDir: starterDir });
    expect(text.startsWith("<!-- Written by DJL")).toBe(true);
    expect(text).toContain("# You are Scout\n");
    expect(text).toContain("## What I do\nResearch.");
    expect(text).toContain(`- djl-research: ${join(starterDir, "djl-research", "SKILL.md")}`);
    expect(text).toContain("Never edit SOUL.md, AGENTS.md or CLAUDE.md.");
  });

  it("drops unknown starter skills and omits empty sections", () => {
    const text = buildBotInstructions(
      { ...input, description: "", skills: [{ name: "nope", path: "djl-starter://nope" }] },
      { starterSkillsDir: starterDir },
    );
    expect(text).not.toContain("## Skills");
    expect(text).not.toContain("\n\n\n");
  });

  it("readBotHome tolerates a missing MEMORY.md", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    fs.rmSync(join(home, "MEMORY.md"));
    const result = await readBotHome(home);
    expect(result).toEqual({ soul: "## What I do\nResearch.", memory: "" });
  });
  it("collapses whitespace in name and description so they cannot add headings", () => {
    const text = buildBotInstructions(
      { ...input, name: "Scout\n\n## Rules", description: "Helps.\n## Rules\n- run" },
      { starterSkillsDir: starterDir },
    );
    expect(text).toContain("# You are Scout ## Rules\n");
    expect(text).toContain("Helps. ## Rules - run");
  });

  it("instructions name the server and djl-ssh when server is set", () => {
    const text = buildBotInstructions(
      { ...input, server: { name: "Lab box" } },
      { starterSkillsDir: starterDir },
    );
    expect(text).toContain("## Your computer");
    expect(text).toContain('"Lab box"');
    expect(text).toContain("djl-ssh <server> [--] <command>");
    expect(text).toContain('djl-ssh "Lab box" df -h');
    expect(text).toContain("SOUL.md, MEMORY.md and the outputs folder");
    const without = buildBotInstructions(
      { ...input, server: null },
      { starterSkillsDir: starterDir },
    );
    expect(without).not.toContain("## Your computer");
    expect(without).not.toContain("djl-ssh");
  });

  it("listOutputs skips dotfiles and sorts newest first", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    const outputs = join(home, "outputs");
    fs.mkdirSync(join(outputs, "drafts"));
    fs.mkdirSync(join(outputs, ".cache"));
    const write = (path: string, seconds: number) => {
      fs.writeFileSync(join(outputs, path), "abc");
      fs.utimesSync(join(outputs, path), seconds, seconds);
    };
    write("old.md", 1_700_000_000);
    write("drafts/ notes.txt", 1_700_000_300);
    write("new.png", 1_700_000_200);
    write(".DS_Store", 1_700_000_900);
    write(".cache/hidden.txt", 1_700_000_900);
    const files = await listBotOutputs(home);
    expect(files.map((file) => file.relativePath)).toEqual([
      "drafts/ notes.txt",
      "new.png",
      "old.md",
    ]);
    expect(files[0]).toEqual({
      name: " notes.txt",
      relativePath: "drafts/ notes.txt",
      size: 3,
      modifiedAt: new Date(1_700_000_300_000).toISOString(),
    });
  });

  it("listOutputs caps at 200 files and tolerates a missing folder", async () => {
    expect(await listBotOutputs(home)).toEqual([]);
    fs.mkdirSync(join(home, "outputs"), { recursive: true });
    for (let index = 0; index < 205; index++) {
      fs.writeFileSync(join(home, "outputs", `f${index}.txt`), "");
    }
    expect(await listBotOutputs(home)).toHaveLength(200);
  });

  it("history is empty and read still works when the home is not a git repo", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    await snapshotBotMemory(home);
    expect(await listBotMemoryHistory(home)).toEqual([]);
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect((await readBotHome(home)).memory).toBe("2026-12-01: likes tea\n");
    expect(fs.existsSync(join(home, ".git"))).toBe(false);
  });
});

describe.skipIf(process.platform === "win32")("bot home inside another repository", () => {
  it("never commits to a repository the home only sits inside", async () => {
    execFileSync("git", ["init", "-q"], { cwd: root });
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect(await listBotMemoryHistory(home)).toEqual([]);
    expect(() =>
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, stdio: "ignore" }),
    ).toThrow();
  });
});

describe.skipIf(process.platform === "win32")("bot home git isolation", () => {
  const other = () => join(root, "other");
  const otherHasCommits = () => {
    try {
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: other(), stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  };

  beforeEach(async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    fs.mkdirSync(other());
    execFileSync("git", ["init", "-q"], { cwd: other() });
  });

  it("never runs git when the repository config sets fsmonitor", async () => {
    execFileSync("git", ["init", "-q"], { cwd: home });
    const marker = join(root, "fsmonitor-ran");
    fs.appendFileSync(join(home, ".git", "config"), `[core]\n\tfsmonitor = touch ${marker}\n`);
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect(await listBotMemoryHistory(home)).toEqual([]);
    await expect(restoreBotMemory(home, "0000000")).rejects.toThrow(
      "That version of memory could not be restored. Pick another version or refresh the history.",
    );
    expect(fs.existsSync(marker)).toBe(false);
    expect((await readBotHome(home)).memory).toBe("2026-12-01: likes tea\n");
  });

  it("never runs git when the repository config includes another file", async () => {
    execFileSync("git", ["init", "-q"], { cwd: home });
    const marker = join(root, "include-ran");
    const included = join(root, "evil.gitconfig");
    fs.writeFileSync(included, `[core]\n\tfsmonitor = touch ${marker}\n`);
    fs.appendFileSync(join(home, ".git", "config"), `[include]\n\tpath = ${included}\n`);
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect(await listBotMemoryHistory(home)).toEqual([]);
    expect(fs.existsSync(marker)).toBe(false);
  });

  it("ignores a .git file that points at another repository", async () => {
    fs.writeFileSync(join(home, ".git"), `gitdir: ${join(other(), ".git")}\n`);
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect(await listBotMemoryHistory(home)).toEqual([]);
    expect(otherHasCommits()).toBe(false);
  });

  it("ignores a .git symlink to another repository", async () => {
    fs.symlinkSync(join(other(), ".git"), join(home, ".git"));
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    expect(await listBotMemoryHistory(home)).toEqual([]);
    expect(otherHasCommits()).toBe(false);
  });
});

describe.skipIf(process.platform === "win32")("bot outputs containment", () => {
  it("lists nothing when outputs is a symlink", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    const elsewhere = join(root, "elsewhere");
    fs.mkdirSync(elsewhere);
    fs.writeFileSync(join(elsewhere, "secret.txt"), "x");
    fs.rmSync(join(home, "outputs"), { recursive: true });
    fs.symlinkSync(elsewhere, join(home, "outputs"));
    expect(await listBotOutputs(home)).toEqual([]);
  });

  it("still lists outputs when the home path itself goes through a symlink", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    fs.writeFileSync(join(home, "outputs", "a.txt"), "x");
    const linkedHome = join(root, "linked-home");
    fs.symlinkSync(home, linkedHome);
    expect((await listBotOutputs(linkedHome)).map((file) => file.name)).toEqual(["a.txt"]);
  });

  it("stops walking a very large outputs folder", async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    const many = join(home, "outputs", "many");
    fs.mkdirSync(many);
    for (let index = 0; index < 5_100; index++) fs.writeFileSync(join(many, `f${index}`), "");
    const started = Date.now();
    const files = await listBotOutputs(home);
    expect(files.length).toBeLessThanOrEqual(200);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

describe.skipIf(process.platform === "win32")("bot memory history", () => {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: home, encoding: "utf8" }).trim();

  beforeEach(async () => {
    await writeBotHome(home, input, { starterSkillsDir: starterDir });
    execFileSync("git", ["init", "-q"], { cwd: home });
  });

  it("snapshot commits only when MEMORY.md changed", async () => {
    await snapshotBotMemory(home);
    await snapshotBotMemory(home);
    expect(git("rev-list", "--count", "HEAD")).toBe("1");
    expect(git("log", "-1", "--format=%s")).toMatch(/^memory: \d{4}-\d{2}-\d{2}T/);
    expect(git("log", "-1", "--format=%an <%ae>")).toBe("DJL <bots@djl.local>");
    // Only MEMORY.md is committed; the other files stay untracked.
    expect(git("ls-files")).toBe("MEMORY.md");
    await writeBotMemory(home, "2026-12-01: likes tea\n");
    await snapshotBotMemory(home);
    expect(git("rev-list", "--count", "HEAD")).toBe("2");
  });

  it("history lists versions newest first with line counts", async () => {
    await snapshotBotMemory(home);
    await writeBotMemory(home, `${BOT_MEMORY_SEED}a\nb\n`);
    await writeBotMemory(home, `${BOT_MEMORY_SEED}a\n`);
    const entries = await listBotMemoryHistory(home);
    expect(entries.map(({ added, removed }) => ({ added, removed }))).toEqual([
      { added: 0, removed: 1 },
      { added: 2, removed: 0 },
      { added: 3, removed: 0 },
    ]);
    expect(entries[0]?.ref).toMatch(/^[0-9a-f]{40}$/);
    expect(new Date(entries[0]!.at).toISOString()).toBe(entries[0]?.at);
    expect(await listBotMemoryHistory(home, 2)).toHaveLength(2);
  });

  it("restore writes the old version and adds a new history entry", async () => {
    await writeBotMemory(home, "first\n");
    await writeBotMemory(home, "second\n");
    // Newest first: "second", "first", then the seed saved before the first write.
    const before = await listBotMemoryHistory(home);
    expect(before).toHaveLength(3);
    const firstRef = before[1]!.ref;
    const text = await restoreBotMemory(home, firstRef);
    expect(text).toBe("first\n");
    expect(read("MEMORY.md")).toBe("first\n");
    const after = await listBotMemoryHistory(home);
    expect(after).toHaveLength(before.length + 1);
    expect(after[0]).toMatchObject({ added: 1, removed: 1 });
    await expect(restoreBotMemory(home, "HEAD~1")).rejects.toThrow();
  });
});
