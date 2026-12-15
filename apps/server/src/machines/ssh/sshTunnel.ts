// FILE: sshTunnel.ts
// Purpose: Keeps one `ssh -N -L` port forward per saved server, on a fixed loopback port, and
//          restarts it with backoff when ssh exits while the tunnel is still wanted.
// Layer: Machines SSH runtime helpers

import { type ChildProcess, spawn } from "node:child_process";
import * as net from "node:net";

import { sanitizeSshStderr } from "../../servers/sshOutcome";

export interface TunnelSpawnPlan {
  readonly command: string;
  readonly args: ReadonlyArray<string>;
  readonly env: NodeJS.ProcessEnv;
  readonly redactions: ReadonlyArray<string>;
  /** Removes the askpass secret file; called once ssh is up or gone. */
  readonly cleanup: () => Promise<void>;
}

export interface TunnelOpenInput {
  readonly remotePort: number;
  /** Builds a fresh spawn plan (new askpass file) for each start and restart. */
  readonly prepare: (localPort: number) => Promise<TunnelSpawnPlan>;
}

export interface TunnelManagerOptions {
  readonly spawnProcess?: (plan: TunnelSpawnPlan) => ChildProcess;
  /** Milliseconds before restart attempt n (1-based). */
  readonly backoffMs?: (attempt: number) => number;
  readonly readyTimeoutMs?: number;
  readonly log?: (message: string) => void;
}

/** A running tunnel's ssh process, as recorded for orphan cleanup. */
export interface LiveTunnel {
  readonly key: string;
  readonly pid: number;
  readonly localPort: number;
  readonly remotePort: number;
}

interface TunnelEntry {
  readonly key: string;
  readonly localPort: number;
  remotePort: number;
  prepare: TunnelOpenInput["prepare"];
  child: ChildProcess | null;
  wanted: boolean;
  attempts: number;
  restartTimer: ReturnType<typeof setTimeout> | null;
}

export function defaultTunnelBackoffMs(attempt: number): number {
  return Math.min(30_000, 1_000 * 2 ** Math.max(0, attempt - 1));
}

/** Asks the OS for a free loopback port. */
export function pickFreeLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => (port > 0 ? resolve(port) : reject(new Error("No free port."))));
    });
  });
}

