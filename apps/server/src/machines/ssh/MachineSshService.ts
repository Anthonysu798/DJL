// FILE: MachineSshService.ts
// Purpose: Installs, starts, tunnels to, stops and removes DJL on a saved SSH server (Settings ›
//          Servers), using the Servers registry's ssh auth, askpass and known_hosts.
// Layer: Machines SSH service

import type {
  MachineSshByServerInput,
  MachineSshConnectResult,
  MachineSshInspectResult,
  MachineSshInstallResult,
  MachineSshLogsResult,
  MachineSshToolsInstallInput,
  MachineSshToolsResult,
  MachineSshDesktopInspectResult,
  MachineSshDesktopStartResult,
  MachineSshDesktopSudoInput,
  MachineSshJobAckInput,
  MachineSshJobsResult,
  MachineSshPhonePairingsResult,
  ServerRecord,
  ServerSecretKind,
} from "@djl/contracts";
import * as Crypto from "node:crypto";
import * as path from "node:path";

import { Data, Effect, Layer, Option, ServiceMap } from "effect";

import { ServerSecretStore } from "../../auth/Services/ServerSecretStore";
import { ServerConfig } from "../../config";
import { ServerRepository } from "../../persistence/Services/ServerRepository.ts";
import { readServerSecret } from "../../servers/secrets";
import { SshRunner } from "../../servers/SshRunner";
import {
  buildEnsureRunningCommand,
  buildInspectCommand,
  buildInstallCommand,
  INSTALL_EXIT_NO_DOWNLOAD,
  buildLogsCommand,
  buildStopCommand,
  buildTunnelOptions,
  buildUninstallCommand,
  parseInspectOutput,
  parseStartOutput,
  redactLogText,
  type RemoteInspection,
  unsupportedHostMessage,
} from "./remoteCommands";
import {
  ensureLocalBundle,
  NO_BUNDLE_MESSAGE,
  resolveServerBundle,
  type ServerBundle,
} from "./serverBundle";
import { readMachinePhonePairing } from "./phonePairings";
import {
  buildDesktopInspectCommand,
  buildDesktopInstallCommand,
  buildDesktopRemoveCommand,
  buildDesktopSessionCommand,
  DESKTOP_LOGIN,
  isValidSessionPassword,
  KASMVNC_VERSION,
  parseDesktopInspect,
  parseDesktopSession,
} from "./remoteDesktop";
import {
  buildToolsInspectCommand,
  buildToolsInstallCommand,
  parseToolsReport,
} from "./remoteTools";
import { MachineJobs, MachineJobServerGoneError, jobFailureMessage } from "./machineJobs";
import {
  buildJobCleanupCommand,
  buildJobStartCommand,
  buildJobStatusCommand,
  type MachineJobKind,
} from "./remoteJobs";
import { canConnect, SshTunnelManager } from "./sshTunnel";
import { reapOrphanTunnels, tunnelRegistryPath, writeTunnelRegistry } from "./tunnelRegistry";

export class MachineSshError extends Data.TaggedError("MachineSshError")<{
  readonly message: string;
  readonly cause?: unknown;
  /** The remote script's exit status, when it ran and failed. */
  readonly exitCode?: number;
}> {}

