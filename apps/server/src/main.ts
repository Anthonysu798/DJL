import { resolveDjlMigrationSources } from "@djl/shared/djlStoragePaths";
import { ComputerServiceLive } from "./computer/Layers/ComputerService";
/**
 * CliConfig - CLI/runtime bootstrap service definitions.
 *
 * Defines startup-only service contracts used while resolving process config
 * and constructing server runtime layers.
 *
 * @module CliConfig
 */
import { GroupDriverBridgeLive } from "./groups/Services/GroupDriverBridge";
import { GroupService } from "./groups/Services/GroupService";
import OS from "node:os";
import nodePath from "node:path";
import { Config, Data, Effect, FileSystem, Layer, Option, Path, Schema, ServiceMap } from "effect";
import { Command, Flag } from "effect/unstable/cli";
import { NetService } from "@djl/shared/Net";
import { acquireSharedStateLock } from "@djl/shared/sharedStateLock";
import {
  DEFAULT_PORT,
  deriveServerPaths,
  resolveCanonicalWorkspaceRoots,
  resolveStaticDir,
  ServerConfig,
  type RuntimeMode,
  type ServerConfigShape,
} from "./config";
import { appendKnownCliDirs, fixPath, resolveBaseDir } from "./os-jank";
import { Open } from "./open";
import * as SqlitePersistence from "./persistence/Layers/Sqlite";
import { makeServerProviderLayer, makeServerRuntimeServicesLayer } from "./serverLayers";
import { PluginsLive } from "./plugins/PluginsService";
import { BotSessionPolicyLive } from "./bots/Layers/BotSessionPolicy";
import { BotRepositoryLive } from "./persistence/Layers/BotRepository.ts";
import { ProjectionProjectRepositoryLive } from "./persistence/Layers/ProjectionProjects.ts";
import { ProjectionThreadRepositoryLive } from "./persistence/Layers/ProjectionThreads.ts";
import { SkillsStoreLive } from "./skillsStore/SkillsStoreService";
import { ServerSecretStoreLive } from "./auth/Layers/ServerSecretStore";
import { LocalModelsLive } from "./localModels/LocalModelsLive";
import { CodingPlansLive } from "./codingPlans/CodingPlans";
import { VoiceAgentLive } from "./voice/VoiceAgent";
import { startServerMemoryDiagnostics } from "./memoryDiagnostics";
import { watchForParentExit } from "./orphanGuard";
import { startClaudeCredentialKeepalive } from "./provider/claudeCredentialKeepalive";
import { ProjectionSnapshotQuery } from "./orchestration/Services/ProjectionSnapshotQuery";
import { ProviderHealthLive } from "./provider/Layers/ProviderHealth";
import { ProviderSessionReaperLive } from "./provider/Layers/ProviderSessionReaper";
import { Server } from "./effectServer";
import { ServerLoggerLive } from "./serverLogger";
import { ServerSettingsService } from "./serverSettings";
import { formatHostForUrl, isLoopbackHost, isWildcardHost } from "./startupAccess";
import { OrchestrationEngineService } from "./orchestration/Services/OrchestrationEngine";
import { startThreadRetentionJob } from "./threadRetention";
import { resolveWorkReleaseStage } from "./work/workCapabilities";
import { migrateLegacyDjlStorage } from "./djlStorageMigration";
import { startServeRuntime, type ServeStartup } from "./serve/serveProgram";
import { serveSubcommands } from "./serve/serveCommand";

export class StartupError extends Data.TaggedError("StartupError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export interface CliInput {
  readonly mode: Option.Option<RuntimeMode>;
  readonly port: Option.Option<number>;
  readonly host: Option.Option<string>;
  readonly djlHome: Option.Option<string>;
  readonly devUrl: Option.Option<URL>;
  readonly noBrowser: Option.Option<boolean>;
  readonly authToken: Option.Option<string>;
  readonly autoBootstrapProjectFromCwd: Option.Option<boolean>;
  readonly logProviderEvents: Option.Option<boolean>;
  readonly logWebSocketEvents: Option.Option<boolean>;
  /** Set by `djl serve`. */
  readonly serve?: ServeStartup;
}

/**
 * CliConfigShape - Startup helpers required while building server layers.
 */
export interface CliConfigShape {
  /**
   * Current process working directory.
   */
  readonly cwd: string;

