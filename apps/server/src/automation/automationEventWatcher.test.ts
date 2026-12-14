import type { AutomationDefinition, AutomationEvent, AutomationId } from "@djl/contracts";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AutomationEventWatcher,
  GITHUB_POLL_MS,
  githubItems,
  isWatchableFileName,
  resolveWatchedFolder,
} from "./automationEventWatcher";

const routine = (id: string, event: AutomationEvent) =>
  ({ id: id as AutomationId, schedule: { type: "event", event } }) as AutomationDefinition;

const until = async (check: () => boolean, timeoutMs = 6_000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

describe("file names and folders", () => {
  it("skips partial downloads and hidden or temporary files", () => {
    expect(isWatchableFileName("invoice.pdf")).toBe(true);
    expect(isWatchableFileName(".DS_Store")).toBe(false);
    expect(isWatchableFileName("~$report.docx")).toBe(false);
    expect(isWatchableFileName("movie.mp4.crdownload")).toBe(false);
    expect(isWatchableFileName("data.part")).toBe(false);
  });

  it("expands ~ and refuses a relative path", () => {
    expect(resolveWatchedFolder("~/Downloads")).toBe(path.join(homedir(), "Downloads"));
    expect(resolveWatchedFolder("/tmp/in")).toBe("/tmp/in");
    expect(resolveWatchedFolder("Downloads")).toBeNull();
  });
});

describe("githubItems", () => {
  it("keeps issues that are not pull requests", () => {
    const items = githubItems({ source: "github", repo: "acme/site", on: "issue-opened" }, [
      { number: 7, title: "Broken  link", html_url: "https://github.com/acme/site/issues/7" },
      { number: 6, title: "A PR", pull_request: {}, html_url: "u" },
    ]);
    expect(items).toEqual([
      {
        key: "7",
        text: "New issue #7 in acme/site: Broken link\nhttps://github.com/acme/site/issues/7",
      },
    ]);
  });

  it("keeps only merged pull requests and reads failed runs", () => {
    expect(
      githubItems({ source: "github", repo: "acme/site", on: "pr-merged" }, [
        { number: 3, title: "Ship", merged_at: "2026-12-13T09:00:00Z", html_url: "u3" },
        { number: 2, title: "Closed", merged_at: null, html_url: "u2" },
      ]).map((item) => item.key),
    ).toEqual(["3"]);
    expect(
      githubItems(
        { source: "github", repo: "acme/site", on: "check-failed" },
        {
          workflow_runs: [
            { id: 99, name: "CI", head_branch: "main", display_title: "Fix", html_url: "u" },
          ],
        },
      )[0]?.text,
    ).toBe('Check failed in acme/site: CI on main, "Fix"\nu');
  });
});

describe("AutomationEventWatcher", () => {
  let folder: string | null = null;
  let watcher: AutomationEventWatcher | null = null;
  afterEach(async () => {
    watcher?.stop();
    vi.useRealTimers();
    if (folder) await rm(folder, { recursive: true, force: true });
    folder = null;
  });

  it("runs a folder routine for a new file, not for the files already there", async () => {
    folder = await mkdtemp(path.join(tmpdir(), "djl-event-"));
    await writeFile(path.join(folder, "old.txt"), "old");
    const fired: string[] = [];
    watcher = new AutomationEventWatcher({
      listEventRoutines: async () => [routine("a1", { source: "folder", path: folder! })],
      fire: async (_id, text) => void fired.push(text),
    });
    await watcher.reconcile();
    // Let the first look learn what is already there and the watch start.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await writeFile(path.join(folder, "new.pdf"), "new");
    await until(() => fired.length > 0);
    expect(fired).toHaveLength(1);
    expect(fired[0]).toContain("new.pdf");
    expect(fired[0]).not.toContain("old.txt");
  });

  it("runs a GitHub routine only for what is new after its first look", async () => {
    vi.useFakeTimers();
    const answers = [
      [{ number: 2, title: "Two", html_url: "u2" }],
      [
        { number: 3, title: "Three", html_url: "u3" },
        { number: 2, title: "Two", html_url: "u2" },
      ],
    ];
    const fired: string[] = [];
    watcher = new AutomationEventWatcher({
      listEventRoutines: async () => [
        routine("g1", { source: "github", repo: "acme/site", on: "pr-opened" }),
      ],
      fire: async (_id, text) => void fired.push(text),
      gh: async () => JSON.stringify(answers.shift() ?? []),
    });
    await watcher.reconcile();
    await vi.advanceTimersByTimeAsync(0);
    expect(fired).toEqual([]);
    await vi.advanceTimersByTimeAsync(GITHUB_POLL_MS);
    expect(fired).toEqual(["New pull request #3 in acme/site: Three\nu3"]);
  });

  it("keeps an event whose run can't start yet and sends it on the retry", async () => {
    vi.useFakeTimers();
    const answers = [[], [{ number: 5, title: "Five", html_url: "u5" }]];
    let busy = true;
    const fired: string[] = [];
    watcher = new AutomationEventWatcher({
      listEventRoutines: async () => [
        routine("g2", { source: "github", repo: "acme/site", on: "issue-opened" }),
      ],
      fire: async (_id, text) => {
        if (busy) throw new Error("This thread already has a run in progress.");
        fired.push(text);
      },
      gh: async () => JSON.stringify(answers.shift() ?? []),
    });
    await watcher.reconcile();
    await vi.advanceTimersByTimeAsync(GITHUB_POLL_MS);
    expect(fired).toEqual([]);
    busy = false;
    await watcher.retryWaiting();
    expect(fired).toEqual(["New issue #5 in acme/site: Five\nu5"]);
  });

  it("stops watching a routine that is no longer listed", async () => {
    vi.useFakeTimers();
    let listed = true;
    const gh = vi.fn(async () => "[]");
    watcher = new AutomationEventWatcher({
      listEventRoutines: async () =>
        listed ? [routine("g3", { source: "github", repo: "acme/site", on: "pr-merged" })] : [],
      fire: async () => undefined,
      gh,
    });
    await watcher.reconcile();
    await vi.advanceTimersByTimeAsync(0);
    expect(gh).toHaveBeenCalledTimes(1);
    listed = false;
    await watcher.reconcile();
    await vi.advanceTimersByTimeAsync(GITHUB_POLL_MS * 2);
    expect(gh).toHaveBeenCalledTimes(1);
  });
});
