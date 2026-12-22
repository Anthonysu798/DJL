// FILE: historyWatcher.ts
// Purpose: Notices when another app writes a chat (a new Codex or Claude Code session, a turn
//          added to one) and asks for a sync moments later, so the chat shows up in DJL while
//          the CLI is still going instead of at the next periodic check.
// Layer: Server history import

import { type FSWatcher, watch } from "node:fs";
import { stat } from "node:fs/promises";

export interface WatchedFolder {
  readonly path: string;
  /** Watch everything below it (session folders by date, per-project buckets). */
  readonly recursive: boolean;
}

/** A sync this long after the last write, so a burst of writes asks for one sync. */
export const HISTORY_SETTLE_MS = 800;
/** While writes keep coming (a long answer streaming), still sync at least this often. */
export const HISTORY_MAX_WAIT_MS = 3000;

/**
 * A sync reads every changed chat file from its start, and a busy one can be hundreds of
 * megabytes. After a sync that took this long, the next waits ten times as long as it took.
 */
const HISTORY_SLOW_SYNC_MS = 500;
const HISTORY_MAX_REST_MS = 60_000;

const SESSION_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export interface HistoryWatcher {
  close(): void;
}

/**
 * Watches `folders` (those that exist) and calls `onChange` once writes settle. A write to a
 * file named after one of `isOwnSession`'s sessions (DJL's own chats) is ignored. `onChange`
 * never runs twice at once: writes during a run ask for exactly one more run after it.
 */
export async function watchHistoryFolders(input: {
  readonly folders: readonly WatchedFolder[];
  readonly onChange: () => Promise<void>;
  readonly isOwnSession: (sessionId: string) => boolean;
  readonly settleMs?: number;
  readonly maxWaitMs?: number;
}): Promise<HistoryWatcher> {
  const settleMs = input.settleMs ?? HISTORY_SETTLE_MS;
  const maxWaitMs = input.maxWaitMs ?? HISTORY_MAX_WAIT_MS;
  const watchers: FSWatcher[] = [];
  let settle: ReturnType<typeof setTimeout> | null = null;
  let firstPendingAt: number | null = null;
  let restUntil = 0;
  let running = false;
  let rerun = false;
  let closed = false;

  const run = async () => {
    settle = null;
    firstPendingAt = null;
    if (closed) return;
    if (running) {
      rerun = true;
      return;
    }
    running = true;
    const startedAt = Date.now();
    try {
      await input.onChange();
    } catch {
      // The next write, or the periodic check, tries again.
    } finally {
      running = false;
      const took = Date.now() - startedAt;
      if (took >= HISTORY_SLOW_SYNC_MS)
        restUntil = Date.now() + Math.min(took * 10, HISTORY_MAX_REST_MS);
    }
    if (rerun && !closed) {
      rerun = false;
      schedule();
    }
  };

  const schedule = () => {
    if (closed) return;
    const now = Date.now();
    firstPendingAt ??= now;
    if (settle) clearTimeout(settle);
    const wait = Math.max(0, restUntil - now, Math.min(settleMs, firstPendingAt + maxWaitMs - now));
    settle = setTimeout(() => void run(), wait);
  };

  const onEvent = (_event: string, fileName: string | Buffer | null) => {
    const name = typeof fileName === "string" ? fileName : (fileName?.toString() ?? "");
    const ids = name.match(SESSION_ID);
    if (ids && ids.some((id) => input.isOwnSession(id.toLowerCase()))) return;
    schedule();
  };

  for (const folder of input.folders) {
    if (!(await stat(folder.path).catch(() => null))?.isDirectory()) continue;
    try {
      const watcher = watch(folder.path, { persistent: false, recursive: folder.recursive });
      watcher.on("change", onEvent);
      // A folder that goes away (or a watch the system revokes) just stops reporting.
      watcher.on("error", () => watcher.close());
      watchers.push(watcher);
    } catch {
      // Watching is a speed-up: the periodic check still finds the chat.
    }
  }

  return {
    close() {
      closed = true;
      if (settle) clearTimeout(settle);
      for (const watcher of watchers) watcher.close();
    },
  };
}
