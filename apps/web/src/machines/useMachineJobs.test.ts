import type { MachineSshJob } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { runningJobFor, unattendedJobs } from "./useMachineJobs";

const job = (patch: Partial<MachineSshJob>): MachineSshJob => ({
  id: "desktop-1",
  serverId: "srv1",
  serverName: "Box",
  kind: "desktop",
  state: "running",
  step: null,
  message: null,
  startedAt: 1,
  finishedAt: null,
  unattended: false,
  notified: false,
  ...patch,
});

describe("machine jobs", () => {
  it("finds the running job of a kind on a server", () => {
    const jobs = [
      job({ id: "a", state: "succeeded" }),
      job({ id: "b" }),
      job({ id: "c", kind: "tools" }),
    ];
    expect(runningJobFor(jobs, "srv1", "desktop")?.id).toBe("b");
    expect(runningJobFor(jobs, "srv2", "desktop")).toBeNull();
    expect(runningJobFor(jobs, null, "desktop")).toBeNull();
  });

  it("leaves only jobs that ran on while DJL was closed and were not reported yet", () => {
    const jobs = [
      job({ id: "attended" }),
      job({ id: "reported", unattended: true, notified: true }),
      job({ id: "pending", unattended: true }),
    ];
    expect(unattendedJobs(jobs).map((item) => item.id)).toEqual(["pending"]);
  });
});
