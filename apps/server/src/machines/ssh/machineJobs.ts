// FILE: machineJobs.ts
// Purpose: Tracks the setup jobs running on SSH servers (remoteJobs.ts). Saved to disk, so a
//          job that was running when DJL quit is checked again on the next start, and a result
//          nobody was waiting for stays until the app has told the user about it.
// Layer: Machines (SSH)

import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

import {
  isMachineJobId,
  lastJobStep,
  MACHINE_JOB_KINDS,
  type MachineJobKind,
  parseJobStatus,
} from "./remoteJobs";

export interface MachineJobRecord {
  readonly id: string;
  readonly serverId: string;
  readonly serverName: string;
  readonly kind: MachineJobKind;
  readonly startedAt: number;
  readonly state: "running" | "succeeded" | "failed";
  /** The last DJL_STEP the job printed. */
  readonly step: string | null;
  /** Why it failed, for the user. */
  readonly message: string | null;
  readonly exitCode: number | null;
  readonly finishedAt: number | null;
  /**
   * Nobody in this DJL session is waiting for it: it was running when DJL last quit, or its
   * caller gave up. The app tells the user how it ended.
   */
  readonly unattended: boolean;
  /** The user has been told how it ended (by its caller, or by the app for unattended ones). */
  readonly notified: boolean;
}

export interface MachineJobOutcome {
  readonly exitCode: number;
  readonly out: string;
  readonly err: string;
}

/** The server a job runs on is no longer saved: the job can never be checked again. */
export class MachineJobServerGoneError extends Error {}

export interface MachineJobsRemote {
  start(
    serverId: string,
    jobId: string,
    command: string,
    stdinText: string | undefined,
  ): Promise<void>;
  /** buildJobStatusCommand's output. */
  status(serverId: string, jobId: string): Promise<string>;
  cleanup(serverId: string, jobId: string): Promise<void>;
}

export interface MachineJobsOptions {
  readonly file: string;
  readonly remote: MachineJobsRemote;
  readonly now?: () => number;
  /** Between status checks while a job runs. */
  readonly pollMs?: number;
  /** Longest wait between checks while the server cannot be reached. */
  readonly maxPollMs?: number;
  readonly log?: (message: string) => void;
}

/** Finished jobs are forgotten after this. */
export const MACHINE_JOB_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

interface Waiter {
  readonly resolve: (outcome: MachineJobOutcome) => void;
  readonly reject: (error: Error) => void;
}

const LOST_MESSAGE =
  "The setup stopped before it finished, maybe because the server restarted. Run it again.";

function isRecord(value: unknown): value is MachineJobRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    isMachineJobId(record.id) &&
    typeof record.serverId === "string" &&
    typeof record.serverName === "string" &&
    MACHINE_JOB_KINDS.includes(record.kind as MachineJobKind) &&
    typeof record.startedAt === "number" &&
    (record.state === "running" || record.state === "succeeded" || record.state === "failed")
  );
}

/** The message a failed job shows: the last lines it wrote to stderr. */
export function jobFailureMessage(outcome: MachineJobOutcome): string {
  const lines = outcome.err
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0
    ? lines.slice(-3).join("\n")
    : `The setup failed on the server (exit ${outcome.exitCode}).`;
}

export class MachineJobs {
  private readonly records = new Map<string, MachineJobRecord>();
  private readonly outcomes = new Map<string, MachineJobOutcome>();
  private readonly waiters = new Map<string, Set<Waiter>>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly now: () => number;
  private readonly pollMs: number;
  private readonly maxPollMs: number;
  private disposed = false;

  constructor(private readonly options: MachineJobsOptions) {
    this.now = options.now ?? Date.now;
    this.pollMs = options.pollMs ?? 3_000;
    this.maxPollMs = options.maxPollMs ?? 30_000;
    for (const record of this.load()) {
      // Still running from an earlier DJL: nobody here asked for it.
      this.records.set(
        record.id,
        record.state === "running" ? { ...record, unattended: true } : record,
      );
    }
    this.save();
    for (const record of this.records.values()) {
      if (record.state === "running") this.schedule(record.id, 0);
    }
  }

