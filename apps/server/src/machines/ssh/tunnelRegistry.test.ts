import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  isOurTunnelCommand,
  readProcessCommand,
  readTunnelRegistry,
  reapOrphanTunnels,
  tunnelRegistryPath,
  writeTunnelRegistry,
} from "./tunnelRegistry";

const dirs: string[] = [];
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-tunnels-"));
  dirs.push(dir);
  return dir;
};
const spawned: ReturnType<typeof spawn>[] = [];
afterEach(() => {
  for (const child of spawned.splice(0)) child.kill("SIGKILL");
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const tunnel = { key: "srv", pid: 4242, localPort: 51000, remotePort: 3773 };

describe("tunnelRegistry", () => {
  it("recognises only the exact ssh forward we start", () => {
    const ours =
      "/usr/bin/ssh -T -o StrictHostKeyChecking=yes -p 22 -N -o ExitOnForwardFailure=yes -L 127.0.0.1:51000:127.0.0.1:3773 u@h";
    expect(isOurTunnelCommand(ours, tunnel)).toBe(true);
    expect(isOurTunnelCommand(ours.replace("51000", "51001"), tunnel)).toBe(false);
    expect(isOurTunnelCommand(ours.replace(" -N", ""), tunnel)).toBe(false);
    expect(isOurTunnelCommand(ours.replace("/usr/bin/ssh", "/usr/bin/vim"), tunnel)).toBe(false);
    expect(isOurTunnelCommand("sshd: u@notty -N -L 127.0.0.1:51000:127.0.0.1:3773", tunnel)).toBe(
      false,
    );
  });

  it("writes a 0600 file in a 0700 dir and ignores malformed records", () => {
    const file = tunnelRegistryPath(tempDir());
    writeTunnelRegistry(file, [tunnel]);
    expect(fs.statSync(file).mode & 0o777).toBe(0o600);
    expect(fs.statSync(path.dirname(file)).mode & 0o777).toBe(0o700);
    expect(readTunnelRegistry(file)).toEqual([tunnel]);
    fs.writeFileSync(
      file,
      JSON.stringify({
        tunnels: [tunnel, { key: "x", pid: 1, localPort: 1, remotePort: 2 }, "junk"],
      }),
    );
    expect(readTunnelRegistry(file)).toEqual([tunnel]);
    expect(readTunnelRegistry(path.join(tempDir(), "missing.json"))).toEqual([]);
  });

  it("kills only recorded pids that are still our ssh, then clears the file", () => {
    const file = tunnelRegistryPath(tempDir());
    const other = { key: "b", pid: 5151, localPort: 52000, remotePort: 3773 };
    const gone = { key: "c", pid: 6161, localPort: 53000, remotePort: 3773 };
    writeTunnelRegistry(file, [tunnel, other, gone]);
    const commands = new Map<number, string>([
      [tunnel.pid, "ssh -N -L 127.0.0.1:51000:127.0.0.1:3773 u@h"],
      // The pid was reused by something else.
      [other.pid, "/usr/bin/python3 server.py"],
    ]);
    const killed: number[] = [];
    expect(
      reapOrphanTunnels(file, {
        readCommand: (pid) => commands.get(pid) ?? null,
        kill: (pid) => killed.push(pid),
      }),
    ).toEqual([tunnel.pid]);
    expect(killed).toEqual([tunnel.pid]);
    expect(readTunnelRegistry(file)).toEqual([]);
  });

  // A real process named `ssh` (a symlink to this runtime) left behind by a "SIGKILLed" backend.
  it.skipIf(process.platform === "win32")("reaps a real orphaned process end to end", async () => {
    const dir = tempDir();
    const fakeSsh = path.join(dir, "ssh");
    fs.symlinkSync(process.execPath, fakeSsh);
    const forward = "127.0.0.1:51999:127.0.0.1:3773";
    const start = (local: string) => {
      const child = spawn(
        fakeSsh,
        ["-e", "setInterval(() => {}, 1000)", "--", "-N", "-L", local, "u@h"],
        { stdio: "ignore" },
      );
      spawned.push(child);
      return child;
    };
    const orphan = start(forward);
    const bystander = start("127.0.0.1:52999:127.0.0.1:3773");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(readProcessCommand(orphan.pid!)).toContain(forward);

    const file = tunnelRegistryPath(dir);
    writeTunnelRegistry(file, [
      { key: "srv", pid: orphan.pid!, localPort: 51999, remotePort: 3773 },
      // Recorded with a different forward than the process really has: must be left alone.
      { key: "other", pid: bystander.pid!, localPort: 51998, remotePort: 3773 },
    ]);
    const exited = new Promise((resolve) => orphan.once("exit", resolve));
    expect(reapOrphanTunnels(file)).toEqual([orphan.pid]);
    await exited;
    expect(bystander.exitCode).toBeNull();
    expect(readTunnelRegistry(file)).toEqual([]);
  });
});
