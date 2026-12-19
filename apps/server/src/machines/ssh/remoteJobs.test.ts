import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { wrapScript } from "./remoteCommands";
import {
  buildJobCleanupCommand,
  buildJobStartCommand,
  buildJobStatusCommand,
  lastJobStep,
  parseJobStatus,
} from "./remoteJobs";

const isWindows = process.platform === "win32";
const JOB = `desktop-${"a".repeat(32)}`;
const homes: string[] = [];

afterEach(() => {
  for (const home of homes.splice(0)) fs.rmSync(home, { recursive: true, force: true });
});

/** Runs a `sh -c '…'` command the way sshd would: through the login shell, HOME set. */
function run(home: string, command: string, stdin = "") {
  const result = spawnSync("/bin/sh", ["-c", command], {
    input: stdin,
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: home },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function freshHome() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "djl-job-"));
  homes.push(home);
  return home;
}

async function waitFor<T>(read: () => T | null, timeoutMs = 10_000): Promise<T> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value !== null) return value;
    if (Date.now() > until) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe.skipIf(isWindows)("remote jobs", () => {
  it("runs a job after the starting session has ended and reports its result", async () => {
    const home = freshHome();
    // Reads the "sudo password" line from stdin, like the desktop install does.
    const job = wrapScript([
      'IFS= read -r PW || PW=""',
      'echo "DJL_STEP packages"',
      "sleep 1",
      'echo "got=$PW"',
      'echo "DJL_STEP done"',
      'echo "a warning" >&2',
    ]);
    const started = run(home, buildJobStartCommand({ jobId: JOB, command: job }), "s3cret-pw\n");
    expect(started.status).toBe(0);
    expect(started.stdout.trim()).toBe("DJL_JOB started");

    const dir = path.join(home, ".djl-remote", "jobs", JOB);
    // The secret is on no disk file of the job, only in the job's stdin.
    expect(fs.readFileSync(path.join(dir, "run.sh"), "utf8")).not.toContain("s3cret-pw");
    expect((fs.statSync(dir).mode & 0o777).toString(8)).toBe("700");

    const running = parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout);
    expect(running?.state).toBe("running");

    const done = await waitFor(() => {
      const status = parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout);
      return status?.state === "done" ? status : null;
    });
    expect(done).toEqual({
      state: "done",
      exitCode: 0,
      out: "DJL_STEP packages\ngot=s3cret-pw\nDJL_STEP done",
      err: "a warning\n",
    });
    expect(lastJobStep(done.out)).toBe("done");

    // Starting the same id again does not run it twice.
    expect(run(home, buildJobStartCommand({ jobId: JOB, command: job })).stdout.trim()).toBe(
      "DJL_JOB started",
    );
    expect(parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout)?.state).toBe("done");

    run(home, buildJobCleanupCommand(JOB));
    expect(fs.existsSync(dir)).toBe(false);
    expect(parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout)).toEqual({
      state: "missing",
    });
  });

  it("keeps the exit code and stderr of a failed job", async () => {
    const home = freshHome();
    const job = wrapScript(['echo "sudo refused the password." >&2', "exit 68"]);
    run(home, buildJobStartCommand({ jobId: JOB, command: job }));
    const done = await waitFor(() => {
      const status = parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout);
      return status?.state === "done" ? status : null;
    });
    expect(done).toMatchObject({ exitCode: 68, err: "sudo refused the password.\n" });
  });

  it("reports a job whose process vanished without a result as lost", () => {
    const home = freshHome();
    run(home, buildJobStartCommand({ jobId: JOB, command: wrapScript(["sleep 30"]) }));
    const dir = path.join(home, ".djl-remote", "jobs", JOB);
    const pid = Number.parseInt(fs.readFileSync(path.join(dir, "pid"), "utf8"), 10);
    // As after a reboot: the job and its children are gone, no exit file was written.
    // Stop the job first: killed after its child, it would still record that child's exit code.
    spawnSync("/bin/sh", ["-c", `kill -STOP ${pid}; pkill -9 -P ${pid}; kill -9 ${pid}`]);
    expect(parseJobStatus(run(home, buildJobStatusCommand(JOB)).stdout)?.state).toBe("lost");
  });

  it("refuses ids that could escape the jobs folder", () => {
    expect(() => buildJobStatusCommand("../../etc")).toThrow();
    expect(() => buildJobStartCommand({ jobId: "desktop-x; rm -rf ~", command: "true" })).toThrow();
  });

  it("parses status output and ignores noise from login scripts", () => {
    expect(parseJobStatus("motd line\nDJL_JOB state=running\nDJL_JOB_OUT\nDJL_STEP user")).toEqual({
      state: "running",
      out: "DJL_STEP user",
    });
    expect(parseJobStatus("nothing here")).toBeNull();
    expect(parseJobStatus("DJL_JOB state=done exit=x")).toBeNull();
  });
});
