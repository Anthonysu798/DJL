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
  MachineSshPhonePairingsResult,
  ServerRecord,
  ServerSecretKind,
} from "@djl/contracts";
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
import { NO_BUNDLE_MESSAGE, resolveServerBundle, type ServerBundle } from "./serverBundle";
import { readMachinePhonePairing } from "./phonePairings";
import { canConnect, SshTunnelManager } from "./sshTunnel";
import { reapOrphanTunnels, tunnelRegistryPath, writeTunnelRegistry } from "./tunnelRegistry";

export class MachineSshError extends Data.TaggedError("MachineSshError")<{
  readonly message: string;
  readonly cause?: unknown;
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
  /** Pairing codes of the machines connected now; one that does not answer is left out. */
  readonly phonePairings: () => Effect.Effect<MachineSshPhonePairingsResult>;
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

    const fail = (message: string, cause?: unknown) =>
      new MachineSshError(cause === undefined ? { message } : { message, cause });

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
      runOptions: { readonly timeoutMs: number; readonly stdinFile?: string },
    ) =>
      Effect.gen(function* () {
        const secret = yield* secretFor(server);
        const result = yield* runner
          .run({ server, command, secret, ...runOptions })
          .pipe(Effect.mapError((cause) => fail(cause.message, cause)));
        if (result.outcome !== "ok") {
          return yield* Effect.fail(fail(outcomeMessage(result.outcome, result.message)));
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

    const openTunnel = (server: ServerRecord, remotePort: number) =>
      Effect.tryPromise({
        try: () =>
          tunnels.open(server.id, {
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
          const stdout = yield* runRemote(
            server,
            buildInstallCommand({ version: bundle.version, machineName: server.name }),
            { timeoutMs: INSTALL_TIMEOUT_MS, stdinFile: bundle.path },
          );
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

    return {
      inspect,
      install,
      connect,
      disconnect,
      stop,
      logs,
      uninstall,
      phonePairings,
    } satisfies MachineSshServiceShape;
  });

export const makeMachineSshServiceLayer = (options: MachineSshServiceOptions = {}) =>
  Layer.effect(MachineSshService, makeMachineSshService(options));

export const MachineSshServiceLive = makeMachineSshServiceLayer();
