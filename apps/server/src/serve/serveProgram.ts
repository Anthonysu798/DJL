// FILE: serveProgram.ts
// Purpose: What `djl serve` adds once the HTTP server listens: the serve-mode facts the RPC
//          handlers read, the phone gateway, ready.json for the SSH installer, and their cleanup.
// Layer: Server startup

import { Effect, type Scope } from "effect";

import type { ServerConfigShape } from "../config";
import { PhoneGatewaySupervisor } from "./gateway";
import { removeReadyFile, serverVersion, writeReadyFile } from "./serveFiles";
import { serveRuntime } from "./serveRuntime";

export interface ServeStartup {
  readonly machineName: string;
  readonly ownerToken: string;
  /** Run the phone gateway (off with --no-pairing). */
  readonly pairing: boolean;
  readonly relayUrl: string;
}

const SHUTDOWN_DEADLINE_MS = 10_000;

export const startServeRuntime = (
  config: ServerConfigShape,
  serve: ServeStartup,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.gen(function* () {
    const version = serverVersion();
    serveRuntime.set({ serveMode: true, machineName: serve.machineName });

    // A stop must not wait for a service manager's kill timeout. The server's shutdown can stall
    // on an RPC reply still queued for a socket that just closed (seen after revoking a device
    // mid-request), so leave anyway once shutdown has had a fair chance.
    const exitAfterDeadline = () =>
      setTimeout(() => process.exit(process.exitCode ?? 0), SHUTDOWN_DEADLINE_MS).unref();
    process.once("SIGTERM", exitAfterDeadline);
    process.once("SIGINT", exitAfterDeadline);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        process.removeListener("SIGTERM", exitAfterDeadline);
        process.removeListener("SIGINT", exitAfterDeadline);
      }),
    );
    yield* Effect.addFinalizer(() => Effect.sync(() => serveRuntime.set({ serveMode: false })));

    yield* Effect.sync(() =>
      writeReadyFile(config.baseDir, {
        pid: process.pid,
        port: config.port,
        host: config.host ?? "127.0.0.1",
        version,
        machineName: serve.machineName,
        startedAt: new Date().toISOString(),
      }),
    );
    yield* Effect.addFinalizer(() => Effect.sync(() => removeReadyFile(config.baseDir)));

    if (serve.pairing) {
      const gateway = new PhoneGatewaySupervisor({
        host: config.host,
        port: config.port,
        ownerToken: serve.ownerToken,
        relayUrl: serve.relayUrl,
        baseDir: config.baseDir,
        machineName: serve.machineName,
        version,
        log: (level, message) =>
          Effect.runFork(level === "warn" ? Effect.logWarning(message) : Effect.logInfo(message)),
      });
      serveRuntime.set({ gateway });
      gateway.start();
      yield* Effect.addFinalizer(() =>
        Effect.promise(() => gateway.stop()).pipe(
          Effect.andThen(Effect.sync(() => serveRuntime.set({ gateway: null }))),
        ),
      );
    }

    yield* Effect.logInfo("DJL serve ready", {
      host: config.host,
      port: config.port,
      machineName: serve.machineName,
      version,
      phonePairing: serve.pairing,
      readyFile: `${config.baseDir}/serve/ready.json`,
    });
  });