  /** Every job still worth showing: running, or finished within the last week. */
  list(): ReadonlyArray<MachineJobRecord> {
    return [...this.records.values()].toSorted((a, b) => a.startedAt - b.startedAt);
  }

  /**
   * Starts a job on the server, or returns the one of the same kind already running there (a
   * second install never runs beside the first).
   */
  async start(input: {
    readonly serverId: string;
    readonly serverName: string;
    readonly kind: MachineJobKind;
    readonly command: string;
    readonly stdinText?: string;
  }): Promise<string> {
    const running = this.list().find(
      (record) =>
        record.state === "running" &&
        record.serverId === input.serverId &&
        record.kind === input.kind,
    );
    if (running) return running.id;
    const id = `${input.kind}-${Crypto.randomBytes(16).toString("hex")}`;
    this.put({
      id,
      serverId: input.serverId,
      serverName: input.serverName,
      kind: input.kind,
      startedAt: this.now(),
      state: "running",
      step: null,
      message: null,
      exitCode: null,
      finishedAt: null,
      unattended: false,
      notified: false,
    });
    try {
      await this.options.remote.start(input.serverId, id, input.command, input.stdinText);
    } catch (error) {
      // It never started: nothing to tell anyone later.
      this.records.delete(id);
      this.save();
      throw error;
    }
    this.schedule(id, this.pollMs);
    return id;
  }

  /**
   * Resolves with the job's outcome when it finishes. Rejects when it was lost, or after
   * `timeoutMs`, or when `signal` aborts; the job then goes on, unattended.
   */
  wait(id: string, options: { timeoutMs?: number; signal?: AbortSignal } = {}) {
    return new Promise<MachineJobOutcome>((resolve, reject) => {
      const record = this.records.get(id);
      if (!record) {
        reject(new Error("DJL lost track of that setup."));
        return;
      }
      let timer: ReturnType<typeof setTimeout> | null = null;
      const waiter: Waiter = {
        resolve: (outcome) => {
          cleanup();
          resolve(outcome);
        },
        reject: (error) => {
          cleanup();
          reject(error);
        },
      };
      const giveUp = (error: Error) => {
        this.waiters.get(id)?.delete(waiter);
        if (this.waiters.get(id)?.size === 0 && this.records.get(id)?.state === "running") {
          this.update(id, { unattended: true });
        }
        waiter.reject(error);
      };
      const onAbort = () => giveUp(new Error("Stopped waiting for the setup."));
      const cleanup = () => {
        if (timer !== null) clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      };
      if (record.state !== "running") {
        this.deliver(id, waiter);
        return;
      }
      if (options.signal?.aborted) {
        reject(new Error("Stopped waiting for the setup."));
        return;
      }
      options.signal?.addEventListener("abort", onAbort, { once: true });
      if (options.timeoutMs !== undefined) {
        timer = setTimeout(
          () =>
            giveUp(
              new Error(
                "The setup is still running on the server. DJL will tell you when it finishes.",
              ),
            ),
          options.timeoutMs,
        );
      }
      const set = this.waiters.get(id) ?? new Set<Waiter>();
      set.add(waiter);
      this.waiters.set(id, set);
    });
  }

  /** The app told the user how this job ended. */
  acknowledge(id: string): void {
    if (this.records.has(id)) this.update(id, { notified: true });
  }

