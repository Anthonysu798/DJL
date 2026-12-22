// FILE: CheckpointStore.reuse.test.ts
// Purpose: Verifies, with real Git, that captures reuse the previous capture's index (so Git
//          doesn't read every file again) and still record exactly what a fresh index would.
// Layer: Checkpointing tests.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { CheckpointRef } from "@djl/contracts";
import { Effect, Layer, ManagedRuntime } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GitCommandError } from "../../git/Errors.ts";
import { type ExecuteGitInput, GitCore, type GitCoreShape } from "../../git/Services/GitCore.ts";
import { CheckpointStore } from "../Services/CheckpointStore.ts";
import { CheckpointStoreLive } from "./CheckpointStore.ts";

describe("CheckpointStoreLive index reuse", () => {
  let repo: string;
  let runtime: ManagedRuntime.ManagedRuntime<CheckpointStore, unknown>;
  let commands: string[];
  let captures = 0;

  const git = (args: readonly string[], env?: NodeJS.ProcessEnv) =>
    execFileSync("git", [...args], {
      cwd: repo,
      env: { ...process.env, ...env },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  const execute = (input: ExecuteGitInput) =>
    Effect.suspend(() => {
      commands.push(input.args.join(" "));
      try {
        const stdout = execFileSync("git", [...input.args], {
          cwd: input.cwd,
          env: { ...process.env, ...input.env },
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
        return Effect.succeed({ code: 0, stdout, stderr: "" });
      } catch (error) {
        const failed = error as { status?: number; stderr?: string };
        if (input.allowNonZeroExit)
          return Effect.succeed({ code: failed.status ?? 1, stdout: "", stderr: "" });
        return Effect.fail(
          new GitCommandError({
            operation: input.operation,
            command: input.args.join(" "),
            cwd: input.cwd,
            detail: failed.stderr ?? "failed",
          }),
        );
      }
    });

  /** Captures, and checks the tree against one built from an empty index. */
  const captureAndCompare = async (cwd = repo) => {
    commands = [];
    const ref = `refs/djl-checkpoints/test/${++captures}`;
    await runtime.runPromise(
      Effect.gen(function* () {
        const store = yield* CheckpointStore;
        yield* store.captureCheckpoint({ cwd, checkpointRef: CheckpointRef.makeUnsafe(ref) });
      }),
    );
    const env = { GIT_INDEX_FILE: join(repo, ".git", `fresh-${captures}`) };
    git(["read-tree", "HEAD"], env);
    execFileSync("git", ["add", "-A", "--", "."], { cwd, env: { ...process.env, ...env } });
    expect(git(["ls-tree", "-r", ref])).toBe(
      git(["ls-tree", "-r", git(["write-tree"], env).trim()]),
    );
    return { files: git(["ls-tree", "-r", "--name-only", ref]).trim().split("\n") };
  };
  const startedBlank = () => commands.includes("read-tree HEAD");

  beforeEach(async () => {
    repo = await realpath(await mkdtemp(join(tmpdir(), "djl-checkpoint-reuse-")));
    commands = [];
    git(["init", "--quiet"]);
    git(["config", "user.name", "t"]);
    git(["config", "user.email", "t@example.com"]);
    await writeFile(join(repo, "tracked.txt"), "one\n");
    await writeFile(join(repo, "other.txt"), "other\n");
    git(["add", "-A"]);
    git(["commit", "--quiet", "-m", "first"]);
    await writeFile(join(repo, "untracked.txt"), "loose\n");
    runtime = ManagedRuntime.make(
      CheckpointStoreLive.pipe(
        Layer.provide(Layer.succeed(GitCore, { execute } as unknown as GitCoreShape)),
        Layer.provide(NodeServices.layer),
      ),
    );
  });

  afterEach(async () => {
    await runtime.dispose();
    await rm(repo, { recursive: true, force: true });
  });

  it("starts from what Git already knows, on the first capture and after", async () => {
    const before = git(["status", "--porcelain"]);
    expect((await captureAndCompare()).files).toContain("untracked.txt");
    expect(startedBlank()).toBe(false);
    await captureAndCompare();
    expect(startedBlank()).toBe(false);
    // The user's own staging area is left as it was.
    expect(git(["status", "--porcelain"])).toBe(before);
  });

  it("records edits, new files, deletions and a branch switch", async () => {
    await captureAndCompare();
    await writeFile(join(repo, "tracked.txt"), "two\n");
    await writeFile(join(repo, "untracked.txt"), "tight\n");
    await writeFile(join(repo, "new.txt"), "new\n");
    await rm(join(repo, "other.txt"));
    expect((await captureAndCompare()).files).toEqual(["new.txt", "tracked.txt", "untracked.txt"]);
    git(["checkout", "--quiet", "-b", "side"]);
    git(["add", "-A"]);
    git(["commit", "--quiet", "-m", "side"]);
    await captureAndCompare();
    git(["checkout", "--quiet", "-"]);
    await captureAndCompare();
  });

  it("notices a same-size edit made within the same second", async () => {
    const file = join(repo, "untracked.txt");
    for (let round = 0; round < 4; round++) {
      await writeFile(file, `aaaa${round}\n`);
      await captureAndCompare();
      const { atime, mtime } = await stat(file);
      await writeFile(file, `bbbb${round}\n`);
      await utimes(file, atime, mtime);
      await captureAndCompare();
    }
  });

  it("leaves out a file that became ignored since the last capture", async () => {
    await captureAndCompare();
    await writeFile(join(repo, ".gitignore"), "untracked.txt\n");
    expect((await captureAndCompare()).files).not.toContain("untracked.txt");
    await captureAndCompare();
    expect(startedBlank()).toBe(false);
  });

  it("keeps a committed file that is ignored and was removed from the staging area", async () => {
    await writeFile(join(repo, ".gitignore"), "tracked.txt\n");
    git(["rm", "--quiet", "--cached", "tracked.txt"]);
    expect((await captureAndCompare()).files).toContain("tracked.txt");
  });

  it("records changes to a file Git was told to assume unchanged", async () => {
    git(["update-index", "--assume-unchanged", "tracked.txt"]);
    await writeFile(join(repo, "tracked.txt"), "changed\n");
    await captureAndCompare();
  });

  it("captures from a subfolder without the rest of the project's changes", async () => {
    await mkdir(join(repo, "sub"));
    await writeFile(join(repo, "sub", "inner.txt"), "inner\n");
    await captureAndCompare();
    const { files } = await captureAndCompare(join(repo, "sub"));
    expect(files).toEqual(["other.txt", "sub/inner.txt", "tracked.txt"]);
  });

  it("recovers when the remembered index is damaged or its objects are gone", async () => {
    await captureAndCompare();
    const remembered = join(repo, ".git", "djl-checkpoint-index");
    expect(existsSync(remembered)).toBe(true);
    await writeFile(remembered, "not an index");
    await captureAndCompare();
    const blob = git(["hash-object", "untracked.txt"]).trim();
    await rm(join(repo, ".git", "objects", blob.slice(0, 2), blob.slice(2)), { force: true });
    await captureAndCompare();
  });
});
