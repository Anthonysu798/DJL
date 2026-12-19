// Live check of MachineSshService against a throwaway sshd container (never a real host).
// Opt-in: DJL_MACHINE_DOCKER_TEST=1 plus
//   DJL_MACHINE_DOCKER_KEY          private key the container trusts
//   DJL_MACHINE_DOCKER_KNOWN_HOSTS  `ssh-keyscan -p 2222 127.0.0.1` output
//   DJL_MACHINE_DOCKER_CONTAINER    container name for `docker exec` checks (default djl-machine-test)
//   DJL_MACHINE_DOCKER_BUNDLE_BASE_URL  HTTPS base the container can download dist-bundles from
// and a Linux bundle for the container's arch in apps/server/dist-bundles.
// apps/server/integration/machine-host/run.sh sets all of this up.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { MACHINE_WS_METHODS, ServerId, WsRpcGroup } from "@djl/contracts";
import { execFileSync } from "node:child_process";
import * as Crypto from "node:crypto";
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { Effect, Fiber, Layer } from "effect";
import { RpcClient, RpcSerialization } from "effect/unstable/rpc";
import * as Socket from "effect/unstable/socket/Socket";
import { describe, expect, it } from "vitest";

import { ServerSecretStoreLive } from "../src/auth/Layers/ServerSecretStore";
import { ServerConfig } from "../src/config";
import {
  makeMachineSshService,
  makeMachineSshServiceLayer,
  MachineSshService,
} from "../src/machines/ssh/MachineSshService";
import { runMigrations } from "../src/persistence/Migrations.ts";
import { ServerRepositoryLive } from "../src/persistence/Layers/ServerRepository.ts";
import { SqlitePersistenceMemory } from "../src/persistence/Layers/Sqlite.ts";
import { ServerRepository } from "../src/persistence/Services/ServerRepository.ts";
import { SshRunner, SshRunnerLive } from "../src/servers/SshRunner";
import { resolveServerBundle, type ServerBundle } from "../src/machines/ssh/serverBundle";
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
const bundleBaseUrl = process.env.DJL_MACHINE_DOCKER_BUNDLE_BASE_URL ?? "";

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

const desktopStatus = async (port: number, auth: string | null) => {
  const response = await fetch(`http://127.0.0.1:${port}/`, {
    headers: auth ? { Authorization: `Basic ${Buffer.from(auth).toString("base64")}` } : {},
  });
  // Read the body so no half-read keep-alive socket is left when the tunnel closes.
  await response.arrayBuffer();
  return response.status;
};

const log = (step: string, value: unknown) => console.log(`[machine-docker] ${step}`, value);

