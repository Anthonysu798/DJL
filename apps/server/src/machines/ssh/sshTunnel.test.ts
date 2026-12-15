import { spawn } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import * as net from "node:net";

import { defaultTunnelBackoffMs, SshTunnelManager, type TunnelSpawnPlan } from "./sshTunnel";

// A stand-in for `ssh -N -L`: a child process that listens on the local port it is given.
const listenerScript = `
const net = require("node:net");
const port = Number(process.argv[1]);
net.createServer((s) => s.end()).listen(port, "127.0.0.1");
`;

const canConnect = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

const waitFor = async (check: () => Promise<boolean> | boolean, timeoutMs = 10_000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("condition not met in time");
};

const managers: SshTunnelManager[] = [];
afterEach(() => {
  for (const manager of managers.splice(0)) manager.closeAll();
});

function makeManager(options: { failFirst?: number } = {}) {
  let starts = 0;
  const cleanups: number[] = [];
  const children: ReturnType<typeof spawn>[] = [];
  const manager = new SshTunnelManager({
    backoffMs: () => 50,
    readyTimeoutMs: 5_000,
    spawnProcess: (plan) => {
      const child = spawn(plan.command, [...plan.args], { stdio: ["ignore", "ignore", "pipe"] });
      children.push(child);
      return child;
    },
  });
  managers.push(manager);
  const prepare = async (localPort: number): Promise<TunnelSpawnPlan> => {
    starts += 1;
    const attempt = starts;
    const failing = attempt <= (options.failFirst ?? 0);
    return {
      command: process.execPath,
      args: failing
        ? ["-e", 'process.stderr.write("Permission denied (publickey).\\n"); process.exit(255)']
        : ["-e", listenerScript, String(localPort)],
      env: process.env,
      redactions: [],
      cleanup: async () => {
        cleanups.push(attempt);
      },
    };
  };
  return { manager, prepare, children, cleanups, starts: () => starts };
}

describe("SshTunnelManager", () => {
  it("opens a tunnel, reuses it, restarts it on the same port after a drop, and closes it", async () => {
    const { manager, prepare, children, cleanups, starts } = makeManager();
    const { localPort } = await manager.open("srv", { remotePort: 3773, prepare });
    expect(await canConnect(localPort)).toBe(true);
    expect(cleanups).toEqual([1]);

    expect(await manager.open("srv", { remotePort: 3773, prepare })).toEqual({ localPort });
    expect(starts()).toBe(1);

    children[0]!.kill("SIGKILL");
    await waitFor(() => starts() === 2);
    await waitFor(() => canConnect(localPort));
    expect(manager.get("srv")).toMatchObject({ localPort, alive: true });

    manager.close("srv");
    await waitFor(async () => !(await canConnect(localPort)));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(starts()).toBe(2);
    expect(manager.get("srv")).toBeUndefined();
  });

  it("re-targets a new remote port on the same local port", async () => {
    const { manager, prepare, starts } = makeManager();
    const first = await manager.open("srv", { remotePort: 3773, prepare });
    const second = await manager.open("srv", { remotePort: 3790, prepare });
    expect(second.localPort).toBe(first.localPort);
    expect(manager.get("srv")?.remotePort).toBe(3790);
    expect(starts()).toBe(2);
  });

  it("rejects with ssh's own error when the first start fails, and forgets the tunnel", async () => {
    const { manager, prepare, cleanups } = makeManager({ failFirst: 1 });
    await expect(manager.open("srv", { remotePort: 3773, prepare })).rejects.toThrow(
      /Could not open the SSH tunnel: Permission denied/,
    );
    expect(manager.get("srv")).toBeUndefined();
    expect(cleanups).toEqual([1]);
  });

  it("keeps retrying while wanted when restarts fail", async () => {
    let starts = 0;
    const children: ReturnType<typeof spawn>[] = [];
    const manager = new SshTunnelManager({
      backoffMs: () => 30,
      readyTimeoutMs: 5_000,
      spawnProcess: (plan) => {
        const child = spawn(plan.command, [...plan.args], { stdio: ["ignore", "ignore", "pipe"] });
        children.push(child);
        return child;
      },
    });
    managers.push(manager);
    const prepare = async (localPort: number): Promise<TunnelSpawnPlan> => {
      starts += 1;
      const ok = starts === 1 || starts >= 4;
      return {
        command: process.execPath,
        args: ok ? ["-e", listenerScript, String(localPort)] : ["-e", "process.exit(1)"],
        env: process.env,
        redactions: [],
        cleanup: async () => {},
      };
    };
    const { localPort } = await manager.open("srv", { remotePort: 3773, prepare });
    children[0]!.kill("SIGKILL");
    await waitFor(() => starts >= 4);
    await waitFor(() => canConnect(localPort));
  });

  it("backs off exponentially up to 30 seconds", () => {
    expect([1, 2, 3, 4, 5, 6, 10].map(defaultTunnelBackoffMs)).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000,
    ]);
  });
});
