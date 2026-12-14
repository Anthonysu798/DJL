import { desktopComputerRoutes } from "./computer/desktopRoutes";
import http from "node:http";

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import type { ServerSettingsError } from "@djl/contracts";
import { Effect, Exit, FileSystem, Layer, Path, Schema, Scope, ServiceMap } from "effect";
import { HttpRouter } from "effect/unstable/http";

import { SocialOAuthResumeReactor } from "./marketing/SocialOAuthResumeReactor";
import { SocialReportDeliveryReactor } from "./marketing/SocialReportDeliveryReactor";
import { AutomationRunReactor } from "./automation/Services/AutomationRunReactor";
import { AutomationScheduler } from "./automation/Services/AutomationScheduler";
import { HistoryImportService } from "./historyImport/HistoryImportService";
import { AutomationService } from "./automation/Services/AutomationService";
import {
  clearPersistedServerRuntimeState,
  makePersistedServerRuntimeState,
  persistServerRuntimeState,
} from "./serverRuntimeState";
import { resolveListeningPort } from "./startupAccess";
import { ServerConfig } from "./config";
import { patchBunWebSocketCloseEventCompatibility } from "./bunWebSocketCompatibility";
import { makeEffectHttpRouteLayer } from "./http";
import { Keybindings } from "./keybindings";
import { OrchestrationEngineService } from "./orchestration/Services/OrchestrationEngine";
import { OrchestrationReactor } from "./orchestration/Services/OrchestrationReactor";
import { ProjectionSnapshotQuery } from "./orchestration/Services/ProjectionSnapshotQuery";
import { ThreadDeletionReactor } from "./orchestration/Services/ThreadDeletionReactor";
import { reconcileRestartStuckTurns } from "./orchestration/startupTurnReconciliation";
import { WorkPreparationRepository } from "./persistence/Services/WorkPreparationRepository";
import { ProviderSessionReaper } from "./provider/Services/ProviderSessionReaper";
import { ServerLifecycleEvents } from "./serverLifecycleEvents";
import { ServerRuntimeStartup } from "./serverRuntimeStartup";
import { ServerSettingsService } from "./serverSettings";
import { makeServerReadiness } from "./server/readiness";
import { websocketRpcRouteLayer } from "./wsRpc";

// This module imports nearly the whole server, so its body runs once the bundle has loaded.
const modulesLoadedMs = Math.round(process.uptime() * 1000);

export interface ServerShape {
  readonly start: Effect.Effect<
    http.Server,
    ServerLifecycleError | ServerSettingsError,
    | Scope.Scope
    | ServerConfig
    | FileSystem.FileSystem
    | Path.Path
    | Keybindings
    | SocialOAuthResumeReactor
    | SocialReportDeliveryReactor
    | AutomationRunReactor
    | AutomationScheduler
    | HistoryImportService
    | AutomationService
    | ServerLifecycleEvents
    | OrchestrationEngineService
    | OrchestrationReactor
    | ProjectionSnapshotQuery
    | ProviderSessionReaper
    | ServerRuntimeStartup
    | ServerSettingsService
    | ThreadDeletionReactor
    | WorkPreparationRepository
  >;
  readonly stopSignal: Effect.Effect<void, never>;
}

export class Server extends ServiceMap.Service<Server, ServerShape>()("djl/effectServer/Server") {}

