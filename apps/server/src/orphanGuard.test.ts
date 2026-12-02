import { spawn } from "node:child_process";
import { once } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

import { watchForParentExit } from "./orphanGuard";

const guardModuleUrl = new URL("./orphanGuard.ts", import.meta.url).href;

// A stand-in for the backend: it starts a child that ignores SIGTERM, guards it, prints the
// child's pid once the child is ignoring SIGTERM, and then stays alive until the test kills it.
const PARENT_SCRIPT = `
import { spawn } from "node:child_process";
import { once } from "node:events";
import { guardAgainstOrphan } from ${JSON.stringify(guardModuleUrl)};
const child = spawn(
  process.execPath,
  ["-e", "process.on('SIGTERM', () => {}); console.log('ready'); setInterval(() => {}, 1000)"],
  { stdio: ["ignore", "pipe", "ignore"] },
);
const disarm = guardAgainstOrphan(Number(process.env.GUARD_PID ?? child.pid));
if (process.env.DISARM === "1") disarm();
await once(child.stdout, "data");
// Not console.log: with FORCE_COLOR set (as in CI) it wraps numbers in color codes.
process.stdout.write(child.pid + "\\n");
setInterval(() => {}, 1000);
`;

const started: number[] = [];

async function startParent(options: { disarm?: boolean; guardPid?: number } = {}) {
  const parent = spawn(process.execPath, ["--input-type=module", "-e", PARENT_SCRIPT], {
    stdio: ["ignore", "pipe", "inherit"],
    detached: true,
    env: {
      ...process.env,
      DISARM: options.disarm ? "1" : "0",
      ...(options.guardPid ? { GUARD_PID: String(options.guardPid) } : {}),
    },
  });
  const [line] = (await once(parent.stdout!, "data")) as [Buffer];
  const childPid = Number(line.toString().trim());
  started.push(parent.pid!, childPid);
  return { parent, childPid };
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

afterEach(() => {
  for (const pid of started.splice(0)) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // Already gone.
    }
  }
});

describe.skipIf(process.platform === "win32")("guardAgainstOrphan", () => {
  it("kills the guarded child when its parent is killed without a chance to clean up", async () => {
    const { parent, childPid } = await startParent();
    expect(isAlive(childPid)).toBe(true);

    parent.kill("SIGKILL");

    await expect.poll(() => isAlive(childPid), { timeout: 5_000 }).toBe(false);
  });

  it("still kills the child when the whole process group is told to terminate", async () => {
    const { parent, childPid } = await startParent();

    process.kill(-parent.pid!, "SIGTERM");

    await expect.poll(() => isAlive(childPid), { timeout: 5_000 }).toBe(false);
  });

  it("leaves the child alone once the guard has been disarmed", async () => {
    const { parent, childPid } = await startParent({ disarm: true });

    parent.kill("SIGKILL");
    await once(parent, "exit");
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(isAlive(childPid)).toBe(true);
  });

  it("never kills a process that is not a child of the process that set the guard", async () => {
    const bystander = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
      stdio: "ignore",
    });
    started.push(bystander.pid!);
    const { parent } = await startParent({ guardPid: bystander.pid! });

    parent.kill("SIGKILL");
    await once(parent, "exit");
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(isAlive(bystander.pid!)).toBe(true);
  });
});

describe("watchForParentExit", () => {
  it("reports once when the parent id changes, and not while it stays the same", () => {
    vi.useFakeTimers();
    let parentPid = 4_000;
    const onGone = vi.fn();
    watchForParentExit(onGone, () => parentPid);

    vi.advanceTimersByTime(10_000);
    expect(onGone).not.toHaveBeenCalled();

    parentPid = 1;
    vi.advanceTimersByTime(2_000);
    expect(onGone).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(10_000);
    expect(onGone).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
