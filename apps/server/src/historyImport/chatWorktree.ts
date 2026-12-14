// FILE: chatWorktree.ts
// Purpose: Tells whether a past chat ran inside a git worktree, and if so which repository it
//          belongs to and which branch it was on, so the chat is filed under that repository's
//          project as a worktree thread and keeps running in the worktree.
// Layer: Server history import

import { readFile, stat } from "node:fs/promises";
import path from "node:path";

export interface ChatWorktree {
  /** The worktree's own folder (the one holding the `.git` pointer file). */
  readonly worktreePath: string;
  /** The main repository the worktree was made from. */
  readonly repoRoot: string;
  /** The checked-out branch, or null when detached. */
  readonly branch: string | null;
}

/**
 * Walks up from `cwd` to the nearest `.git`. A `.git` file whose `gitdir:` points into
 * `<repo>/.git/worktrees/<name>` marks a worktree; a `.git` folder, a missing folder or no
 * `.git` at all means the chat did not run in a worktree.
 */
export async function findChatWorktree(cwd: string): Promise<ChatWorktree | null> {
  let current = path.resolve(cwd);
  while (true) {
    const pointer = await readFile(path.join(current, ".git"), "utf8").catch(
      (error: NodeJS.ErrnoException) => (error.code === "EISDIR" ? "" : null),
    );
    // A `.git` folder: an ordinary repository, so not a worktree.
    if (pointer === "") return null;
    if (pointer !== null) {
      const gitDirValue = /^gitdir:\s*(.+)$/im.exec(pointer)?.[1]?.trim();
      if (!gitDirValue) return null;
      const gitDir = path.resolve(current, gitDirValue);
      const marker = `${path.sep}.git${path.sep}worktrees${path.sep}`;
      const markerIndex = gitDir.lastIndexOf(marker);
      if (markerIndex < 0) return null;
      const head = await readFile(path.join(gitDir, "HEAD"), "utf8").catch(() => "");
      const branch = /^ref:\s*refs\/heads\/(.+)$/m.exec(head)?.[1]?.trim() ?? null;
      return { worktreePath: current, repoRoot: gitDir.slice(0, markerIndex), branch };
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

// Where tools keep worktrees: inside the repository (`<repo>/.claude/worktrees/<name>`), or
// elsewhere with the repository's name in the path (Codex, Orca).
const IN_REPO_WORKTREE =
  /^(.+?)[\\/]\.(?:claude|codex|cursor|djl|worktrees)[\\/]worktrees[\\/][^\\/]+/;
const CODEX_WORKTREE = /^.*[\\/]\.codex[\\/]worktrees[\\/][^\\/]+[\\/]([^\\/]+)/;
const ORCA_WORKTREE = /^.*[\\/]orca[\\/]workspaces[\\/]([^\\/]+)[\\/][^\\/]+/;

/**
 * For a chat whose worktree folder was deleted: the worktree's own folder and the repository it
 * came from, read from the path of a worktree kept inside the repository, or, for one kept
 * elsewhere, the one project whose folder has the repository's name. Null when the folder still
 * exists or the repository cannot be told.
 */
export async function findDeletedWorktree(
  cwd: string,
  projectRoots: readonly string[],
): Promise<{ readonly worktreePath: string; readonly repoRoot: string } | null> {
  const resolved = path.resolve(cwd);
  if (await stat(resolved).catch(() => null)) return null;
  const inRepo = IN_REPO_WORKTREE.exec(resolved);
  // Only a real repository counts: `~/.codex/worktrees/…` looks the same and is Codex's own.
  if (inRepo && (await stat(path.join(inRepo[1]!, ".git")).catch(() => null))) {
    return { worktreePath: inRepo[0], repoRoot: inRepo[1]! };
  }
  const elsewhere = CODEX_WORKTREE.exec(resolved) ?? ORCA_WORKTREE.exec(resolved);
  if (!elsewhere) return null;
  const matches = projectRoots.filter((root) => path.basename(root) === elsewhere[1]);
  return matches.length === 1 ? { worktreePath: elsewhere[0], repoRoot: matches[0]! } : null;
}
