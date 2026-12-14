// FILE: automationEventWatcher.ts
// Purpose: Starts event routines when their event happens: a new file in a watched folder, or
//          something new in a GitHub repository (a new issue, an opened or merged pull request,
//          a failed check run), read with the person's own `gh` sign-in.
// Layer: Server automation helper
//
// The first look at a folder or repository only learns what is already there; a routine runs
// for what arrives after that. Nothing is remembered across restarts, so events that happen
// while DJL is closed are not replayed. A run that can't start yet (the routine is still busy)
// keeps its event and tries again on the next tick, with any later events added to it.

import type { AutomationDefinition, AutomationEvent, AutomationId } from "@djl/contracts";
import { execFile } from "node:child_process";
import { type FSWatcher, watch } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

/** How often GitHub is asked for news, and how often waiting events retry. */
export const GITHUB_POLL_MS = 120_000;
export const RETRY_MS = 30_000;
const FOLDER_SETTLE_MS = 1_500;
const SEEN_LIMIT = 500;
const EVENT_TEXT_MAX = 6_000;

export interface AutomationEventWatcherDeps {
  /** The routines that should be watched right now (enabled, not archived). */
  readonly listEventRoutines: () => Promise<readonly AutomationDefinition[]>;
  /** Starts a run with the event's details as outside input; throws when it can't start. */
  readonly fire: (automationId: AutomationId, text: string) => Promise<void>;
  /** Runs `gh` with these arguments and returns its stdout. */
  readonly gh?: (args: readonly string[]) => Promise<string>;
  readonly log?: (message: string, detail?: Record<string, unknown>) => void;
}

// Partial downloads and editor or system leftovers are not new files yet.
const IGNORED_FILE = /^(\.|~\$)|\.(crdownload|part|partial|download|tmp|swp)$/i;

export function isWatchableFileName(name: string): boolean {
  return !IGNORED_FILE.test(name);
}

/** A folder path as the person wrote it, with "~" expanded; null when it isn't absolute. */
export function resolveWatchedFolder(raw: string): string | null {
  const expanded = raw === "~" || raw.startsWith("~/") ? path.join(homedir(), raw.slice(1)) : raw;
  return path.isAbsolute(expanded) ? path.normalize(expanded) : null;
}

interface GithubItem {
  readonly key: string;
  readonly text: string;
}

const GITHUB_ENDPOINT: Record<
  Extract<AutomationEvent, { source: "github" }>["on"],
  (repo: string) => string
> = {
  "issue-opened": (repo) =>
    `repos/${repo}/issues?state=open&sort=created&direction=desc&per_page=20`,
  "pr-opened": (repo) => `repos/${repo}/pulls?state=open&sort=created&direction=desc&per_page=20`,
  "pr-merged": (repo) => `repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=20`,
  "check-failed": (repo) => `repos/${repo}/actions/runs?status=failure&per_page=20`,
};

const text = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

/** The items in a GitHub answer that count as this event, newest first, each with its text. */
export function githubItems(
  event: Extract<AutomationEvent, { source: "github" }>,
  body: unknown,
): GithubItem[] {
  const rows: unknown[] =
    event.on === "check-failed"
      ? ((body as { workflow_runs?: unknown[] } | null)?.workflow_runs ?? [])
      : Array.isArray(body)
        ? body
        : [];
  const items: GithubItem[] = [];
  for (const raw of rows) {
    if (typeof raw !== "object" || raw === null) continue;
    const row = raw as Record<string, unknown>;
    const url = text(row.html_url);
    switch (event.on) {
      case "issue-opened":
        // The issues list also returns pull requests; they have their own event.
        if (row.pull_request !== undefined) continue;
        items.push({
          key: String(row.number),
          text: `New issue #${String(row.number)} in ${event.repo}: ${text(row.title)}\n${url}`,
        });
        break;
      case "pr-opened":
        items.push({
          key: String(row.number),
          text: `New pull request #${String(row.number)} in ${event.repo}: ${text(row.title)}\n${url}`,
        });
        break;
      case "pr-merged":
        if (!row.merged_at) continue;
        items.push({
          key: String(row.number),
          text: `Pull request #${String(row.number)} merged in ${event.repo}: ${text(row.title)}\n${url}`,
        });
        break;
      case "check-failed":
        items.push({
          key: String(row.id),
          text: `Check failed in ${event.repo}: ${text(row.name)} on ${text(row.head_branch)}, "${text(row.display_title)}"\n${url}`,
        });
        break;
    }
  }
  return items;
}

/** Keeps the most recent keys only, so a busy repository can't grow the set without end. */
function remember(seen: Set<string>, keys: Iterable<string>): void {
  for (const key of keys) seen.add(key);
  while (seen.size > SEEN_LIMIT) {
    const oldest = seen.values().next().value;
    if (oldest === undefined) break;
    seen.delete(oldest);
  }
}

function defaultGh(args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("gh", [...args], { timeout: 20_000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) =>
      error ? reject(error) : resolve(stdout),
    );
  });
}

interface Watch {
  /** Changes when the routine's event changes, so the watch is rebuilt. */
  readonly signature: string;
  close(): void;
}

export class AutomationEventWatcher {
  private readonly watches = new Map<AutomationId, Watch>();
  /** Events that could not start a run yet, per routine. */
  private readonly waiting = new Map<AutomationId, string[]>();
  private readonly gh: (args: readonly string[]) => Promise<string>;
  private stopped = false;

  constructor(private readonly deps: AutomationEventWatcherDeps) {
    this.gh = deps.gh ?? defaultGh;
  }