  /**
   * Apply OS-specific PATH normalization.
   */
  readonly fixPath: Effect.Effect<void>;

  /**
   * Resolve static web asset directory for server mode.
   */
  readonly resolveStaticDir: Effect.Effect<string | undefined>;
}

/**
 * CliConfig - Service tag for startup CLI/runtime helpers.
 */
export class CliConfig extends ServiceMap.Service<CliConfig, CliConfigShape>()(
  "djl/main/CliConfig",
) {
  static readonly layer = Layer.effect(
    CliConfig,
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      return {
        cwd: process.cwd(),
        fixPath: Effect.sync(() => {
          fixPath();
          appendKnownCliDirs();
        }),
        resolveStaticDir: resolveStaticDir().pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
        ),
      } satisfies CliConfigShape;
    }),
  );
}

const CliEnvConfig = Config.all({
  mode: Config.string("DJL_MODE").pipe(
    Config.option,
    Config.map(
      Option.match<RuntimeMode, string>({
        onNone: () => "web",
        onSome: (value) => (value === "desktop" ? "desktop" : "web"),
      }),
    ),
  ),
  port: Config.port("DJL_PORT").pipe(Config.option, Config.map(Option.getOrUndefined)),
  host: Config.string("DJL_HOST").pipe(Config.option, Config.map(Option.getOrUndefined)),
  djlHome: Config.string("DJL_HOME").pipe(Config.option, Config.map(Option.getOrUndefined)),
  devUrl: Config.url("VITE_DEV_SERVER_URL").pipe(Config.option, Config.map(Option.getOrUndefined)),
  noBrowser: Config.boolean("DJL_NO_BROWSER").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  authToken: Config.string("DJL_AUTH_TOKEN").pipe(Config.option, Config.map(Option.getOrUndefined)),
  autoBootstrapProjectFromCwd: Config.boolean("DJL_AUTO_BOOTSTRAP_PROJECT_FROM_CWD").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  logProviderEvents: Config.boolean("DJL_LOG_PROVIDER_EVENTS").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  logWebSocketEvents: Config.boolean("DJL_LOG_WS_EVENTS").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  sharedState: Config.boolean("DJL_SHARED_STATE").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  skipStateLock: Config.boolean("DJL_SKIP_STATE_LOCK").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  disableStorageMigration: Config.boolean("DJL_DISABLE_STORAGE_MIGRATION").pipe(
    Config.withDefault(false),
  ),
  migrationSources: Config.string("DJL_MIGRATION_SOURCES").pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
});

const resolveBooleanFlag = (flag: Option.Option<boolean>, envValue: boolean) =>
  Option.getOrElse(Option.filter(flag, Boolean), () => envValue);

