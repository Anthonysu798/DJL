import * as NodeServices from "@effect/platform-node/NodeServices";
import { ServerId, type ServerRecord } from "@djl/contracts";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Effect, Layer, Option } from "effect";
import { afterEach, describe, expect, it } from "vitest";

import { ServerSecretStore } from "../../auth/Services/ServerSecretStore";
import { ServerConfig } from "../../config";
import { ServerRepository } from "../../persistence/Services/ServerRepository.ts";
import { SshRunner, type SshRunnerShape } from "../../servers/SshRunner";
import { MachineSshService, makeMachineSshServiceLayer } from "./MachineSshService";
import type { ServerBundle } from "./serverBundle";
import { canConnect, SshTunnelManager } from "./sshTunnel";
import { readTunnelRegistry } from "./tunnelRegistry";

const server: ServerRecord = {
  id: ServerId.makeUnsafe("srv-1"),
  name: "box",
  host: "203.0.113.10",
  port: 22,
  username: "u",
  auth: { type: "agent" },
  tags: [],
  permissionTier: "read-only",
  notes: "",
  source: "manual",
  createdAt: 1,
  updatedAt: 1,
};

// Stands in for `ssh -N -L`: listens on the local port from the -L option.
const listenerScript = `
const net = require("node:net");
const forward = process.argv[1];
net.createServer((s) => s.end()).listen(Number(forward.split(":")[1]), "127.0.0.1");
`;

const managers: SshTunnelManager[] = [];
afterEach(() => {
  for (const manager of managers.splice(0)) manager.closeAll();
});

type RunInput = Parameters<SshRunnerShape["run"]>[0];

function makeHarness(
  options: {
    readonly respond?: (input: RunInput) => { exitCode: number; stdout: string } | null;
    readonly resolveBundle?: (arch: unknown) => ServerBundle | null;
    readonly ensureLocalBundle?: (bundle: ServerBundle) => Promise<string>;
  } = {},
) {
  const commands: string[] = [];
  const stdinFiles: Array<string | undefined> = [];
  let tokenCounter = 0;
  // Long setups run as server jobs: the fake answers a job's status with what the job's own
  // script would have printed, so tests read like the script ran directly.
  const jobResults = new Map<string, { exitCode: number; stdout: string }>();
  const ok = (stdout: string) =>
    Effect.succeed({
      outcome: "ok" as const,
      stdout,
      stderr: "",
      exitCode: 0,
      message: undefined,
      latencyMs: 1,
    });
  const runner: SshRunnerShape = {
    run: (input) => {
      const jobId = /jobs\/((?:install|tools|desktop)-[0-9a-f]{32})/.exec(input.command)?.[1];
      if (jobId && !input.command.includes("DJL_JOB_SCRIPT_EOF")) {
        const result = jobResults.get(jobId);
        if (input.command.includes("report_done") && result) {
          return ok(
            `DJL_JOB state=done exit=${result.exitCode}\nDJL_JOB_OUT\n${result.stdout}\nDJL_JOB_ERR\n${result.exitCode === 0 ? "" : "failed"}\n`,
          );
        }
        return ok("");
      }
      commands.push(input.command);
      stdinFiles.push(input.stdinFile);
      const custom = options.respond?.(input);
      if (jobId) {
        jobResults.set(jobId, custom ?? { exitCode: 0, stdout: "" });
        return ok("DJL_JOB started\n");
      }
      if (custom) {
        return Effect.succeed({
          outcome: custom.exitCode === 0 ? ("ok" as const) : ("error" as const),
          stdout: custom.stdout,
          stderr: "",
          exitCode: custom.exitCode,
          message: custom.exitCode === 0 ? undefined : "failed",
          latencyMs: 1,
        });
      }
      tokenCounter += 1;
      return Effect.succeed({
        outcome: "ok" as const,
        stdout: `DJL_READY {"pid":7,"port":3773}\nDJL_VERSION 1.0.0-a\nDJL_TOKEN tok-${tokenCounter}\n`,
        stderr: "",
        exitCode: 0,
        message: undefined,
        latencyMs: 1,
      });
    },
    prepare: (input) =>
      Effect.succeed({
        sshCommand: process.execPath,
        args: ["-e", listenerScript, input.extraOptions!.at(-1)!],
        env: process.env,
        redactions: [],
        cleanup: Effect.void,
      }),
    capabilities: () =>
      Effect.succeed({ sshPath: "ssh", sshVersion: "9.9", askpassSupported: true }),
    knownHostsFiles: [],
    djlKnownHostsPath: "/dev/null",
    sshCommand: "ssh",
  };
  const children: ReturnType<typeof spawn>[] = [];
  const tunnels = new SshTunnelManager({
    backoffMs: () => 60_000,
    spawnProcess: (plan) => {
      const child = spawn(plan.command, [...plan.args], { stdio: ["ignore", "ignore", "pipe"] });
      children.push(child);
      return child;
    },
  });
  managers.push(tunnels);
  const registryFile = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "djl-machine-ssh-")),
    "machines/tunnels.json",
  );
  const layer = makeMachineSshServiceLayer({
    tunnels,
    resolveBundle: options.resolveBundle ?? (() => null),
    ...(options.ensureLocalBundle ? { ensureLocalBundle: options.ensureLocalBundle } : {}),
    tunnelRegistryFile: registryFile,
    jobsFile: path.join(path.dirname(registryFile), "jobs.json"),
    jobPollMs: 5,
  }).pipe(
    Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "djl-machine-ssh-test-" })),
    Layer.provide(NodeServices.layer),
    Layer.provide(Layer.succeed(SshRunner, runner)),
    Layer.provide(
      Layer.succeed(ServerRepository, {
        list: () => Effect.succeed([server]),
        getById: () => Effect.succeed(Option.some(server)),
        create: () => Effect.die("unused"),
        save: () => Effect.die("unused"),
        remove: () => Effect.die("unused"),
      }),
    ),
    Layer.provide(
      Layer.succeed(ServerSecretStore, {
        get: () => Effect.succeed(null),
        set: () => Effect.void,
        getOrCreateRandom: () => Effect.die("unused"),
        remove: () => Effect.void,
        pathOf: (name: string) => `/tmp/${name}`,
      } as unknown as typeof ServerSecretStore.Service),
    ),
  );
  return { layer, commands, stdinFiles, children, registryFile };
}