/** True when something accepts TCP on 127.0.0.1:port. */
export function canConnect(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const done = (ok: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1_000, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const defaultSpawn = (plan: TunnelSpawnPlan): ChildProcess =>
  spawn(plan.command, [...plan.args], {
    env: plan.env,
    stdio: ["ignore", "ignore", "pipe"],
    windowsHide: true,
  });

export class SshTunnelManager {
  private readonly entries = new Map<string, TunnelEntry>();
  private readonly spawnProcess: (plan: TunnelSpawnPlan) => ChildProcess;
  private readonly backoffMs: (attempt: number) => number;
  private readonly readyTimeoutMs: number;
  private readonly log: (message: string) => void;

  private liveListener: ((live: ReadonlyArray<LiveTunnel>) => void) | null = null;

  /** Called with every running ssh whenever one starts or exits. */
  setLiveTunnelsListener(listener: ((live: ReadonlyArray<LiveTunnel>) => void) | null): void {
    this.liveListener = listener;
  }

  liveTunnels(): ReadonlyArray<LiveTunnel> {
    const live: LiveTunnel[] = [];
    for (const entry of this.entries.values()) {
      const child = entry.child;
      if (!child?.pid || child.exitCode !== null || child.signalCode !== null) continue;
      live.push({
        key: entry.key,
        pid: child.pid,
        localPort: entry.localPort,
        remotePort: entry.remotePort,
      });
    }
    return live;
  }

  private notifyLive(): void {
    try {
      this.liveListener?.(this.liveTunnels());
    } catch (error) {
      this.log(`tunnel registry update failed: ${String(error)}`);
    }
  }

  constructor(options: TunnelManagerOptions = {}) {
    this.spawnProcess = options.spawnProcess ?? defaultSpawn;
    this.backoffMs = options.backoffMs ?? defaultTunnelBackoffMs;
    this.readyTimeoutMs = options.readyTimeoutMs ?? 20_000;
    this.log = options.log ?? (() => {});
  }

  get(key: string): { localPort: number; remotePort: number; alive: boolean } | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    return {
      localPort: entry.localPort,
      remotePort: entry.remotePort,
      alive:
        entry.child !== null && entry.child.exitCode === null && entry.child.signalCode === null,
    };
  }

  /** Opens (or reuses) the tunnel; the local port stays the same across restarts and re-targets. */
  async open(key: string, input: TunnelOpenInput): Promise<{ localPort: number }> {
    const existing = this.entries.get(key);
    if (existing) {
      existing.prepare = input.prepare;
      existing.wanted = true;
      const alive = this.get(key)?.alive ?? false;
      if (alive && existing.remotePort === input.remotePort)
        return { localPort: existing.localPort };
      existing.remotePort = input.remotePort;
      // The old ssh must let go of the local port before the new one can bind it.
      await this.stopChild(existing);
      await this.start(existing);
      return { localPort: existing.localPort };
    }
    const entry: TunnelEntry = {
      key,
      localPort: await pickFreeLoopbackPort(),
      remotePort: input.remotePort,
      prepare: input.prepare,
      child: null,
      wanted: true,
      attempts: 0,
      restartTimer: null,
    };
    this.entries.set(key, entry);
    try {
      await this.start(entry);
    } catch (error) {
      this.entries.delete(key);
      entry.wanted = false;
      void this.stopChild(entry);
      throw error;
    }
    return { localPort: entry.localPort };
  }

  close(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.wanted = false;
    this.entries.delete(key);
    void this.stopChild(entry);
  }

  closeAll(): void {
    for (const key of this.entries.keys()) this.close(key);
  }

  private stopChild(entry: TunnelEntry): Promise<void> {
    if (entry.restartTimer) clearTimeout(entry.restartTimer);
    entry.restartTimer = null;
    const child = entry.child;
    entry.child = null;
    if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
    return new Promise((resolve) => {
      const force = setTimeout(() => child.kill("SIGKILL"), 3_000);
      child.once("exit", () => {
        clearTimeout(force);
        resolve();
      });
      child.kill("SIGTERM");
    });
  }

  private async start(entry: TunnelEntry): Promise<void> {
    const plan = await entry.prepare(entry.localPort);
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      void plan.cleanup().catch(() => {});
    };
    const child = this.spawnProcess(plan);
    entry.child = child;
    this.notifyLive();
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer | string) => {
      if (stderr.length < 8_000) stderr += chunk.toString();
    });
    const state = { exited: false };
    let spawnError: Error | null = null;
    child.once("error", (error) => {
      spawnError = error;
      state.exited = true;
      cleanup();
    });
    child.once("exit", () => {
      state.exited = true;
      cleanup();
      this.notifyLive();
      if (entry.child !== child) return;
      entry.child = null;
      if (entry.wanted && this.entries.get(entry.key) === entry) this.scheduleRestart(entry);
    });

    const deadline = Date.now() + this.readyTimeoutMs;
    while (!state.exited && Date.now() < deadline) {
      if (await canConnect(entry.localPort)) {
        // ExitOnForwardFailure makes ssh quit when someone else holds the port; give it a beat.
        await sleep(200);
        if (!state.exited) {
          entry.attempts = 0;
          cleanup();
          this.log(`tunnel ${entry.key} up on 127.0.0.1:${entry.localPort}`);
          return;
        }
      }
      await sleep(150);
    }
    cleanup();
    if (entry.child === child) entry.child = null;
    if (!state.exited) child.kill("SIGTERM");
    const reason =
      sanitizeSshStderr(stderr, plan.redactions) ||
      (spawnError as Error | null)?.message ||
      (state.exited ? "ssh exited before the tunnel opened." : "Timed out opening the SSH tunnel.");
    throw new Error(`Could not open the SSH tunnel: ${reason}`);
  }

  private scheduleRestart(entry: TunnelEntry): void {
    entry.attempts += 1;
    const delay = this.backoffMs(entry.attempts);
    this.log(`tunnel ${entry.key} dropped; retrying in ${delay} ms`);
    entry.restartTimer = setTimeout(() => {
      entry.restartTimer = null;
      if (!entry.wanted || this.entries.get(entry.key) !== entry) return;
      this.start(entry).catch((error: unknown) => {
        this.log(`tunnel ${entry.key} restart failed: ${String(error)}`);
        // The exit handler may already have scheduled the next try.
        const pending = entry.restartTimer !== null;
        if (entry.wanted && this.entries.get(entry.key) === entry && !pending) {
          this.scheduleRestart(entry);
        }
      });
    }, delay);
    entry.restartTimer.unref?.();
  }
}