const ServerConfigLive = (input: CliInput) =>
  Layer.effect(
    ServerConfig,
    Effect.gen(function* () {
      const cliConfig = yield* CliConfig;
      const { findAvailablePort } = yield* NetService;
      const env = yield* CliEnvConfig.asEffect().pipe(
        Effect.mapError(
          (cause) =>
            new StartupError({ message: "Failed to read environment configuration", cause }),
        ),
      );

      const mode = Option.getOrElse(input.mode, () => env.mode);

      const port = yield* Option.match(input.port, {
        onSome: (value) => Effect.succeed(value),
        onNone: () => {
          if (env.port) {
            return Effect.succeed(env.port);
          }
          if (mode === "desktop") {
            return Effect.succeed(DEFAULT_PORT);
          }
          return findAvailablePort(DEFAULT_PORT);
        },
      });

      const devUrl = Option.getOrElse(input.devUrl, () => env.devUrl);
      const configuredHome = Option.getOrUndefined(input.djlHome) ?? env.djlHome;
      const baseDir = yield* resolveBaseDir(configuredHome);
      const userHomeDir = OS.homedir();
      const sharedState = env.sharedState ?? false;
      if (sharedState && env.skipStateLock !== true) {
        yield* Effect.acquireRelease(
          Effect.tryPromise({
            try: () => acquireSharedStateLock(baseDir),
            catch: (cause) => new StartupError({ message: String(cause), cause }),
          }),
          (lock) => Effect.promise(() => lock.release()),
        );
      }
      const requestedMigrationSources = (env.migrationSources ?? "")
        .split(nodePath.delimiter)
        .map((source) => source.trim())
        .filter(
          (source) => source.length > 0 && nodePath.resolve(source) !== nodePath.resolve(baseDir),
        );
      const migrationSources = resolveDjlMigrationSources({
        baseDir,
        userHomeDir,
        requested: requestedMigrationSources,
        disabled: env.disableStorageMigration,
      });
      const storageMigrations = yield* Effect.tryPromise({
        try: async () => {
          const results = [];
          for (const legacyBaseDir of migrationSources) {
            results.push(
              await migrateLegacyDjlStorage({
                canonicalBaseDir: baseDir,
                legacyBaseDir,
                importLegacyDefault: sharedState,
                mergeDevelopmentIntoUserdata: sharedState,
              }),
            );
          }
          return results;
        },
        catch: (cause) =>
          new StartupError({ message: "Failed to migrate legacy DJL storage", cause }),
      });
      for (const storageMigration of storageMigrations) {
        if (storageMigration.copiedRelativePaths.length > 0) {
          yield* Effect.logInfo("DJL storage migration completed", storageMigration);
        }
      }
      const derivedPaths = yield* deriveServerPaths(baseDir, devUrl, sharedState);
      const noBrowser = resolveBooleanFlag(input.noBrowser, env.noBrowser ?? mode === "desktop");
      const authToken = Option.getOrUndefined(input.authToken) ?? env.authToken;
      const autoBootstrapProjectFromCwd = resolveBooleanFlag(
        input.autoBootstrapProjectFromCwd,
        // `djl serve` often runs from / or a service manager's cwd: never make that a project.
        env.autoBootstrapProjectFromCwd ?? (mode === "web" && !input.serve),
      );
      // Provider event NDJSON logging is helpful for debugging, but it is too
      // expensive to keep enabled on the streaming hot path by default.
      const logProviderEvents = resolveBooleanFlag(
        input.logProviderEvents,
        env.logProviderEvents ?? false,
      );
      // Keep websocket payload logging opt-in in dev. Terminal/TUI traffic is
      // high-volume enough that automatic logging adds noticeable CPU and I/O.
      const logWebSocketEvents = resolveBooleanFlag(
        input.logWebSocketEvents,
        env.logWebSocketEvents ?? false,
      );
      const staticDir = devUrl ? undefined : yield* cliConfig.resolveStaticDir;
      // Loopback unless the user asks for more: an unset host makes Node listen on every interface.
      const host = Option.getOrUndefined(input.host) ?? env.host ?? "127.0.0.1";

      const qaWorkspaceRoot =
        process.env.DJL_COMPUTER_QA_PROFILE === "1"
          ? nodePath.join(baseDir, "workspace")
          : undefined;
      if (qaWorkspaceRoot) {
        const fs = yield* FileSystem.FileSystem;
        yield* fs.makeDirectory(qaWorkspaceRoot, { recursive: true });
      }
      const { homeDir, chatWorkspaceRoot, studioWorkspaceRoot } =
        yield* resolveCanonicalWorkspaceRoots({
          homeDir: userHomeDir,
          ...(qaWorkspaceRoot ? { isolatedRoot: qaWorkspaceRoot } : {}),
        });

      const config: ServerConfigShape = {
        mode,
        port,
        cwd: qaWorkspaceRoot ?? cliConfig.cwd,
        homeDir,
        chatWorkspaceRoot,
        studioWorkspaceRoot,
        host,
        baseDir,
        ...derivedPaths,
        staticDir,
        devUrl,
        noBrowser,
        authToken,
        autoBootstrapProjectFromCwd,
        logProviderEvents,
        logWebSocketEvents,
        workReleaseStage: resolveWorkReleaseStage(process.env.DJL_WORK_RELEASE_STAGE),
      } satisfies ServerConfigShape;

      return config;
    }),
  );