const makeLayer = (resolveBundle?: (arch: "x64" | "arm64" | null) => ServerBundle | null) =>
  makeMachineSshServiceLayer(resolveBundle ? { resolveBundle } : {}).pipe(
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

  // The published-bundle path: the host downloads over HTTPS and checks the SHA-256 the app
  // carries; a host that cannot download gets the same bundle uploaded over SSH.
  const publishedBundle = (arch: "x64" | "arm64" | null, urls: (file: string) => string[]) => {
    const local = arch ? resolveServerBundle(arch) : null;
    if (!local?.path) throw new Error(`No local ${arch} bundle in apps/server/dist-bundles.`);
    const sha256 = Crypto.createHash("sha256").update(fs.readFileSync(local.path)).digest("hex");
    return { ...local, sha256, urls: urls(local.fileName) };
  };

  const serverFor = (username: string, id: string) =>
    Effect.gen(function* () {
      yield* runMigrations();
      const runner = yield* SshRunner;
      fs.appendFileSync(runner.djlKnownHostsPath, fs.readFileSync(knownHostsPath, "utf8"));
      const repository = yield* ServerRepository;
      const serverId = ServerId.makeUnsafe(id);
      yield* repository.create({
        id: serverId,
        now: Date.now(),
        input: {
          name: "docker box",
          host: "127.0.0.1",
          port: 2222,
          username,
          auth: { type: "keyPath", path: path.resolve(keyPath), hasPassphrase: false },
          tags: [],
          permissionTier: "read-only",
          notes: "",
          source: "manual",
        },
      });
      return serverId;
    });
  const addServer = serverFor("djl", "docker-machine");

  it.skipIf(!bundleBaseUrl)(
    "installs a published bundle the host downloads itself",
    async () => {
      let urlsSeen: string[] = [];
      const resolve = (arch: "x64" | "arm64" | null) => {
        const bundle = publishedBundle(arch, (file) => [
          "https://bundles.test:1/unreachable.tar.gz",
          `${bundleBaseUrl}/${file}`,
        ]);
        urlsSeen = [...bundle.urls];
        // The desktop must not need the file: prove the host fetched it.
        return { ...bundle, path: null };
      };
      const program = Effect.gen(function* () {
        const serverId = yield* addServer;
        const machines = yield* MachineSshService;
        const installed = yield* machines.install({ serverId });
        log("install (host download)", { installed, urlsSeen });
        expect(inContainer("cat ~/.djl-remote/current/VERSION")).toBe(installed.version);
        expect(inContainer("ls -a ~/.djl-remote/versions | grep -c '^\\.incoming' || true")).toBe(
          "0",
        );
        expect(servePids().length).toBe(1);
        yield* machines.uninstall({ serverId });
      });
      await program.pipe(Effect.provide(makeLayer(resolve)), Effect.scoped, Effect.runPromise);
    },
    600_000,
  );

  it("uploads over SSH when the host cannot download, still checking the hash", async () => {
    const resolve = (arch: "x64" | "arm64" | null) =>
      publishedBundle(arch, () => ["https://bundles.test:1/unreachable.tar.gz"]);
    const program = Effect.gen(function* () {
      const serverId = yield* addServer;
      const machines = yield* MachineSshService;
      const installed = yield* machines.install({ serverId });
      log("install (upload fallback)", installed);
      expect(inContainer("cat ~/.djl-remote/current/VERSION")).toBe(installed.version);
      yield* machines.uninstall({ serverId });
    });
    await program.pipe(Effect.provide(makeLayer(resolve)), Effect.scoped, Effect.runPromise);
  }, 600_000);

  it("refuses a bundle whose hash does not match and leaves nothing behind", async () => {
    const resolve = (arch: "x64" | "arm64" | null) => ({
      ...publishedBundle(arch, () => ["https://bundles.test:1/unreachable.tar.gz"]),
      sha256: "0".repeat(64),
    });
    const program = Effect.gen(function* () {
      const serverId = yield* addServer;
      const machines = yield* MachineSshService;
      const exit = yield* Effect.exit(machines.install({ serverId }));
      log("install (bad hash)", exit._tag);
      expect(exit._tag).toBe("Failure");
      expect(inContainer("test -e ~/.djl-remote/current && echo yes || echo no")).toBe("no");
      expect(inContainer("ls -A ~/.djl-remote/versions | wc -l")).toBe("0");
    });
    await program.pipe(Effect.provide(makeLayer(resolve)), Effect.scoped, Effect.runPromise);
  }, 600_000);

  // Real downloads from nodejs.org and registry.npmjs.org into the container, as the SSH user,
  // with no sudo: Node.js and Codex install, git is skipped, and DJL's PATH sees them.
  it("installs agent tools without sudo and reports git as needing it", async () => {
    const program = Effect.gen(function* () {
      const serverId = yield* addServer;
      const machines = yield* MachineSshService;
      const before = yield* machines.tools({ serverId });
      log("tools before", before);
      expect(before.sudo).toBe("password"); // sudo is installed, but djl may not use it
      const after = yield* machines.installTools({ serverId, tools: ["codex", "git"] });
      log("tools after", after);
      expect(after.node).toMatch(/^\d+\.\d+\.\d+$/);
      expect(after.npm).not.toBeNull();
      expect(after.codex).not.toBeNull();
      expect(after.git).toBeNull();
      expect(after.skipped).toEqual(["git"]);
      // Installed in the user's home, not system-wide, and no dotfile was written.
      expect(inContainer("test -x ~/.djl-remote/tools/npm-global/bin/codex && echo yes")).toBe(
        "yes",
      );
      expect(inContainer("test -e ~/.npmrc && echo yes || echo no")).toBe("no");
      expect(inContainer("command -v node || echo none")).toBe("none");
    });
    await program.pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);
  }, 900_000);

  // Take control as "ops", whose sudo asks for a password: KasmVNC + XFCE from the real package
  // sources, a desktop that answers only through DJL's tunnel and only to this session's password.
  it("sets up Take control with password sudo and serves the desktop only through the tunnel", async () => {
    const sudoPassword = "djl-e2e-sudo-only"; // The container's fixture password.
    const asRoot = (script: string) =>
      execFileSync("docker", ["exec", container, "sh", "-c", script], { encoding: "utf8" }).trim();
    // A drawn desktop has XFCE's window manager and desktop running, started with no trace of
    // the SSH login's session bus (root's made XFCE hang on a black screen).
    const expectDesktopDrawn = () =>
      Effect.promise(async () => {
        for (let tries = 0; ; tries += 1) {
          const parts = asRoot("ps -u djl-desktop -o comm= | sort -u").split("\n");
          if (["xfwm4", "xfdesktop", "xfce4-panel"].every((part) => parts.includes(part))) break;
          if (tries > 60) throw new Error(`XFCE did not come up: ${parts.join(", ")}`);
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
        // Only the owner may read a process's environment inside the container.
        const env = execFileSync(
          "docker",
          [
            "exec",
            "-u",
            "djl-desktop",
            container,
            "sh",
            "-c",
            "tr '\\0' '\\n' < /proc/$(pgrep -u djl-desktop -x xfce4-session)/environ",
          ],
          { encoding: "utf8" },
        );
        expect(env).not.toContain("/run/user/0");
        expect(env).toContain("HOME=/home/djl-desktop");
      });
    const program = Effect.gen(function* () {
      const serverId = yield* serverFor("ops", "docker-ops");
      const machines = yield* MachineSshService;
      const before = yield* machines.desktopInspect({ serverId });
      log("desktop before", before);
      expect(before).toMatchObject({
        sudo: "password",
        installedVersion: null,
        unsupportedReason: null,
      });

      const refused = yield* machines
        .desktopInstall({ serverId, sudoPassword: "not-the-password" })
        .pipe(Effect.flip);
      expect(refused.message).toContain("sudo refused the password");

      const installed = yield* machines.desktopInstall({ serverId, sudoPassword });
      log("desktop after", installed);
      expect(installed.installedVersion).toBe("1.5.2-1");
      // The sudo password went to sudo's stdin only: not in any file DJL could have written.
      expect(asRoot(`grep -rl ${sudoPassword} /home /tmp /etc /root 2>/dev/null || true`)).toBe("");
      expect(asRoot("cat /etc/sudoers.d/djl-desktop")).toContain(
        "ops ALL=(djl-desktop) NOPASSWD: /usr/local/lib/djl-desktop/session",
      );
      expect(asRoot("stat -c '%U %a' /usr/local/lib/djl-desktop/session")).toBe("root 755");

      const first = yield* machines.desktopStart({ serverId });
      yield* expectDesktopDrawn();
      expect(yield* Effect.promise(() => desktopStatus(first.localPort, null))).toBe(401);
      expect(
        yield* Effect.promise(() => desktopStatus(first.localPort, `${first.username}:wrong`)),
      ).toBe(401);
      expect(
        yield* Effect.promise(() =>
          desktopStatus(first.localPort, `${first.username}:${first.password}`),
        ),
      ).toBe(200);
      // Runs as the unprivileged desktop user, who has no sudo; nothing listens beyond localhost
      // except sshd.
      expect(asRoot("ps -o user:32= -C Xvnc | sort -u")).toBe("djl-desktop");
      expect(asRoot("sudo -l -U djl-desktop 2>&1")).toContain("not allowed");
      const listeners = asRoot("ss -ltnH | awk '{print $4}'").split("\n");
      log("listeners", listeners);
      for (const address of listeners) {
        if (address.endsWith(":22")) continue;
        expect(address).toMatch(/^(127\.0\.0\.1|\[::1\]|::1):/);
      }
      // ops may run the helper as djl-desktop and nothing else.
      expect(() =>
        execFileSync(
          "docker",
          ["exec", "-u", "ops", container, "sudo", "-n", "-u", "djl-desktop", "id"],
          {
            stdio: "pipe",
          },
        ),
      ).toThrow();

      // Rejoining keeps the session and replaces the password.
      const second = yield* machines.desktopStart({ serverId });
      expect(second.localPort).toBe(first.localPort);
      expect(second.password).not.toBe(first.password);
      expect(
        yield* Effect.promise(() =>
          desktopStatus(second.localPort, `${first.username}:${first.password}`),
        ),
      ).toBe(401);

      // Closing the viewer closes the tunnel and locks the session; it keeps running.
      yield* machines.desktopLock({ serverId });
      const tunnelOpen = yield* Effect.promise(() =>
        desktopStatus(second.localPort, `djl:${second.password}`).then(
          () => true,
          () => false,
        ),
      );
      expect(tunnelOpen).toBe(false);
      const port = asRoot("cat /home/djl-desktop/.vnc/djl-port");
      const staleLogin = `djl:${second.password}`;
      expect(
        asRoot(
          `curl -s -o /dev/null -w '%{http_code}' --user ${staleLogin} http://127.0.0.1:${port}/`,
        ),
      ).toBe("401");
      expect(asRoot("pgrep -c -x Xvnc || true")).toBe("1");

      yield* machines.desktopStop({ serverId });
      expect(asRoot("pgrep -c -x Xvnc || true")).toBe("0");

      // Take control from a root login: the desktop still runs as djl-desktop, and draws.
      const rootId = yield* serverFor("root", "docker-root");
      const asRootLogin = yield* machines.desktopInspect({ serverId: rootId });
      expect(asRootLogin.sudo).toBe("root");
      const rootSession = yield* machines.desktopStart({ serverId: rootId });
      yield* expectDesktopDrawn();
      expect(asRoot("ps -o user:32= -C Xvnc | sort -u")).toBe("djl-desktop");
      expect(
        yield* Effect.promise(() =>
          desktopStatus(rootSession.localPort, `${rootSession.username}:${rootSession.password}`),
        ),
      ).toBe(200);
      // A session whose desktop died is replaced on the next start, not rejoined black.
      asRoot("pkill -u djl-desktop -x xfce4-session; sleep 1");
      const restarted = yield* machines.desktopStart({ serverId: rootId });
      yield* expectDesktopDrawn();
      expect(
        yield* Effect.promise(() =>
          desktopStatus(restarted.localPort, `${restarted.username}:${restarted.password}`),
        ),
      ).toBe(200);
      yield* machines.desktopStop({ serverId: rootId });
      expect(asRoot("pgrep -c -x Xvnc || true")).toBe("0");

      yield* machines.desktopRemove({ serverId, sudoPassword });
      expect(
        asRoot("ls /etc/sudoers.d/djl-desktop /usr/local/lib/djl-desktop 2>&1 || true"),
      ).toContain("No such file");
      expect(asRoot("id djl-desktop 2>&1 || true")).toContain("no such user");
      const removed = yield* machines.desktopInspect({ serverId });
      expect(removed.installedVersion).toBeNull();
    });
    await program.pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);
  }, 1_200_000);
  // DJL quits while the desktop installs: the install goes on on the server, and the next DJL
  // finds it, waits for it and reports it once.
  it("keeps a desktop setup running when DJL quits mid-install and reports it after relaunch", async () => {
    const sudoPassword = "djl-e2e-sudo-only"; // The container's fixture password.
    const asRoot = (script: string) =>
      execFileSync("docker", ["exec", container, "sh", "-c", script], { encoding: "utf8" }).trim();
    const jobsFile = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), "djl-machine-jobs-e2e-")),
      "jobs.json",
    );
    const program = Effect.gen(function* () {
      const serverId = yield* serverFor("ops", "docker-ops-relaunch");

      // First DJL: start the setup, then quit once apt is busy on the server.
      yield* Effect.scoped(
        Effect.gen(function* () {
          const first = yield* makeMachineSshService({ jobsFile, jobPollMs: 1_000 });
          const install = yield* Effect.forkChild(first.desktopInstall({ serverId, sudoPassword }));
          yield* Effect.promise(() =>
            waitFor(() => asRoot("pgrep -x apt-get >/dev/null && echo y || true") === "y", 180_000),
          );
          const { jobs } = yield* first.jobs();
          log("jobs before quit", jobs);
          expect(jobs).toEqual([
            expect.objectContaining({ kind: "desktop", state: "running", unattended: false }),
          ]);
          yield* Fiber.interrupt(install);
        }),
      );
      // DJL is gone; apt is still working on the server.
      expect(asRoot("pgrep -x apt-get >/dev/null && echo y || echo n")).toBe("y");
      expect(asRoot("ls /home/ops/.djl-remote/jobs")).toMatch(/^desktop-[0-9a-f]{32}$/);

      // Second DJL: finds the setup it did not start and waits for it.
      yield* Effect.scoped(
        Effect.gen(function* () {
          const second = yield* makeMachineSshService({ jobsFile, jobPollMs: 1_000 });
          const resumed = (yield* second.jobs()).jobs;
          expect(resumed).toEqual([
            expect.objectContaining({ kind: "desktop", state: "running", unattended: true }),
          ]);
          const id = resumed[0]!.id;
          yield* Effect.promise(() =>
            waitFor(
              () =>
                Effect.runPromise(second.jobs()).then((result) =>
                  result.jobs.some((job) => job.id === id && job.state !== "running"),
                ),
              900_000,
            ),
          );
          const finished = (yield* second.jobs()).jobs.find((job) => job.id === id);
          log("job after relaunch", finished);
          expect(finished).toMatchObject({ state: "succeeded", notified: false, unattended: true });
          const installed = yield* second.desktopInspect({ serverId });
          expect(installed.installedVersion).toBe("1.5.2-1");
          // The job's folder on the server is gone once DJL has the result.
          expect(asRoot("ls /home/ops/.djl-remote/jobs | wc -l")).toBe("0");

          // The app reports it once.
          yield* second.acknowledgeJob({ id });
          expect((yield* second.jobs()).jobs[0]?.notified).toBe(true);

          // And the desktop it set up works.
          const session = yield* second.desktopStart({ serverId });
          expect(
            yield* Effect.promise(() =>
              desktopStatus(session.localPort, `${session.username}:${session.password}`),
            ),
          ).toBe(200);
          yield* second.desktopStop({ serverId });
          yield* second.desktopRemove({ serverId, sudoPassword });
        }),
      );
    });
    await program.pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);
  }, 1_800_000);
});
