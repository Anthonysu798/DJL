import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { type HistoryWatcher, watchHistoryFolders } from "./historyWatcher";

let root: string | null = null;
let watcher: HistoryWatcher | null = null;
afterEach(async () => {
  watcher?.close();
  watcher = null;
  if (root) await rm(root, { recursive: true, force: true });
  root = null;
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const OWN = "11111111-2222-4333-8444-555555555555";
const OTHER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("watchHistoryFolders", () => {
  it("syncs once after a burst of writes from another app, deep in the folder", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-history-watch-"));
    const bucket = path.join(root, "projects", "-work-app");
    await mkdir(bucket, { recursive: true });
    let runs = 0;
    watcher = await watchHistoryFolders({
      folders: [
        { path: path.join(root, "projects"), recursive: true },
        { path: path.join(root, "missing"), recursive: true },
      ],
      onChange: async () => {
        runs += 1;
      },
      isOwnSession: (id) => id === OWN,
      settleMs: 150,
      maxWaitMs: 1000,
    });
    for (let index = 0; index < 5; index += 1) {
      await writeFile(path.join(bucket, `${OTHER}.jsonl`), `{"line":${index}}\n`, { flag: "a" });
      await wait(20);
    }
    await wait(600);
    expect(runs).toBe(1);
  });

  it("ignores writes to DJL's own sessions", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-history-watch-"));
    const bucket = path.join(root, "projects", "-work-app");
    await mkdir(bucket, { recursive: true });
    // macOS reports changes from just before a watch starts: let the folders' own creation pass.
    await wait(400);
    let runs = 0;
    watcher = await watchHistoryFolders({
      folders: [{ path: path.join(root, "projects"), recursive: true }],
      onChange: async () => {
        runs += 1;
      },
      isOwnSession: (id) => id === OWN,
      settleMs: 100,
    });
    await writeFile(path.join(bucket, `${OWN}.jsonl`), "{}\n");
    await wait(500);
    expect(runs).toBe(0);
  });

  it("keeps syncing during a long run of writes, and never runs two syncs at once", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-history-watch-"));
    const folder = path.join(root, "sessions");
    await mkdir(folder, { recursive: true });
    let runs = 0;
    let running = 0;
    let overlapped = false;
    watcher = await watchHistoryFolders({
      folders: [{ path: folder, recursive: true }],
      onChange: async () => {
        running += 1;
        if (running > 1) overlapped = true;
        runs += 1;
        await wait(80);
        running -= 1;
      },
      isOwnSession: () => false,
      settleMs: 200,
      maxWaitMs: 300,
    });
    // Writes every 50 ms for 1.2 s: the settle never comes, the maximum wait does.
    for (let index = 0; index < 24; index += 1) {
      await writeFile(path.join(folder, "rollout.jsonl"), `${index}\n`, { flag: "a" });
      await wait(50);
    }
    await wait(500);
    expect(runs).toBeGreaterThanOrEqual(3);
    expect(overlapped).toBe(false);
  });
});
