// Live check of MachineSshService against a throwaway sshd container (never a real host).
// Opt-in: DJL_MACHINE_DOCKER_TEST=1 plus
//   DJL_MACHINE_DOCKER_KEY          private key the container trusts
//   DJL_MACHINE_DOCKER_KNOWN_HOSTS  `ssh-keyscan -p 2222 127.0.0.1` output
//   DJL_MACHINE_DOCKER_CONTAINER    container name for `docker exec` checks (default djl-machine-test)
// and a Linux bundle for the container's arch in apps/server/dist-bundles.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { MACHINE_WS_METHODS, ServerId, WsRpcGroup } from "@djl/contracts";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import { Effect, Layer } from "effect";
import { RpcClient, RpcSerialization } from "effect/unstable/rpc";
import * as Socket from "effect/unstable/socket/Socket";
import { describe, expect, it } from "vitest";

import { ServerSecretStoreLive } from "../src/auth/Layers/ServerSecretStore";
import { ServerConfig } from "../src/config";
import {
  makeMachineSshServiceLayer,
  MachineSshService,
} from "../src/machines/ssh/MachineSshService";
import { runMigrations } from "../src/persistence/Migrations.ts";
import { ServerRepositoryLive } from "../src/persistence/Layers/ServerRepository.ts";
import { SqlitePersistenceMemory } from "../src/persistence/Layers/Sqlite.ts";
import { ServerRepository } from "../src/persistence/Services/ServerRepository.ts";
import { SshRunner, SshRunnerLive } from "../src/servers/SshRunner";
import {
  isOurTunnelCommand,
  readProcessCommand,
  readTunnelRegistry,
  tunnelRegistryPath,
} from "../src/machines/ssh/tunnelRegistry";

const enabled = process.env.DJL_MACHINE_DOCKER_TEST === "1";
const keyPath = process.env.DJL_MACHINE_DOCKER_KEY ?? "";
const knownHostsPath = process.env.DJL_MACHINE_DOCKER_KNOWN_HOSTS ?? "";
const container = process.env.DJL_MACHINE_DOCKER_CONTAINER ?? "djl-machine-test";

const inContainer = (script: string) =>
  execFileSync("docker", ["exec", "-u", "djl", container, "sh", "-c", script], {
    encoding: "utf8",
  }).trim();

const servePids = () =>
  inContainer("pgrep -u djl -f '[s]erver/dist/index.mjs serve' || true")
    .split("\n")
    .filter(Boolean);

const canConnect = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

const waitFor = async (check: () => Promise<boolean> | boolean, timeoutMs: number) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("condition not met in time");
};

const capabilitiesOver = (localPort: number, token: string) => {
  const url = `ws://127.0.0.1:${localPort}/ws?token=${encodeURIComponent(token)}`;
  const protocol = RpcClient.layerProtocolSocket().pipe(
    Layer.provide(
      Layer.mergeAll(
        Socket.layerWebSocket(url).pipe(Layer.provide(Socket.layerWebSocketConstructorGlobal)),
        RpcSerialization.layerJson,
      ),
    ),
  );
  return Effect.gen(function* () {
    const client = yield* RpcClient.make(WsRpcGroup);
    return yield* client[MACHINE_WS_METHODS.hostCapabilities]({});
  }).pipe(Effect.provide(protocol), Effect.scoped, Effect.timeout("20 seconds"));
};

const log = (step: string, value: unknown) => console.log(`[machine-docker] ${step}`, value);

const makeLayer = () =>
  makeMachineSshServiceLayer().pipe(
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(SshRunnerLive),
    Layer.provideMerge(ServerSecretStoreLive),
    Layer.provideMerge(SqlitePersistenceMemory),
    Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "djl-machine-docker-" })),
    Layer.provide(NodeServices.layer),
  );

