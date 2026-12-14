// FILE: claudeSessionFile.ts
// Purpose: Makes a Claude Code session resumable from the config folder DJL runs Claude with.
//          A chat made in the Claude Code CLI lives in ~/.claude; DJL may run Claude with an
//          account's own folder, where `--resume` would not find it and Claude would quietly start
//          an empty session. The session is copied in (the original is left as it is), and one
//          that exists nowhere is reported, so DJL starts fresh with the chat's transcript.
// Layer: Native Claude driver

import { cp, mkdir, readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

/** Claude Code's folder name for a working folder: every non-alphanumeric becomes "-". */
export function claudeProjectBucket(cwd: string): string {
  return cwd.replace(/[^a-zA-Z0-9]/g, "-");
}

async function findSessionFile(
  configDir: string,
  sessionId: string,
): Promise<{ bucketDir: string; mtimeMs: number } | null> {
  const projects = join(configDir, "projects");
  const buckets = await readdir(projects).catch(() => [] as string[]);
  let best: { bucketDir: string; mtimeMs: number } | null = null;
  for (const bucket of buckets) {
    const info = await stat(join(projects, bucket, `${sessionId}.jsonl`)).catch(() => null);
    if (info?.isFile() && (!best || info.mtimeMs > best.mtimeMs)) {
      best = { bucketDir: join(projects, bucket), mtimeMs: info.mtimeMs };
    }
  }
  return best;
}

/**
 * Where a resumed session stands in `configDir`: already there, copied in from another of
 * `searchDirs`, or missing everywhere.
 */
export async function ensureClaudeSessionAvailable(input: {
  readonly configDir: string;
  readonly cwd: string;
  readonly sessionId: string;
  readonly searchDirs: readonly string[];
}): Promise<"present" | "copied" | "missing"> {
  const expected = join(
    input.configDir,
    "projects",
    claudeProjectBucket(input.cwd),
    `${input.sessionId}.jsonl`,
  );
  if ((await stat(expected).catch(() => null))?.isFile()) return "present";
  // Anywhere else in the folder Claude runs with counts too: Claude finds its own sessions.
  if (await findSessionFile(input.configDir, input.sessionId)) return "present";
  let source: { bucketDir: string; mtimeMs: number } | null = null;
  for (const dir of new Set(input.searchDirs)) {
    if (dir === input.configDir) continue;
    const found = await findSessionFile(dir, input.sessionId);
    if (found && (!source || found.mtimeMs > source.mtimeMs)) source = found;
  }
  if (!source) return "missing";
  const targetBucket = join(input.configDir, "projects", claudeProjectBucket(input.cwd));
  // Bun's cp does not create missing parent folders the way Node's does.
  await mkdir(targetBucket, { recursive: true });
  await cp(
    join(source.bucketDir, `${input.sessionId}.jsonl`),
    join(targetBucket, `${input.sessionId}.jsonl`),
    { force: false, errorOnExist: false },
  );
  // Subagent transcripts and saved tool results sit in a folder named after the session.
  const extras = join(source.bucketDir, input.sessionId);
  if ((await stat(extras).catch(() => null))?.isDirectory()) {
    await cp(extras, join(targetBucket, input.sessionId), {
      recursive: true,
      force: false,
      errorOnExist: false,
    });
  }
  return "copied";
}

/** The folders a Claude session might be in: the main one and every account folder beside DJL's. */
export async function claudeSessionSearchDirs(input: {
  readonly configDir: string;
  readonly defaultDir: string;
}): Promise<string[]> {
  const dirs = [input.defaultDir, input.configDir];
  // Extra accounts keep their folders side by side (…/terminal-accounts/claudeAgent/<account>).
  if (input.configDir !== input.defaultDir) {
    const parent = dirname(input.configDir);
    for (const name of await readdir(parent).catch(() => [] as string[])) {
      dirs.push(join(parent, name));
    }
  }
  return dirs;
}
