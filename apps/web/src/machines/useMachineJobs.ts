// FILE: useMachineJobs.ts
// Purpose: The setup jobs running on SSH servers (install DJL, agent tools, remote desktop).
//          They keep running while DJL is closed; this reads them from the desktop app.
// Layer: Web state hooks

import type { MachineSshJob, MachineSshJobKind } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";

import { getDesktopMachinesBridge } from "./useDesktopMachines";

export const MACHINE_JOBS_QUERY_KEY = ["machines", "jobs"] as const;

const RUNNING_POLL_MS = 4_000;
const IDLE_POLL_MS = 30_000;

export function useMachineJobs(): ReadonlyArray<MachineSshJob> {
  const bridge = getDesktopMachinesBridge();
  const query = useQuery({
    queryKey: MACHINE_JOBS_QUERY_KEY,
    queryFn: async () => (await bridge!.jobs()).jobs,
    // Older desktop builds have no jobs call.
    enabled: bridge !== null && typeof bridge.jobs === "function",
    retry: false,
    refetchInterval: (current) =>
      current.state.data?.some((job) => job.state === "running") ? RUNNING_POLL_MS : IDLE_POLL_MS,
  });
  return query.data ?? [];
}

/** A job of `kind` still running on the server, from this session or an earlier one. */
export function runningJobFor(
  jobs: ReadonlyArray<MachineSshJob>,
  serverId: string | null,
  kind: MachineSshJobKind,
): MachineSshJob | null {
  if (serverId === null) return null;
  return (
    jobs.find((job) => job.serverId === serverId && job.kind === kind && job.state === "running") ??
    null
  );
}

/** Jobs the app still has to tell the user about: they ran on while DJL was closed. */
export function unattendedJobs(jobs: ReadonlyArray<MachineSshJob>): ReadonlyArray<MachineSshJob> {
  return jobs.filter((job) => job.unattended && !job.notified);
}
