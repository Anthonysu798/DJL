import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MachineJobs, MachineJobServerGoneError, type MachineJobsRemote } from "./machineJobs";

const dirs: string[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function jobsFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-machine-jobs-"));
  dirs.push(dir);
  return path.join(dir, "machines", "jobs.json");
}

/** A server whose jobs finish when the test says so. */
function fakeRemote() {
  const results = new Map<string, string>();
  const started: Array<{ jobId: string; stdinText: string | undefined }> = [];
  const cleaned: string[] = [];
  let offline = false;
  let gone = false;
  const remote: MachineJobsRemote = {
    start: async (_serverId, jobId, _command, stdinText) => {
      started.push({ jobId, stdinText });
    },
    status: async (_serverId, jobId) => {
      if (gone) throw new MachineJobServerGoneError("gone");
      if (offline) throw new Error("unreachable");
      return results.get(jobId) ?? "DJL_JOB state=running\nDJL_JOB_OUT\nDJL_STEP packages";
    },
    cleanup: async (_serverId, jobId) => {
      cleaned.push(jobId);
    },
  };
  return {
    remote,
    started,
    cleaned,
    finish: (jobId: string, exitCode: number, out = "", err = "") =>
      results.set(
        jobId,
        `DJL_JOB state=done exit=${exitCode}\nDJL_JOB_OUT\n${out}\nDJL_JOB_ERR\n${err}`,
      ),
    lose: (jobId: string) => results.set(jobId, "DJL_JOB state=lost\nDJL_JOB_ERR\n"),
    setOffline: (value: boolean) => (offline = value),
    setGone: (value: boolean) => (gone = value),
  };
}

const startInput = {
  serverId: "server-1",
  serverName: "DJL server",
  kind: "desktop" as const,
  command: "sh -c 'true'",
};