describe.skipIf(!enabled)("MachineSshService against the Docker sshd host", () => {
  it("inspects, installs, connects, survives the tunnel, stops, restarts and uninstalls", async () => {
    const program = Effect.gen(function* () {
      yield* runMigrations();
      const runner = yield* SshRunner;
      // Trust the container's host key in this run's own DJL known_hosts only.
      fs.appendFileSync(runner.djlKnownHostsPath, fs.readFileSync(knownHostsPath, "utf8"));
      const repository = yield* ServerRepository;
      const serverId = ServerId.makeUnsafe("docker-machine");
      yield* repository.create({
        id: serverId,
        now: Date.now(),
        input: {
          name: "docker box",
          host: "127.0.0.1",
          port: 2222,
          username: "djl",
          auth: { type: "keyPath", path: path.resolve(keyPath), hasPassphrase: false },
          tags: [],
          permissionTier: "read-only",
          notes: "",
          source: "manual",
        },
      });
      const machines = yield* MachineSshService;

      const inspected = yield* machines.inspect({ serverId });
      log("inspect", inspected);
      expect(inspected).toMatchObject({ os: "Linux", supported: true, message: null });

      const installed = yield* machines.install({ serverId });
      log("install", installed);
      expect(installed.version).toBe(inspected.bundledVersion);
      expect(inContainer("cat ~/.djl-remote/current/VERSION")).toBe(installed.version);
      expect(inContainer("stat -c %a ~/.djl/serve/owner-token ~/.djl/serve/ready.json")).toBe(
        "600\n600",
      );
      const firstPids = servePids();
      expect(firstPids.length).toBe(1);

      // Installing the same version again only makes sure it runs.
      expect((yield* machines.install({ serverId })).remotePort).toBe(installed.remotePort);
      expect(servePids()).toEqual(firstPids);

      const connected = yield* machines.connect({ serverId });
      log("connect", { localPort: connected.localPort, version: connected.version });
      expect(connected.token.length).toBeGreaterThan(10);
      // The real ssh tunnel is on record and matches what the orphan reaper looks for.
      const config = yield* ServerConfig;
      const registry = readTunnelRegistry(tunnelRegistryPath(config.baseDir));
      expect(registry.length).toBe(1);
      const sshCommand = readProcessCommand(registry[0]!.pid);
      log("recorded tunnel", { pid: registry[0]!.pid, command: sshCommand });
      expect(sshCommand !== null && isOurTunnelCommand(sshCommand, registry[0]!)).toBe(true);
      // Connecting again returns the live tunnel as-is.
      expect(yield* machines.connect({ serverId })).toEqual(connected);
      const http = yield* Effect.promise(() =>
        fetch(`http://127.0.0.1:${connected.localPort}/`).then((response) => response.status),
      );
      log("http status over tunnel", http);
      const capabilities = yield* capabilitiesOver(connected.localPort, connected.token);
      log("machine.capabilities over tunnel", capabilities);
      expect(capabilities).toMatchObject({
        machineName: "docker box",
        os: "linux",
        serveMode: true,
      });

      // Dropping every ssh session of the user: the tunnel comes back on the same local port.
      inContainer("pkill -u djl -f '[s]shd: djl' || true");
      yield* Effect.promise(() =>
        waitFor(async () => !(await canConnect(connected.localPort)), 10_000),
      );
      yield* Effect.promise(() =>
        waitFor(async () => {
          try {
            await Effect.runPromise(capabilitiesOver(connected.localPort, connected.token));
            return true;
          } catch {
            return false;
          }
        }, 45_000),
      );
      log("tunnel restarted after sshd sessions were killed", connected.localPort);
      expect(servePids()).toEqual(firstPids);

      const logs = yield* machines.logs({ serverId });
      expect(logs.text.length).toBeGreaterThan(0);
      expect(logs.text).not.toContain(connected.token);
      log("logs tail", logs.text.split("\n").slice(-5).join("\n"));

      // The server outlives the tunnel and every ssh session.
      yield* machines.disconnect({ serverId });
      yield* Effect.promise(() =>
        waitFor(async () => !(await canConnect(connected.localPort)), 10_000),
      );
      inContainer("pkill -u djl -f '[s]shd: djl' || true");
      yield* Effect.sleep("1 second");
      expect(servePids()).toEqual(firstPids);
      log(
        "serve alive after tunnel closed",
        inContainer(`ps -o pid,sid,pgid,etime,args -p ${firstPids[0]}`),
      );

      yield* machines.stop({ serverId });
      expect(servePids()).toEqual([]);
      expect((yield* machines.inspect({ serverId })).running).toBe(false);

      const reconnected = yield* machines.connect({ serverId });
      const secondPids = servePids();
      expect(secondPids.length).toBe(1);
      expect(secondPids).not.toEqual(firstPids);
      const again = yield* capabilitiesOver(reconnected.localPort, reconnected.token);
      expect(again.machineName).toBe("docker box");
      log("reconnect restarted serve", { pid: secondPids[0], localPort: reconnected.localPort });

      yield* machines.uninstall({ serverId });
      expect(servePids()).toEqual([]);
      expect(inContainer("test -e ~/.djl-remote && echo yes || echo no")).toBe("no");
      expect(inContainer("test -d ~/.djl && echo yes || echo no")).toBe("yes");
      expect(yield* Effect.promise(() => canConnect(reconnected.localPort))).toBe(false);
    });
    await program.pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);
  }, 600_000);
});