export interface MachineSshServiceShape {
  readonly inspect: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshInspectResult, MachineSshError>;
  readonly install: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshInstallResult, MachineSshError>;
  readonly connect: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshConnectResult, MachineSshError>;
  readonly disconnect: (input: MachineSshByServerInput) => Effect.Effect<void>;
  readonly stop: (input: MachineSshByServerInput) => Effect.Effect<void, MachineSshError>;
  readonly logs: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshLogsResult, MachineSshError>;
  readonly uninstall: (input: MachineSshByServerInput) => Effect.Effect<void, MachineSshError>;
  /** Node.js, npm, git and the agent CLIs on the host. */
  readonly tools: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshToolsResult, MachineSshError>;
  /** Installs agent tools under ~/.djl-remote/tools; restarts DJL there so its agents see them. */
  readonly installTools: (
    input: MachineSshToolsInstallInput,
  ) => Effect.Effect<MachineSshToolsResult, MachineSshError>;
  /** Take control: what the host is and whether the remote desktop is set up there. */
  readonly desktopInspect: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshDesktopInspectResult, MachineSshError>;
  readonly desktopInstall: (
    input: MachineSshDesktopSudoInput,
  ) => Effect.Effect<MachineSshDesktopInspectResult, MachineSshError>;
  /** Starts (or rejoins) the desktop with a fresh password and tunnels to it. */
  readonly desktopStart: (
    input: MachineSshByServerInput,
  ) => Effect.Effect<MachineSshDesktopStartResult, MachineSshError>;
  /** The viewer closed: replace the password and close the tunnel; the session lives on. */
  readonly desktopLock: (input: MachineSshByServerInput) => Effect.Effect<void, MachineSshError>;
  readonly desktopStop: (input: MachineSshByServerInput) => Effect.Effect<void, MachineSshError>;
  readonly desktopRemove: (
    input: MachineSshDesktopSudoInput,
  ) => Effect.Effect<void, MachineSshError>;
  /** Pairing codes of the machines connected now; one that does not answer is left out. */
  readonly phonePairings: () => Effect.Effect<MachineSshPhonePairingsResult>;
  /** Setup jobs on servers, including ones still running from before DJL last quit. */
  readonly jobs: () => Effect.Effect<MachineSshJobsResult>;
  /** The app told the user how a job ended. */
  readonly acknowledgeJob: (input: MachineSshJobAckInput) => Effect.Effect<void>;
}

export class MachineSshService extends ServiceMap.Service<
  MachineSshService,
  MachineSshServiceShape
>()("djl/machines/ssh/MachineSshService") {}

export interface MachineSshServiceOptions {
  /** Overrides bundle lookup (tests). */
  readonly resolveBundle?: (arch: RemoteInspection["bundleArch"]) => ServerBundle | null;
  readonly tunnels?: SshTunnelManager;
  /** Where live tunnel pids are recorded; default <baseDir>/machines/tunnels.json. */
  readonly tunnelRegistryFile?: string;
  /** Downloads a published bundle to this computer for hosts that cannot (tests). */
  readonly ensureLocalBundle?: (bundle: ServerBundle) => Promise<string>;
  /** Where setup jobs are recorded; default <baseDir>/machines/jobs.json. */
  readonly jobsFile?: string;
  /** Between job status checks (tests shorten it). */
  readonly jobPollMs?: number;
}

const INSPECT_TIMEOUT_MS = 30_000;
const START_TIMEOUT_MS = 90_000;
const STOP_TIMEOUT_MS = 45_000;
const INSTALL_TIMEOUT_MS = 30 * 60_000;

/** The secret ssh needs through askpass for this auth method, if any. */
export function askpassSecretKind(auth: ServerRecord["auth"]): ServerSecretKind | null {
  if (auth.type === "password") return "password";
  if ((auth.type === "keyPath" || auth.type === "importedKey") && auth.hasPassphrase) {
    return "passphrase";
  }
  return null;
}

function outcomeMessage(outcome: string, detail: string | undefined): string {
  switch (outcome) {
    case "host-key-unknown":
      return "This server's host key is not trusted yet. Test the connection in Settings › Servers and trust it first.";
    case "host-key-changed":
      return "This server's host key changed. Check the server, then trust the new key in Settings › Servers.";
    case "auth-failed":
      return `SSH sign-in failed${detail ? `: ${detail}` : "."}`;
    case "unreachable":
      return `The server is unreachable${detail ? `: ${detail}` : "."}`;
    case "timeout":
      return "The server took too long to answer.";
    default:
      return detail || "The command failed on the server.";
  }
}

const desktopTunnelKey = (serverId: string) => `${serverId}:desktop`;