describe("MachineJobs", () => {
  it("runs a job to its result and marks it told to the user", async () => {
    vi.useFakeTimers();
    const server = fakeRemote();
    const jobs = new MachineJobs({ file: jobsFile(), remote: server.remote, pollMs: 1000 });
    const id = await jobs.start({ ...startInput, stdinText: "pw\n" });
    expect(server.started).toEqual([{ jobId: id, stdinText: "pw\n" }]);
    const waiting = jobs.wait(id);
    await vi.advanceTimersByTimeAsync(1000);
    expect(jobs.list()[0]).toMatchObject({ state: "running", step: "packages" });

    server.finish(id, 0, "DJL_STEP done");
    await vi.advanceTimersByTimeAsync(1000);
    await expect(waiting).resolves.toEqual({ exitCode: 0, out: "DJL_STEP done", err: "" });
    expect(jobs.list()[0]).toMatchObject({
      state: "succeeded",
      step: "done",
      unattended: false,
      notified: true,
    });
    expect(server.cleaned).toEqual([id]);
    jobs.dispose();
  });

  it("returns the running job instead of starting a second one", async () => {
    const server = fakeRemote();
    const jobs = new MachineJobs({ file: jobsFile(), remote: server.remote });
    const first = await jobs.start(startInput);
    const second = await jobs.start({ ...startInput, command: "sh -c 'other'" });
    expect(second).toBe(first);
    expect(server.started).toHaveLength(1);
    // Another server or kind is its own job.
    expect(await jobs.start({ ...startInput, kind: "tools" })).not.toBe(first);
    jobs.dispose();
  });

  it("picks a running job up again after DJL restarts and leaves its result for the app", async () => {
    vi.useFakeTimers();
    const file = jobsFile();
    const server = fakeRemote();
    const before = new MachineJobs({ file, remote: server.remote, pollMs: 1000 });
    const id = await before.start(startInput);
    void before.wait(id).catch(() => undefined);
    // DJL quits mid-install.
    before.dispose();

    const after = new MachineJobs({ file, remote: server.remote, pollMs: 1000 });
    expect(after.list()).toEqual([
      expect.objectContaining({ id, state: "running", unattended: true, notified: false }),
    ]);
    server.finish(id, 68, "", "sudo refused the password.\n");
    await vi.advanceTimersByTimeAsync(0);
    expect(after.list()[0]).toMatchObject({
      state: "failed",
      exitCode: 68,
      message: "sudo refused the password.",
      notified: false,
    });

    // A caller that attaches now gets the failure, and the app still has to say it.
    await expect(after.wait(id)).rejects.toThrow("sudo refused the password.");
    expect(after.list()[0]?.notified).toBe(false);
    after.acknowledge(id);
    expect(after.list()[0]?.notified).toBe(true);
    after.dispose();

    // The acknowledgement is saved too.
    const third = new MachineJobs({ file, remote: server.remote });
    expect(third.list()[0]).toMatchObject({ notified: true, state: "failed" });
    third.dispose();
  });

  it("leaves the job running, unattended, when its caller stops waiting", async () => {
    vi.useFakeTimers();
    const server = fakeRemote();
    const jobs = new MachineJobs({ file: jobsFile(), remote: server.remote, pollMs: 1000 });
    const id = await jobs.start(startInput);
    const controller = new AbortController();
    const waiting = jobs.wait(id, { signal: controller.signal });
    controller.abort();
    await expect(waiting).rejects.toThrow("Stopped waiting");
    expect(jobs.list()[0]).toMatchObject({ state: "running", unattended: true });

    const timedOut = jobs.wait(id, { timeoutMs: 5_000 });
    const check = expect(timedOut).rejects.toThrow("still running on the server");
    await vi.advanceTimersByTimeAsync(5_000);
    await check;

    server.finish(id, 0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(jobs.list()[0]).toMatchObject({ state: "succeeded", notified: false });
    jobs.dispose();
  });

  it("keeps checking an offline server and fails jobs whose server was removed", async () => {
    vi.useFakeTimers();
    const server = fakeRemote();
    const jobs = new MachineJobs({
      file: jobsFile(),
      remote: server.remote,
      pollMs: 1000,
      maxPollMs: 4000,
    });
    await jobs.start(startInput);
    server.setOffline(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(jobs.list()[0]?.state).toBe("running");

    server.setOffline(false);
    server.setGone(true);
    await vi.advanceTimersByTimeAsync(4000);
    expect(jobs.list()[0]).toMatchObject({
      state: "failed",
      message: "The server was removed from DJL before the setup finished.",
    });
    jobs.dispose();
  });

  it("reports a lost job as one to run again", async () => {
    vi.useFakeTimers();
    const server = fakeRemote();
    const jobs = new MachineJobs({ file: jobsFile(), remote: server.remote, pollMs: 1000 });
    const id = await jobs.start(startInput);
    const waiting = jobs.wait(id);
    const check = expect(waiting).rejects.toThrow("Run it again");
    server.lose(id);
    await vi.advanceTimersByTimeAsync(1000);
    await check;
    jobs.dispose();
  });

  it("forgets a job whose start failed, and old finished jobs", async () => {
    const file = jobsFile();
    const server = fakeRemote();
    const failing: MachineJobsRemote = {
      ...server.remote,
      start: async () => {
        throw new Error("auth failed");
      },
    };
    const jobs = new MachineJobs({ file, remote: failing });
    await expect(jobs.start(startInput)).rejects.toThrow("auth failed");
    expect(jobs.list()).toEqual([]);
    jobs.dispose();

    const old = {
      id: `tools-${"b".repeat(32)}`,
      serverId: "s",
      serverName: "s",
      kind: "tools",
      startedAt: 1,
      state: "succeeded",
      finishedAt: 1,
    };
    fs.writeFileSync(file, JSON.stringify({ version: 1, jobs: [old, { id: "junk" }] }));
    const reloaded = new MachineJobs({ file, remote: server.remote });
    expect(reloaded.list()).toEqual([]);
    reloaded.dispose();
  });
});