  /** Brings the watches in line with the routines: new ones start, gone or changed ones stop. */
  async reconcile(): Promise<void> {
    if (this.stopped) return;
    const routines = await this.deps.listEventRoutines();
    const wanted = new Map<AutomationId, AutomationEvent>();
    for (const routine of routines) {
      if (routine.schedule.type === "event") wanted.set(routine.id, routine.schedule.event);
    }
    for (const [id, existing] of this.watches) {
      const event = wanted.get(id);
      if (!event || JSON.stringify(event) !== existing.signature) {
        existing.close();
        this.watches.delete(id);
        this.waiting.delete(id);
      }
    }
    for (const [id, event] of wanted) {
      if (this.watches.has(id)) continue;
      const watch =
        event.source === "folder" ? this.watchFolder(id, event) : this.watchGithub(id, event);
      if (watch) this.watches.set(id, watch);
    }
  }

  /** Retries events whose run could not start before. */
  async retryWaiting(): Promise<void> {
    // A copy: a failed delivery puts its routine back, which must not loop this pass.
    for (const id of Array.from(this.waiting.keys())) await this.deliver(id, []);
  }

  stop(): void {
    this.stopped = true;
    for (const watch of this.watches.values()) watch.close();
    this.watches.clear();
    this.waiting.clear();
  }

  private log(message: string, detail?: Record<string, unknown>) {
    this.deps.log?.(message, detail);
  }

  /** Starts one run for everything that is waiting plus `texts`; keeps it all if that fails. */
  private async deliver(id: AutomationId, texts: readonly string[]): Promise<void> {
    const pending = [...(this.waiting.get(id) ?? []), ...texts];
    if (pending.length === 0 || this.stopped) return;
    this.waiting.delete(id);
    const joined = pending.join("\n\n");
    const body =
      joined.length > EVENT_TEXT_MAX ? `${joined.slice(0, EVENT_TEXT_MAX)}\n(and more)` : joined;
    try {
      await this.deps.fire(id, body);
    } catch (cause) {
      // Still watched: try again later. A routine that was turned off or deleted drops it.
      if (this.watches.has(id)) this.waiting.set(id, pending);
      this.log("event routine could not start yet", { automationId: id, cause: String(cause) });
    }
  }

  private watchFolder(
    id: AutomationId,
    event: Extract<AutomationEvent, { source: "folder" }>,
  ): Watch | null {
    const folder = resolveWatchedFolder(event.path);
    if (!folder) {
      this.log("event routine folder is not an absolute path", { automationId: id });
      return null;
    }
    const seen = new Set<string>();
    let watcher: FSWatcher | null = null;
    let settle: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const scan = async (announce: boolean) => {
      let names: string[];
      try {
        names = (await readdir(folder)).filter(isWatchableFileName);
      } catch {
        return;
      }
      const fresh: string[] = [];
      for (const name of names) {
        if (seen.has(name)) continue;
        // Only files: a new subfolder is not a file that arrived.
        const isFile = await stat(path.join(folder, name)).then(
          (info) => info.isFile(),
          () => false,
        );
        if (!isFile) continue;
        fresh.push(name);
      }
      remember(seen, fresh);
      if (announce && fresh.length > 0 && !closed) {
        const list = fresh.map((name) => `- ${path.join(folder, name)}`).join("\n");
        await this.deliver(id, [`New file${fresh.length > 1 ? "s" : ""} in ${folder}:\n${list}`]);
      }
    };

    void scan(false).then(() => {
      if (closed) return;
      try {
        watcher = watch(folder, { persistent: false }, () => {
          // Files arrive in bursts (and downloads in pieces): wait for the folder to settle.
          if (settle) clearTimeout(settle);
          settle = setTimeout(() => void scan(true), FOLDER_SETTLE_MS);
        });
        watcher.on("error", () => undefined);
      } catch (cause) {
        this.log("event routine folder can't be watched", {
          automationId: id,
          cause: String(cause),
        });
      }
    });

    return {
      signature: JSON.stringify(event),
      close: () => {
        closed = true;
        if (settle) clearTimeout(settle);
        watcher?.close();
      },
    };
  }

  private watchGithub(
    id: AutomationId,
    event: Extract<AutomationEvent, { source: "github" }>,
  ): Watch {
    const seen = new Set<string>();
    let learned = false;
    let closed = false;
    let warned = false;

    const poll = async () => {
      if (closed) return;
      let body: unknown;
      try {
        body = JSON.parse(
          await this.gh(["api", "-X", "GET", GITHUB_ENDPOINT[event.on](event.repo)]),
        );
        warned = false;
      } catch (cause) {
        // Not signed in to gh, no access, or offline: say so once, keep trying.
        if (!warned) {
          warned = true;
          this.log("event routine can't read GitHub", { automationId: id, cause: String(cause) });
        }
        return;
      }
      const items = githubItems(event, body);
      const fresh = learned ? items.filter((item) => !seen.has(item.key)) : [];
      remember(
        seen,
        items.map((item) => item.key),
      );
      learned = true;
      // Oldest first, so the run reads them in the order they happened.
      if (fresh.length > 0)
        await this.deliver(
          id,
          fresh.toReversed().map((item) => item.text),
        );
    };

    void poll();
    const timer = setInterval(() => void poll(), GITHUB_POLL_MS);
    timer.unref?.();
    return {
      signature: JSON.stringify(event),
      close: () => {
        closed = true;
        clearInterval(timer);
      },
    };
  }
}
