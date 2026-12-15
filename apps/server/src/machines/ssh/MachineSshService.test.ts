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

function makeHarness() {
  const commands: string[] = [];
  let tokenCounter = 0;
  const runner: SshRunnerShape = {
    run: (input) => {
      commands.push(input.command);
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
    resolveBundle: () => null,
    tunnelRegistryFile: registryFile,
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
  return { layer, commands, children, registryFile };
}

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