const LayerLive = (input: CliInput) => {
  const runtimeServicesLayer = makeServerRuntimeServicesLayer();
  const localModelsLayer = LocalModelsLive;
  const providerLayer = makeServerProviderLayer().pipe(
    Layer.provideMerge(ComputerServiceLive),
    // Provider turn dispatch performs the local-runtime preflight, so construct
    // the provider graph with the same local-model service exposed to Server.
    Layer.provideMerge(localModelsLayer),
    // Claude Code sessions read connected coding-plan keys; Settings › Accounts manages them.
    Layer.provideMerge(CodingPlansLive.pipe(Layer.provide(ServerSecretStoreLive))),
  );
  const providerHealthLayer = ProviderHealthLive.pipe(
    // Provider health reads persisted provider settings while constructing its
    // cache, so build it with the same runtime services layer exposed to Server.
    Layer.provideMerge(runtimeServicesLayer),
  );
  const providerSessionReaperLayer = ProviderSessionReaperLive.pipe(
    // The reaper coordinates orchestration state with live provider sessions,
    // so it belongs at the top level where both layers are available.
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(providerLayer),
  );

  return Layer.empty.pipe(
    // Settings › Voice agent: keys in the secret store, the brain through TextGeneration.
    Layer.provideMerge(VoiceAgentLive.pipe(Layer.provide(ServerSecretStoreLive))),
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(providerLayer),
    Layer.provideMerge(providerHealthLayer),
    Layer.provideMerge(providerSessionReaperLayer),
    // Plugins sits above the bot policy, which needs the database below it: every chat session
    // it registers is limited to a bot's apps.
    Layer.provideMerge(PluginsLive.pipe(Layer.provide(ServerSecretStoreLive))),
    Layer.provideMerge(
      BotSessionPolicyLive.pipe(
        Layer.provide(
          Layer.mergeAll(
            BotRepositoryLive,
            ProjectionThreadRepositoryLive,
            ProjectionProjectRepositoryLive,
          ),
        ),
      ),
    ),
    Layer.provideMerge(SqlitePersistence.layerConfig),
    Layer.provideMerge(ServerLoggerLive),
    // One bridge shared by GroupService (runtime layer) and the group harness (provider layer).
    Layer.provideMerge(GroupDriverBridgeLive),
    Layer.provideMerge(SkillsStoreLive),
    Layer.provideMerge(ServerConfigLive(input)),
  );
};

const makeServerProgram = (input: CliInput) =>
  Effect.gen(function* () {
    const cliConfig = yield* CliConfig;
    const { start, stopSignal } = yield* Server;
    const openDeps = yield* Open;
    const serverSettings = yield* ServerSettingsService;
    yield* cliConfig.fixPath;

    const config = yield* ServerConfig;
    yield* Effect.sync(() => startServerMemoryDiagnostics({ mode: config.mode }));
    // The desktop app stops this process when it quits, but cannot when it is force-quit or
    // crashes. Shut down the same way then, so provider processes are stopped too.
    if (config.mode === "desktop") {
      yield* Effect.sync(() => watchForParentExit(() => process.kill(process.pid, "SIGTERM")));
    }

    if (!config.devUrl && !config.staticDir) {
      yield* Effect.logWarning(
        "web bundle missing and no VITE_DEV_SERVER_URL; web UI unavailable",
        {
          hint: "Run `bun run --cwd apps/web build` or set VITE_DEV_SERVER_URL for dev mode.",
        },
      );
    }

    // Before the server listens, so a window that opens on a group finds its chat.
    yield* (yield* GroupService)
      .restoreHiddenChats()
      .pipe(
        Effect.catch((error) =>
          Effect.logWarning("failed to bring back group chats", { error: error.message }),
        ),
      );
    yield* start;
    if (input.serve) yield* startServeRuntime(config, input.serve);

    const orchestrationEngine = yield* OrchestrationEngineService;
    const projectionSnapshotQuery = yield* ProjectionSnapshotQuery;
    // Start the retention loop after the server is live so startup can serve
    // existing history first, then hide inactive threads from the app in the background.
    yield* startThreadRetentionJob(orchestrationEngine, projectionSnapshotQuery);
    // Keeps the main Claude login and every extra Claude account renewed before it runs out
    // (opt out with DJL_CLAUDE_KEEPALIVE=0). The account list is read again on every check.
    yield* Effect.forkChild(
      Effect.gen(function* () {
        const settings = yield* serverSettings.getSettings;
        if (settings.providers.claudeAgent.enabled === false) {
          return;
        }
        yield* Effect.sync(() =>
          startClaudeCredentialKeepalive({
            binaryPath: settings.providers.claudeAgent.binaryPath,
            homeDir: config.homeDir,
            listConfigDirs: async () => {
              const latest = await Effect.runPromise(serverSettings.getSettings);
              if (latest.providers.claudeAgent.enabled === false) return [];
              return [
                process.env.CLAUDE_CONFIG_DIR?.trim() || undefined,
                ...latest.cliAccounts.accounts
                  .filter((account) => account.provider === "claudeAgent")
                  .map((account) => account.dir),
              ];
            },
            log: (message) => Effect.runFork(Effect.logInfo(message)),
          }),
        );
      }),
    );

    const localUrl = `http://localhost:${config.port}`;
    const bindUrl =
      config.host && !isWildcardHost(config.host) && !isLoopbackHost(config.host)
        ? `http://${formatHostForUrl(config.host)}:${config.port}`
        : localUrl;
    const { authToken, devUrl, ...safeConfig } = config;
    yield* Effect.logInfo("DJL running", {
      ...safeConfig,
      devUrl: devUrl?.toString(),
      authEnabled: Boolean(authToken),
    });

    if (!config.noBrowser) {
      const target = config.devUrl?.toString() ?? bindUrl;
      yield* openDeps.openBrowser(target).pipe(
        Effect.catch(() =>
          Effect.logInfo("browser auto-open unavailable", {
            hint: `Open ${target} in your browser.`,
          }),
        ),
      );
    }

    return yield* stopSignal;
  }).pipe(Effect.provide(LayerLive(input)));

