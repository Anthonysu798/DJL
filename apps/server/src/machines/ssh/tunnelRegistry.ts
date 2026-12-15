// FILE: tunnelRegistry.ts
// Purpose: Records the pid of every running `ssh -N -L` tunnel in <baseDir>/machines/tunnels.json,
//          so a backend that was SIGKILLed can kill the tunnels it orphaned on its next start.
// Layer: Machines SSH runtime helpers

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

import type { LiveTunnel } from "./sshTunnel";

export function tunnelRegistryPath(baseDir: string): string {
  return path.join(baseDir, "machines", "tunnels.json");
}

const isPort = (port: unknown) =>
  typeof port === "number" && Number.isInteger(port) && port > 0 && port <= 65535;

function isRecord(value: unknown): value is LiveTunnel {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.key === "string" &&
    typeof record.pid === "number" &&
    Number.isInteger(record.pid) &&
    record.pid > 1 &&
    isPort(record.localPort) &&
    isPort(record.remotePort)
  );
}

export function readTunnelRegistry(file: string): LiveTunnel[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return [];
  }
  const tunnels = (parsed as { tunnels?: unknown } | null)?.tunnels;
  return Array.isArray(tunnels) ? tunnels.filter(isRecord) : [];
}

export function writeTunnelRegistry(file: string, tunnels: ReadonlyArray<LiveTunnel>): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify({ tunnels }, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(temp, 0o600);
  fs.renameSync(temp, file);
}

/** True only for the exact forward this backend starts: `ssh … -N … -L 127.0.0.1:<local>:127.0.0.1:<remote>`. */
export function isOurTunnelCommand(command: string, tunnel: LiveTunnel): boolean {
  const args = command.trim().split(/\s+/);
  const program = path.basename(args[0] ?? "").replace(/\.exe$/i, "");
  if (program !== "ssh") return false;
  const forward = `127.0.0.1:${tunnel.localPort}:127.0.0.1:${tunnel.remotePort}`;
  const forwardIndex = args.indexOf("-L");
  return args.includes("-N") && forwardIndex >= 0 && args[forwardIndex + 1] === forward;
}

/** The command line of a live process, or null (gone, or no way to read it here). */
export function readProcessCommand(pid: number): string | null {
  try {
    if (process.platform === "linux") {
      return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim() || null;
    }
    if (process.platform === "darwin" || process.platform === "freebsd") {
      const out = execFileSync("ps", ["-o", "command=", "-p", String(pid)], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      return out.trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}

export interface ReapOptions {
  readonly readCommand?: (pid: number) => string | null;
  readonly kill?: (pid: number) => void;
}

/** Kills recorded tunnels that are still our ssh, then empties the registry. Returns the pids killed. */
export function reapOrphanTunnels(file: string, options: ReapOptions = {}): number[] {
  const readCommand = options.readCommand ?? readProcessCommand;
  const kill = options.kill ?? ((pid: number) => process.kill(pid, "SIGTERM"));
  const killed: number[] = [];
  for (const tunnel of readTunnelRegistry(file)) {
    const command = readCommand(tunnel.pid);
    if (command === null || !isOurTunnelCommand(command, tunnel)) continue;
    try {
      kill(tunnel.pid);
      killed.push(tunnel.pid);
    } catch {
      // Exited in between.
    }
  }
  if (fs.existsSync(file)) writeTunnelRegistry(file, []);
  return killed;
}