// The sudo password, when there is one, goes to the script's stdin and nowhere else.
const sudoStdin = (sudoPassword: string | undefined) =>
  sudoPassword ? { stdinText: `${sudoPassword.replace(/[\r\n]/g, "")}\n` } : {};

export const makeMachineSshService = (options: MachineSshServiceOptions = {}) =>
  Effect.gen(function* () {
    const repository = yield* ServerRepository;
    const secretStore = yield* ServerSecretStore;
    const runner = yield* SshRunner;
    const config = yield* ServerConfig;
    const resolveBundle = options.resolveBundle ?? ((arch) => resolveServerBundle(arch));
    const tunnels =
      options.tunnels ??
      new SshTunnelManager({ log: (message) => Effect.runFork(Effect.logDebug(message)) });

    // A backend that was SIGKILLed left its tunnels running: kill the ones it recorded.
    const registryFile = options.tunnelRegistryFile ?? tunnelRegistryPath(config.baseDir);
    const reaped = yield* Effect.sync(() => reapOrphanTunnels(registryFile)).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Could not clean up orphaned SSH tunnels", cause).pipe(Effect.as([])),
      ),
    );
    if (reaped.length > 0) yield* Effect.logInfo(`Killed ${reaped.length} orphaned SSH tunnel(s)`);
    tunnels.setLiveTunnelsListener((live) => writeTunnelRegistry(registryFile, live));

    // Tunnels never outlive this backend: closed with the layer and, failing that, at exit.
    const closeAll = () => tunnels.closeAll();
    process.once("exit", closeAll);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        process.removeListener("exit", closeAll);
        closeAll();
        tunnels.setLiveTunnelsListener(null);
        try {
          writeTunnelRegistry(registryFile, []);
        } catch {
          // Best effort; the next start reaps whatever is left.
        }
      }),
    );

    // What the last connect returned per server, reused while its tunnel is alive.
    const connected = new Map<string, MachineSshConnectResult>();

    const fail = (message: string, cause?: unknown, exitCode?: number | null) =>
      new MachineSshError({
        message,
        ...(cause === undefined ? {} : { cause }),
        ...(typeof exitCode === "number" ? { exitCode } : {}),
      });
    const bundleCacheDir = path.join(config.baseDir, "machines", "bundles");
    const localBundle =
      options.ensureLocalBundle ??
      ((bundle: ServerBundle) => ensureLocalBundle(bundle, bundleCacheDir));

    const loadServer = (serverId: MachineSshByServerInput["serverId"]) =>
      repository.getById(serverId).pipe(
        Effect.mapError((cause) => fail("Could not read the saved server.", cause)),
        Effect.flatMap(
          Option.match({
            onNone: () =>
              Effect.fail(fail("That server is no longer saved in Settings › Servers.")),
            onSome: Effect.succeed,
          }),
        ),
      );

    const secretFor = (server: ServerRecord) => {
      const kind = askpassSecretKind(server.auth);
      if (kind === null) return Effect.succeed<string | null>(null);
      return readServerSecret(secretStore, server.id, kind).pipe(
        Effect.mapError((cause) => fail("Could not read the server's saved secret.", cause)),
      );
    };

    const runRemote = (
      server: ServerRecord,
      command: string,
      runOptions: {
        readonly timeoutMs: number;
        readonly stdinFile?: string;
        readonly stdinText?: string;
      },
    ) =>
      Effect.gen(function* () {
        const secret = yield* secretFor(server);
        const result = yield* runner
          .run({ server, command, secret, ...runOptions })
          .pipe(Effect.mapError((cause) => fail(cause.message, cause)));
        if (result.outcome !== "ok") {
          return yield* Effect.fail(
            fail(outcomeMessage(result.outcome, result.message), undefined, result.exitCode),
          );
        }
        return result.stdout;
      });

    const inspectHost = (server: ServerRecord) =>
      runRemote(server, buildInspectCommand(), { timeoutMs: INSPECT_TIMEOUT_MS }).pipe(
        Effect.map(parseInspectOutput),
      );

    const ensureRunning = (server: ServerRecord) =>
      Effect.gen(function* () {
        const stdout = yield* runRemote(
          server,
          buildEnsureRunningCommand({ machineName: server.name }),
          { timeoutMs: START_TIMEOUT_MS },
        );
        const output = parseStartOutput(stdout);
        if (!output.ready) return yield* Effect.fail(fail("djl serve did not report its port."));
        return { ...output, ready: output.ready };
      });

    const openTunnel = (server: ServerRecord, remotePort: number, key: string = server.id) =>
      Effect.tryPromise({
        try: () =>
          tunnels.open(key, {
            remotePort,
            // Re-read the server and its secret for every (re)start: either may have changed.
            prepare: (localPort) =>
              Effect.runPromise(
                Effect.gen(function* () {
                  const current = yield* loadServer(server.id);
                  const secret = yield* secretFor(current);
                  const prepared = yield* runner
                    .prepare({
                      server: current,
                      command: null,
                      extraOptions: buildTunnelOptions({ localPort, remotePort }),
                      secret,
                    })
                    .pipe(Effect.mapError((cause) => fail(cause.message, cause)));
                  return {
                    command: prepared.sshCommand,
                    args: prepared.args,
                    env: prepared.env,
                    redactions: prepared.redactions,
                    cleanup: () => Effect.runPromise(prepared.cleanup),
                  };
                }),
              ),
          }),
        catch: (cause) =>
          fail(cause instanceof Error ? cause.message : "Could not open the SSH tunnel.", cause),
      });

    // Long setups run as jobs on the server: quitting DJL or losing the connection does not stop
    // them, and the next start checks them again (machineJobs.ts).
    const runEffect = <A>(effect: Effect.Effect<A, MachineSshError>) =>
      Effect.runPromise(
        Effect.match(effect, {
          onFailure: (error) => ({ ok: false as const, error }),
          onSuccess: (value) => ({ ok: true as const, value }),
        }),
      ).then((result) => {
        if (result.ok) return result.value;
        throw new Error(result.error.message);
      });
    const jobs = new MachineJobs({
      file: options.jobsFile ?? path.join(config.baseDir, "machines", "jobs.json"),
      ...(options.jobPollMs === undefined ? {} : { pollMs: options.jobPollMs }),
      log: (message) => Effect.runFork(Effect.logWarning(message)),
      remote: {
        start: (serverId, jobId, command, stdinText) =>
          runEffect(
            Effect.gen(function* () {
              const server = yield* loadServer(serverId as MachineSshByServerInput["serverId"]);
              const stdout = yield* runRemote(server, buildJobStartCommand({ jobId, command }), {
                timeoutMs: START_TIMEOUT_MS,
                // Always some stdin, so the job never waits on a terminal.
                stdinText: stdinText ?? "\n",
              });
              if (!stdout.includes("DJL_JOB started")) {
                return yield* Effect.fail(fail("The server did not start the setup."));
              }
            }),
          ),
        status: async (serverId, jobId) => {
          const found = await Effect.runPromise(
            repository
              .getById(serverId as MachineSshByServerInput["serverId"])
              .pipe(Effect.orElseSucceed(() => null)),
          );
          // Only a server that is no longer saved ends the job; a read error is retried.
          if (found !== null && Option.isNone(found)) {
            throw new MachineJobServerGoneError("That server is no longer saved.");
          }
          const server = await runEffect(
            loadServer(serverId as MachineSshByServerInput["serverId"]),
          );
          return runEffect(
            runRemote(server, buildJobStatusCommand(jobId), { timeoutMs: INSPECT_TIMEOUT_MS }),
          );
        },
        cleanup: (serverId, jobId) =>
          runEffect(
            Effect.gen(function* () {
              const server = yield* loadServer(serverId as MachineSshByServerInput["serverId"]);
              yield* runRemote(server, buildJobCleanupCommand(jobId), {
                timeoutMs: INSPECT_TIMEOUT_MS,
              });
            }),
          ),
      },
    });
    yield* Effect.addFinalizer(() => Effect.sync(() => jobs.dispose()));

    /** Runs `command` as a job (or joins the one of this kind running there); its stdout. */
    const runJob = (
      server: ServerRecord,
      kind: MachineJobKind,
      command: string,
      jobOptions: { readonly stdinText?: string } = {},
    ) =>
      Effect.gen(function* () {
        const id = yield* Effect.tryPromise({
          try: () =>
            jobs.start({
              serverId: server.id,
              serverName: server.name,
              kind,
              command,
              ...(jobOptions.stdinText === undefined ? {} : { stdinText: jobOptions.stdinText }),
            }),
          catch: (cause) =>
            fail(cause instanceof Error ? cause.message : "Could not start the setup.", cause),
        });
        // Interrupted (the app went away): the job runs on, and the app hears of it later.
        const outcome = yield* Effect.tryPromise({
          try: (signal) => jobs.wait(id, { timeoutMs: INSTALL_TIMEOUT_MS, signal }),
          catch: (cause) =>
            fail(cause instanceof Error ? cause.message : "The setup failed.", cause),
        });
        if (outcome.exitCode !== 0) {
          return yield* Effect.fail(fail(jobFailureMessage(outcome), undefined, outcome.exitCode));
        }
        return outcome.out;
      });

    const inspect: MachineSshServiceShape["inspect"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const inspection = yield* inspectHost(server);
        const unsupported = unsupportedHostMessage(inspection);
        const bundle = resolveBundle(inspection.bundleArch);
        return {
          os: inspection.os,
          arch: inspection.arch,
          supported: unsupported === null,
          installedVersion: inspection.installedVersion,
          running: inspection.running,
          bundledVersion: bundle?.version ?? "",
          message: unsupported ?? (bundle ? null : NO_BUNDLE_MESSAGE),
        } satisfies MachineSshInspectResult;
      });

    const install: MachineSshServiceShape["install"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const inspection = yield* inspectHost(server);
        const unsupported = unsupportedHostMessage(inspection);
        if (unsupported) return yield* Effect.fail(fail(unsupported));
        const bundle = resolveBundle(inspection.bundleArch);
        if (!bundle) return yield* Effect.fail(fail(NO_BUNDLE_MESSAGE));

        let remotePort: number;
        if (inspection.installedVersion === bundle.version) {
          remotePort = (yield* ensureRunning(server)).ready.port;
        } else {
          yield* Effect.logInfo(`Installing DJL ${bundle.version} on server ${server.id}`);
          const base = { version: bundle.version, machineName: server.name, sha256: bundle.sha256 };
          // The host downloads the published bundle itself; one that cannot (no route to the
          // mirrors, no curl or wget) gets it uploaded over SSH from this computer instead.
          const downloaded =
            bundle.urls.length === 0
              ? null
              : yield* runJob(
                  server,
                  "install",
                  buildInstallCommand({ ...base, urls: bundle.urls }),
                ).pipe(
                  Effect.catchIf(
                    (error) => error.exitCode === INSTALL_EXIT_NO_DOWNLOAD,
                    () =>
                      Effect.logInfo(
                        `Server ${server.id} could not download the bundle; uploading it over SSH`,
                      ).pipe(Effect.as(null)),
                  ),
                );
          const stdout =
            downloaded ??
            (yield* Effect.gen(function* () {
              const file = yield* Effect.tryPromise({
                try: () => localBundle(bundle),
                catch: (cause) =>
                  fail(cause instanceof Error ? cause.message : "Could not get the bundle.", cause),
              });
              return yield* runRemote(server, buildInstallCommand({ ...base, urls: [] }), {
                timeoutMs: INSTALL_TIMEOUT_MS,
                stdinFile: file,
              });
            }));
          const ready = parseStartOutput(stdout).ready;
          if (!ready) return yield* Effect.fail(fail("djl serve did not report its port."));
          remotePort = ready.port;
        }
        // An open tunnel follows the server to its new port, on the same local port; the next
        // connect re-reads the token and version.
        connected.delete(server.id);
        if (tunnels.get(server.id)) yield* openTunnel(server, remotePort);
        return { version: bundle.version, remotePort } satisfies MachineSshInstallResult;
      });

    const forget = (serverId: string) => {
      connected.delete(serverId);
      tunnels.close(serverId);
    };

    // Idempotent: the desktop calls it again on reconnect, failed health checks and restarts.
    const connect: MachineSshServiceShape["connect"] = ({ serverId }) =>
      Effect.gen(function* () {
        const previous = connected.get(serverId);
        const tunnel = tunnels.get(serverId);
        if (previous && tunnel?.alive && tunnel.localPort === previous.localPort) {
          const reachable = yield* Effect.promise(() => canConnect(tunnel.localPort));
          if (reachable) return previous;
        }
        const server = yield* loadServer(serverId);
        const started = yield* ensureRunning(server);
        if (!started.token) return yield* Effect.fail(fail("djl serve wrote no owner token."));
        const { localPort } = yield* openTunnel(server, started.ready.port);
        const result = {
          localPort,
          token: started.token,
          version: started.installedVersion ?? started.ready.version ?? "",
        } satisfies MachineSshConnectResult;
        connected.set(serverId, result);
        return result;
      });

    const disconnect: MachineSshServiceShape["disconnect"] = ({ serverId }) =>
      Effect.sync(() => forget(serverId));

    const stop: MachineSshServiceShape["stop"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        forget(serverId);
        yield* runRemote(server, buildStopCommand(), { timeoutMs: STOP_TIMEOUT_MS });
      });

    const logs: MachineSshServiceShape["logs"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const stdout = yield* runRemote(server, buildLogsCommand(), {
          timeoutMs: INSPECT_TIMEOUT_MS,
        });
        return { text: redactLogText(stdout) } satisfies MachineSshLogsResult;
      });

    const uninstall: MachineSshServiceShape["uninstall"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        forget(serverId);
        yield* runRemote(server, buildUninstallCommand(), { timeoutMs: STOP_TIMEOUT_MS });
      });

    const toToolsResult = (stdout: string): MachineSshToolsResult => {
      const { packageManager: _packageManager, ...report } = parseToolsReport(stdout);
      return { ...report, skipped: [...report.skipped] };
    };

    const tools: MachineSshServiceShape["tools"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const stdout = yield* runRemote(server, buildToolsInspectCommand(), {
          timeoutMs: INSPECT_TIMEOUT_MS,
        });
        return toToolsResult(stdout);
      });

    const installTools: MachineSshServiceShape["installTools"] = ({ serverId, tools: wanted }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        yield* Effect.logInfo(`Installing ${wanted.join(", ")} on server ${server.id}`);
        const stdout = yield* runJob(
          server,
          "tools",
          buildToolsInstallCommand({ tools: wanted, machineName: server.name }),
        );
        // DJL restarted with the new PATH: its token and port may have changed.
        if (stdout.includes("DJL_STEP restart")) forget(serverId);
        return toToolsResult(stdout);
      });

    const desktopInspect: MachineSshServiceShape["desktopInspect"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const report = parseDesktopInspect(
          yield* runRemote(server, buildDesktopInspectCommand(), { timeoutMs: INSPECT_TIMEOUT_MS }),
        );
        return {
          prettyName: report.prettyName,
          arch: report.arch,
          sudo: report.sudo,
          memMb: report.memMb,
          freeMb: report.freeMb,
          installedVersion: report.helperInstalled ? report.installedVersion : null,
          pinnedVersion: KASMVNC_VERSION,
          unsupportedReason: report.helperInstalled ? null : report.unsupportedReason,
        };
      });

    const desktopInstall: MachineSshServiceShape["desktopInstall"] = ({ serverId, sudoPassword }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        yield* Effect.logInfo(`Installing the remote desktop on server ${server.id}`);
        yield* runJob(server, "desktop", buildDesktopInstallCommand(), sudoStdin(sudoPassword));
        return yield* desktopInspect({ serverId });
      });

    const desktopStart: MachineSshServiceShape["desktopStart"] = ({ serverId }) =>
      Effect.gen(function* () {
        const server = yield* loadServer(serverId);
        const password = Crypto.randomBytes(32)
          .toString("base64url")
          .replace(/[-_]/g, "")
          .slice(0, 32);
        if (!isValidSessionPassword(password)) {
          return yield* Effect.fail(fail("Could not make a session password."));
        }
        const stdout = yield* runRemote(server, buildDesktopSessionCommand("start"), {
          timeoutMs: START_TIMEOUT_MS,
          stdinText: `${password}\n`,
        });
        const session = parseDesktopSession(stdout);
        if (!session)
          return yield* Effect.fail(fail("The remote desktop did not report its port."));
        const { localPort } = yield* openTunnel(server, session.port, desktopTunnelKey(serverId));
        return { localPort, username: DESKTOP_LOGIN, password };
      });

    const desktopLock: MachineSshServiceShape["desktopLock"] = ({ serverId }) =>
      Effect.gen(function* () {
        tunnels.close(desktopTunnelKey(serverId));
        const server = yield* loadServer(serverId);
        yield* runRemote(server, buildDesktopSessionCommand("lock"), {
          timeoutMs: STOP_TIMEOUT_MS,
        });
      });

    const desktopStop: MachineSshServiceShape["desktopStop"] = ({ serverId }) =>
      Effect.gen(function* () {
        tunnels.close(desktopTunnelKey(serverId));
        const server = yield* loadServer(serverId);
        yield* runRemote(server, buildDesktopSessionCommand("stop"), {
          timeoutMs: STOP_TIMEOUT_MS,
        });
      });

    const desktopRemove: MachineSshServiceShape["desktopRemove"] = ({ serverId, sudoPassword }) =>
      Effect.gen(function* () {
        tunnels.close(desktopTunnelKey(serverId));
        const server = yield* loadServer(serverId);
        yield* runRemote(server, buildDesktopRemoveCommand(), {
          timeoutMs: INSTALL_TIMEOUT_MS,
          ...sudoStdin(sudoPassword),
        });
      });

    const phonePairings: MachineSshServiceShape["phonePairings"] = () =>
      Effect.promise(async () => {
        const live = [...connected].filter(([serverId, connection]) => {
          const tunnel = tunnels.get(serverId);
          return tunnel?.alive === true && tunnel.localPort === connection.localPort;
        });
        const results = await Promise.all(
          live.map(([serverId, connection]) =>
            readMachinePhonePairing(serverId, connection).catch(() => null),
          ),
        );
        return { machines: results.filter((result) => result !== null) };
      });

    const listJobs: MachineSshServiceShape["jobs"] = () =>
      Effect.sync(() => ({ jobs: [...jobs.list()] }));

    const acknowledgeJob: MachineSshServiceShape["acknowledgeJob"] = ({ id }) =>
      Effect.sync(() => jobs.acknowledge(id));

    return {
      jobs: listJobs,
      acknowledgeJob,
      inspect,
      install,
      connect,
      disconnect,
      stop,
      logs,
      uninstall,
      tools,
      installTools,
      desktopInspect,
      desktopInstall,
      desktopStart,
      desktopLock,
      desktopStop,
      desktopRemove,
      phonePairings,
    } satisfies MachineSshServiceShape;
  });

export const makeMachineSshServiceLayer = (options: MachineSshServiceOptions = {}) =>
  Layer.effect(MachineSshService, makeMachineSshService(options));

export const MachineSshServiceLive = makeMachineSshServiceLayer();