export class ServerLifecycleError extends Schema.TaggedErrorClass<ServerLifecycleError>()(
  "ServerLifecycleError",
  {
    operation: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {}

export const createEffectServer = Effect.fn(function* () {
  const config = yield* ServerConfig;
  const socialOAuthResumeReactor = yield* SocialOAuthResumeReactor;
  const socialReportDeliveryReactor = yield* SocialReportDeliveryReactor;
  const automationRunReactor = yield* AutomationRunReactor;
  const automationScheduler = yield* AutomationScheduler;
  const historyImport = yield* HistoryImportService;
  const keybindings = yield* Keybindings;
  const lifecycleEvents = yield* ServerLifecycleEvents;
  const orchestrationReactor = yield* OrchestrationReactor;
  const providerSessionReaper = yield* ProviderSessionReaper;
  const runtimeStartup = yield* ServerRuntimeStartup;
  const serverSettings = yield* ServerSettingsService;
  const threadDeletionReactor = yield* ThreadDeletionReactor;
  const readiness = yield* makeServerReadiness;

  yield* keybindings.syncDefaultKeybindingsOnStartup.pipe(
    Effect.catch((error) =>
      Effect.logWarning("failed to sync keybindings defaults on startup", {
        path: error.configPath,
        detail: error.detail,
        cause: error.cause,
      }),
    ),
  );
  yield* serverSettings.start;
  yield* readiness.markPushBusReady;
  yield* readiness.markKeybindingsReady;

  let nodeServer: http.Server | null = null;
  patchBunWebSocketCloseEventCompatibility();
  const listenOptions = config.host
    ? { host: config.host, port: config.port }
    : { port: config.port };
  const httpServer = yield* NodeHttpServer.make(() => {
    nodeServer = http.createServer();
    return nodeServer;
  }, listenOptions).pipe(
    Effect.mapError((cause) => new ServerLifecycleError({ operation: "httpServerListen", cause })),
  );

  const routesLayer = Layer.mergeAll(
    makeEffectHttpRouteLayer(readiness),
    websocketRpcRouteLayer,
    desktopComputerRoutes,
  );
  const httpApp = yield* HttpRouter.toHttpEffect(routesLayer);
  yield* httpServer
    .serve(httpApp)
    .pipe(
      Effect.mapError((cause) => new ServerLifecycleError({ operation: "httpServerServe", cause })),
    );

  yield* persistServerRuntimeState({
    path: config.serverRuntimeStatePath,
    state: makePersistedServerRuntimeState({
      config,
      port: resolveListeningPort(
        (nodeServer as http.Server | null)?.address() ?? null,
        config.port,
      ),
    }),
  }).pipe(
    Effect.mapError(
      (cause) => new ServerLifecycleError({ operation: "persistServerRuntimeState", cause }),
    ),
  );
  yield* Effect.addFinalizer(() => clearPersistedServerRuntimeState(config.serverRuntimeStatePath));
  yield* readiness.markHttpListening;
  const listeningMs = Math.round(process.uptime() * 1000);

  // Heal turns orphaned by the previous process exit (their in-memory runtimes
  // died, so they can never complete on their own) before recovered preparation
  // jobs can start a new live provider turn in this process.
  yield* reconcileRestartStuckTurns;

  const subscriptionsScope = yield* Scope.make("sequential");
  yield* Effect.addFinalizer(() => Scope.close(subscriptionsScope, Exit.void));
  yield* Scope.provide(orchestrationReactor.start, subscriptionsScope);
  yield* Scope.provide(automationScheduler.start(), subscriptionsScope);
  yield* Scope.provide(historyImport.start(), subscriptionsScope);
  yield* Scope.provide(automationRunReactor.start(), subscriptionsScope);
  yield* Scope.provide(socialOAuthResumeReactor.start(), subscriptionsScope);
  yield* Scope.provide(socialReportDeliveryReactor.start(), subscriptionsScope);
  yield* Scope.provide(threadDeletionReactor.start(), subscriptionsScope);
  yield* Scope.provide(providerSessionReaper.start(), subscriptionsScope);
  yield* readiness.markOrchestrationSubscriptionsReady;
  yield* readiness.markTerminalSubscriptionsReady;
  yield* runtimeStartup.markCommandReady;
  // Milliseconds since this process started, for diagnosing slow launches.
  yield* Effect.logInfo("server startup complete", {
    modulesLoadedMs,
    listeningMs,
    readyMs: Math.round(process.uptime() * 1000),
  });

  yield* lifecycleEvents.publish({
    type: "welcome",
    payload: {
      cwd: config.cwd,
      homeDir: config.homeDir,
      chatWorkspaceRoot: config.chatWorkspaceRoot,
      studioWorkspaceRoot: config.studioWorkspaceRoot,
      projectName: config.cwd.split(/[\\/]/).findLast(Boolean) ?? config.cwd,
    },
  });
  yield* lifecycleEvents.publish({
    type: "ready",
    payload: { at: new Date().toISOString() },
  });

  if (!nodeServer) {
    return yield* new ServerLifecycleError({ operation: "httpServerListen" });
  }
  return nodeServer as http.Server;
});

export const ServerLive = Layer.succeed(Server, {
  start: createEffectServer() as ServerShape["start"],
  stopSignal: Effect.never,
} satisfies ServerShape);