describe("MachineSshService.install", () => {
  const published: ServerBundle = {
    arch: "x64",
    version: "0.8.0-abc",
    path: null,
    sha256: "c".repeat(64),
    size: 10,
    fileName: "djl-server-linux-x64-0.8.0-abc.tar.gz",
    urls: ["https://github.test/b.tar.gz"],
  };
  const ready = 'DJL_READY {"pid":7,"port":3773}\nDJL_VERSION 0.8.0-abc\n';

  it("lets the host download the bundle, and uploads it over SSH only when it cannot", async () => {
    const downloads: ServerBundle[] = [];
    const { layer, commands, stdinFiles } = makeHarness({
      resolveBundle: () => published,
      ensureLocalBundle: async (bundle) => {
        downloads.push(bundle);
        return "/cache/b.tar.gz";
      },
      respond: (input) => {
        if (input.command.includes('echo "uname='))
          return { exitCode: 0, stdout: "uname=Linux x86_64\nrunning=0\n" };
        if (input.command.includes("github.test")) return { exitCode: 66, stdout: "" };
        if (input.command.includes("DJL_STEP")) return { exitCode: 0, stdout: ready };
        return null;
      },
    });
    const result = await Effect.gen(function* () {
      const machines = yield* MachineSshService;
      return yield* machines.install({ serverId: server.id });
    }).pipe(Effect.provide(layer), Effect.scoped, Effect.runPromise);
    expect(result).toEqual({ version: "0.8.0-abc", remotePort: 3773 });
    // inspect, host download (failed with 66), then the upload with the same hash check.
    expect(commands).toHaveLength(3);
    expect(commands[1]).toContain("c".repeat(64));
    expect(stdinFiles[1]).toBeUndefined();
    expect(commands[2]).not.toContain("github.test");
    expect(commands[2]).toContain("c".repeat(64));
    expect(stdinFiles[2]).toBe("/cache/b.tar.gz");
    expect(downloads).toEqual([published]);
  });

  it("does not fall back on other failures such as a checksum mismatch", async () => {
    const { layer, commands } = makeHarness({
      resolveBundle: () => published,
      ensureLocalBundle: async () => "/cache/b.tar.gz",
      respond: (input) => {
        if (input.command.includes('echo "uname='))
          return { exitCode: 0, stdout: "uname=Linux x86_64\nrunning=0\n" };
        return { exitCode: 65, stdout: "" };
      },
    });
    const exit = await Effect.gen(function* () {
      const machines = yield* MachineSshService;
      return yield* machines.install({ serverId: server.id });
    }).pipe(Effect.provide(layer), Effect.scoped, Effect.runPromiseExit);
    expect(exit._tag).toBe("Failure");
    expect(commands).toHaveLength(2);
  });
});

describe("MachineSshService.connect", () => {
  it("returns the same result without any ssh while the tunnel is alive, and reconnects when it is not", async () => {
    const { layer, commands, children, registryFile } = makeHarness();
    await Effect.gen(function* () {
      const machines = yield* MachineSshService;
      const first = yield* machines.connect({ serverId: server.id });
      expect(first).toMatchObject({ token: "tok-1", version: "1.0.0-a" });
      expect(yield* Effect.promise(() => canConnect(first.localPort))).toBe(true);
      expect(commands.length).toBe(1);
      // The tunnel's ssh pid is on record (0600) for orphan cleanup.
      expect(readTunnelRegistry(registryFile)).toEqual([
        { key: server.id, pid: children[0]!.pid, localPort: first.localPort, remotePort: 3773 },
      ]);
      expect(fs.statSync(registryFile).mode & 0o777).toBe(0o600);

      const again = yield* machines.connect({ serverId: server.id });
      expect(again).toEqual(first);
      expect(commands.length).toBe(1);
      expect(children.length).toBe(1);

      // The tunnel dies (and its restart is far off): connect checks the host and reopens it.
      children[0]!.kill("SIGKILL");
      yield* Effect.promise(
        () => new Promise<void>((resolve) => children[0]!.once("exit", () => resolve())),
      );
      const reopened = yield* machines.connect({ serverId: server.id });
      expect(commands.length).toBe(2);
      expect(reopened.token).toBe("tok-2");
      expect(yield* Effect.promise(() => canConnect(reopened.localPort))).toBe(true);

      // After disconnect the cache is gone too.
      yield* machines.disconnect({ serverId: server.id });
      yield* machines.connect({ serverId: server.id });
      expect(commands.length).toBe(3);
    }).pipe(Effect.provide(layer), Effect.scoped, Effect.runPromise);
    // Closing the layer closes the tunnels and empties the record.
    expect(readTunnelRegistry(registryFile)).toEqual([]);
  });
});