  dispose(): void {
    this.disposed = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private deliver(id: string, waiter: Waiter) {
    const record = this.records.get(id)!;
    const outcome = this.outcomes.get(id);
    // A caller that gets the result tells the user itself; unattended ones are the app's job.
    if (!record.unattended) this.update(id, { notified: true });
    if (outcome) waiter.resolve(outcome);
    else if (record.state === "succeeded") waiter.resolve({ exitCode: 0, out: "", err: "" });
    else waiter.reject(new Error(record.message ?? LOST_MESSAGE));
  }

  private finish(id: string, outcome: MachineJobOutcome | null, message: string | null) {
    const succeeded = outcome !== null && outcome.exitCode === 0;
    this.update(id, {
      state: succeeded ? "succeeded" : "failed",
      exitCode: outcome?.exitCode ?? null,
      message: succeeded
        ? null
        : (message ?? (outcome ? jobFailureMessage(outcome) : LOST_MESSAGE)),
      finishedAt: this.now(),
      ...(outcome ? { step: lastJobStep(outcome.out) ?? this.records.get(id)?.step ?? null } : {}),
    });
    if (outcome) this.outcomes.set(id, outcome);
    const waiters = this.waiters.get(id);
    this.waiters.delete(id);
    for (const waiter of waiters ?? []) this.deliver(id, waiter);
    // The outcome is only needed by the callers above.
    this.outcomes.delete(id);
  }

  private schedule(id: string, delayMs: number, failures = 0) {
    if (this.disposed) return;
    const timer = setTimeout(() => {
      this.timers.delete(id);
      void this.check(id, failures);
    }, delayMs);
    (timer as { unref?: () => void }).unref?.();
    this.timers.set(id, timer);
  }

  private async check(id: string, failures: number) {
    const record = this.records.get(id);
    if (!record || record.state !== "running" || this.disposed) return;
    let stdout: string;
    try {
      stdout = await this.options.remote.status(record.serverId, id);
    } catch (error) {
      if (error instanceof MachineJobServerGoneError) {
        this.finish(id, null, "The server was removed from DJL before the setup finished.");
        return;
      }
      // Offline or asleep: keep checking, less often.
      this.options.log?.(`Could not check setup ${id}: ${(error as Error).message}`);
      this.schedule(id, Math.min(this.maxPollMs, this.pollMs * 2 ** (failures + 1)), failures + 1);
      return;
    }
    if (this.disposed) return;
    const status = parseJobStatus(stdout);
    if (status === null || status.state === "running") {
      const step = status ? lastJobStep(status.out) : null;
      if (step && step !== record.step) this.update(id, { step });
      this.schedule(id, this.pollMs);
      return;
    }
    if (status.state === "done") {
      this.finish(id, { exitCode: status.exitCode, out: status.out, err: status.err }, null);
    } else {
      this.finish(id, null, LOST_MESSAGE);
    }
    await this.options.remote.cleanup(record.serverId, id).catch(() => undefined);
  }

  private put(record: MachineJobRecord) {
    this.records.set(record.id, record);
    this.save();
  }

  private update(id: string, patch: Partial<MachineJobRecord>) {
    const record = this.records.get(id);
    if (record) this.put({ ...record, ...patch });
  }

  private load(): MachineJobRecord[] {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.options.file, "utf8")) as {
        jobs?: unknown;
      };
      const cutoff = this.now() - MACHINE_JOB_KEEP_MS;
      return (Array.isArray(parsed.jobs) ? parsed.jobs : [])
        .filter(isRecord)
        .map((record) => ({
          id: record.id,
          serverId: record.serverId,
          serverName: record.serverName,
          kind: record.kind,
          startedAt: record.startedAt,
          state: record.state,
          step: typeof record.step === "string" ? record.step : null,
          message: typeof record.message === "string" ? record.message : null,
          exitCode: typeof record.exitCode === "number" ? record.exitCode : null,
          finishedAt: typeof record.finishedAt === "number" ? record.finishedAt : null,
          unattended: record.unattended === true,
          notified: record.notified === true,
        }))
        .filter((record) => record.state === "running" || (record.finishedAt ?? 0) > cutoff);
    } catch {
      return [];
    }
  }

  private save() {
    try {
      fs.mkdirSync(path.dirname(this.options.file), { recursive: true, mode: 0o700 });
      const temp = `${this.options.file}.${process.pid}.tmp`;
      fs.writeFileSync(temp, `${JSON.stringify({ version: 1, jobs: this.list() }, null, 2)}\n`, {
        mode: 0o600,
      });
      fs.renameSync(temp, this.options.file);
    } catch (error) {
      this.options.log?.(`Could not save the setup jobs: ${(error as Error).message}`);
    }
  }
}