/**
 * These flags mirrors the environment variables and the config shape.
 */

const modeFlag = Flag.choice("mode", ["web", "desktop"]).pipe(
  Flag.withDescription("Runtime mode. `desktop` keeps loopback defaults unless overridden."),
  Flag.optional,
);
const portFlag = Flag.integer("port").pipe(
  Flag.withSchema(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 65535 }))),
  Flag.withDescription("Port for the HTTP/WebSocket server."),
  Flag.optional,
);
const hostFlag = Flag.string("host").pipe(
  Flag.withDescription("Host/interface to bind (for example 127.0.0.1, 0.0.0.0, or a Tailnet IP)."),
  Flag.optional,
);
const djlHomeFlag = Flag.string("home-dir").pipe(
  Flag.withDescription("Base directory for all DJL data (equivalent to DJL_HOME)."),
  Flag.optional,
);
const devUrlFlag = Flag.string("dev-url").pipe(
  Flag.withSchema(Schema.URLFromString),
  Flag.withDescription("Dev web URL to proxy/redirect to (equivalent to VITE_DEV_SERVER_URL)."),
  Flag.optional,
);
const noBrowserFlag = Flag.boolean("no-browser").pipe(
  Flag.withDescription("Disable automatic browser opening."),
  Flag.optional,
);
const authTokenFlag = Flag.string("auth-token").pipe(
  Flag.withDescription("Auth token required for WebSocket connections."),
  Flag.withAlias("token"),
  Flag.optional,
);
const autoBootstrapProjectFromCwdFlag = Flag.boolean("auto-bootstrap-project-from-cwd").pipe(
  Flag.withDescription(
    "Create a project for the current working directory on startup when missing.",
  ),
  Flag.optional,
);
const logProviderEventsFlag = Flag.boolean("log-provider-events").pipe(
  Flag.withDescription(
    "Emit native/canonical provider NDJSON logs for debugging (equivalent to DJL_LOG_PROVIDER_EVENTS).",
  ),
  Flag.optional,
);
const logWebSocketEventsFlag = Flag.boolean("log-websocket-events").pipe(
  Flag.withDescription(
    "Emit server-side logs for outbound WebSocket push traffic (equivalent to DJL_LOG_WS_EVENTS).",
  ),
  Flag.withAlias("log-ws-events"),
  Flag.optional,
);

export const djlRootCommand = Command.make("djl", {
  mode: modeFlag,
  port: portFlag,
  host: hostFlag,
  djlHome: djlHomeFlag,
  devUrl: devUrlFlag,
  noBrowser: noBrowserFlag,
  authToken: authTokenFlag,
  autoBootstrapProjectFromCwd: autoBootstrapProjectFromCwdFlag,
  logProviderEvents: logProviderEventsFlag,
  logWebSocketEvents: logWebSocketEventsFlag,
}).pipe(
  Command.withDescription("Run the DJL server."),
  Command.withHandler((input) => Effect.scoped(makeServerProgram(input))),
);

export const djlCli = djlRootCommand.pipe(
  Command.withSubcommands(serveSubcommands(djlRootCommand, makeServerProgram)),
);
