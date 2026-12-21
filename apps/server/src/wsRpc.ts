import { resolveDjlComputerIntent } from "./computer/djlComputerIntent";
import { resolveChatTextGenerationInput } from "./git/textGenerationSelection";
import * as RpcMiddleware from "effect/unstable/rpc/RpcMiddleware";
import {
  AGENT_COMPUTER_WS_METHODS,
  COMPUTER_WS_METHODS,
  MACHINE_WS_METHODS,
  type AgentComputerEvent,
  type ComputerEvent,
  type MachineSshByServerInput,
  type MachineSshToolsInstallInput,
  type MachineSshDesktopSudoInput,
  type MachineSshJobAckInput,
} from "@djl/contracts";
import { agentComputerHub } from "./computerUse/agentComputerHub";
import { ComputerService } from "./computer/Services/ComputerService";
import { makeWsComputerHandlers } from "./computer/wsComputerHandlers";
import { ComputerEventInterests } from "./computer/computerEventInterests";
import {
  WsConnectionSessions,
  WS_CONNECTION_SESSION_HEADER,
  provideWsConnectionSession,
  CurrentWsSessionRole,
  CurrentWsDeviceAccess,
} from "./wsConnectionSessions";
import {
  attachmentPrincipalForSession,
  LOCAL_LOOPBACK_ATTACHMENT_PRINCIPAL,
} from "./managedAttachmentPrincipal";
import { createAutomaticHarnessUpdater } from "./harnesses/automaticUpdates";
import { readProfileAccount } from "./harnesses/profileAccounts";
import {
  createHarnessToolsController,
  inspectHarnessTool,
  maintainHarnessTool,
} from "./harnesses/tools";
import { openProfileTerminal } from "./harnesses/terminalProfiles";
import { execFile } from "node:child_process";

import {
  CommandId,
  DEFAULT_TERMINAL_ID,
  ORCHESTRATION_WS_METHODS,
  ThreadId,
  WS_METHODS,
  WsRpcError,
  WsRpcGroup,
  type GitActionProgressEvent,
  type VoiceTurnEvent,
  type ClaudeCallEvent,
  DEFAULT_RUNTIME_MODE,
  type SitesPublishResult,
  type OrchestrationEvent,
  type ProjectDevServerEvent,
  type OrchestrationShellStreamEvent,
  type OrchestrationThreadStreamItem,
  type ServerConfigStreamEvent,
  type ServerDiagnosticsResult,
  type ServerLifecycleStreamEvent,
} from "@djl/contracts";
import { isThreadDetailEvent } from "@djl/shared/orchestrationThreadEvents";
import { clamp } from "effect/Number";
import {
  Cause,
  Effect,
  FileSystem,
  Layer,
  Option,
  Path,
  PubSub,
  Queue,
  Schema,
  Stream,
} from "effect";
import { Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/unstable/http";
import { RpcSerialization, RpcServer } from "effect/unstable/rpc";

import { AutomationService } from "./automation/Services/AutomationService";
import { ServerCommandService } from "./servers/Services/ServerCommandService";
import { ServerService } from "./servers/Services/ServerService";
import { GroupService } from "./groups/Services/GroupService";
import { BotService } from "./bots/Services/BotService";
import { HistoryImportService } from "./historyImport/HistoryImportService";
import { authErrorResponse, makeEffectAuthRequest } from "./auth/http";
import { isLegacyTokenAuthorized } from "./http";
import { ServerAuth } from "./auth/Services/ServerAuth";
import { SessionCredentialService } from "./auth/Services/SessionCredentialService";
import { CheckpointDiffQuery } from "./checkpointing/Services/CheckpointDiffQuery";
import { resolveThreadWorkspaceCwd } from "./checkpointing/Utils";
import { ServerConfig } from "./config";
import { listHarnessAccounts } from "./harnesses/accounts";
import {
  listClaudeCompatibleKeys,
  writeClaudeCompatibleKey,
} from "./harnesses/native/claudeCompatible";
import { CloudAccount } from "./cloud/account";
import { SitePublishError, SitePublisher, suggestSiteName } from "./sites/sitePublisher";
import { createHarnessLoginController } from "./harnesses/login";
import { realpathNearestExisting } from "./realpathNearestExisting";
import { listStudioThreadOutputs } from "./studioOutputs";
import {
  ensureStudioWorkspaceInstructionsFiles,
  STUDIO_WORKSPACE_SUBDIRECTORIES,
} from "./studioWorkspaceScaffold";
import { DevServerManager, findProjectDevServerForLocalServer } from "./devServerManager";
import { GitCore, type GitCoreShape } from "./git/Services/GitCore";
import { GitManager } from "./git/Services/GitManager";
import { GitStatusBroadcaster } from "./git/Services/GitStatusBroadcaster";
import { TextGeneration } from "./git/Services/TextGeneration";
import { Keybindings } from "./keybindings";
import { createLocalPreviewGrant } from "./localImageFiles";
import { listLocalServers, stopLocalServer } from "./localServerMonitor";
import { Open, resolveAvailableEditors } from "./open";
import { makeDispatchCommandNormalizer } from "./orchestration/dispatchCommandNormalization";
import { noteTurnReceived } from "./orchestration/turnReceipts";
import { makeImportThreadHandler } from "./orchestration/importThreadRoute";
import { OrchestrationEngineService } from "./orchestration/Services/OrchestrationEngine";
import { ProjectionSnapshotQuery } from "./orchestration/Services/ProjectionSnapshotQuery";
import { WorkPreparationQueue } from "./orchestration/Services/WorkPreparationQueue";
import { WorkPreparationRepository } from "./persistence/Services/WorkPreparationRepository";
import { shouldPublishThreadShellForEvent } from "./orchestration/threadShellEvents";
import { ProviderDiscoveryService } from "./provider/Services/ProviderDiscoveryService";
import { discoverSkillsCatalog, djlSkillsDir } from "./provider/skillsCatalog";
import { ProviderAdapterRegistry } from "./provider/Services/ProviderAdapterRegistry";
import { ProviderHealth } from "./provider/Services/ProviderHealth";
import { ProviderService } from "./provider/Services/ProviderService";
import { ProviderSessionDirectory } from "./provider/Services/ProviderSessionDirectory";
import { PtyAdapter } from "./terminal/Services/PTY";
import { claudeCallLaunch, controlClaudeCall, startClaudeCall } from "./voice/claudeCall";
import { listProviderUsage } from "./providerUsage";
import { getProviderUsageSnapshot } from "./providerUsageSnapshot";
import { ProfileStatsQuery } from "./profileStats";
import { ServerEnvironment } from "./environment/Services/ServerEnvironment";
import { ServerLifecycleEvents } from "./serverLifecycleEvents";
import { ServerRuntimeStartup } from "./serverRuntimeStartup";
import { ServerSettingsService } from "./serverSettings";
import { TerminalManager } from "./terminal/Services/Manager";
import { TerminalThreadTitleTracker } from "./terminal/terminalThreadTitleTracker";
import { WorkspaceEntries } from "./workspace/Services/WorkspaceEntries";
import { WorkspaceFileSystem } from "./workspace/Services/WorkspaceFileSystem";
import { DocumentIntelligence } from "./work/Services/DocumentIntelligence";
import { DocumentRenderer } from "./work/Services/DocumentRenderer";
import { resolveWorkCapabilityFlags } from "./work/workCapabilities";
import { resolveWorkArtifactPath } from "./work/workArtifactPath";
import { previewWorkDocument, toDocumentArtifactPreview } from "./work/workDocumentPreview";
import { shouldRejectUntrustedRequestOrigin } from "./trustedOrigins";
import { matchAccessToken } from "./machineAccess/accessTokens";
import { watchDeviceRevocation } from "./machineAccess/deviceConnections";
import { makeMachineRpcHandlers } from "./machineAccess/machineRpcHandlers";
import { MachineSshService } from "./machines/ssh/MachineSshService";
import { bufferLiveUiStream, type LiveUiStreamDropReport } from "./wsStreamBackpressure";
import { LocalModelsService } from "./localModels/LocalModelsService";
import { CodingPlans } from "./codingPlans/CodingPlans";
import type { Hearing } from "./voice/hearing/hearing";
import { VoiceAgent } from "./voice/VoiceAgent";
import { PluginsService } from "./plugins/PluginsService";
import { SkillsStoreService } from "./skillsStore/SkillsStoreService";
import { AiDetectorService } from "./aiDetector/Services/AiDetectorService";
import { DictationService } from "./dictation/Services/DictationService";
import type { CodexTranscriber, DictationContext } from "./dictation/DictationManager";
import type { DictationCodexStatus, ServerProviderStatus } from "@djl/contracts";
import { ProjectMemory } from "./memory/Services/ProjectMemory";
import {
  addCliAccount,
  cliAccountsRoot,
  cliAccountsUsage,
  listCliAccounts,
  readNormalCliIdentity,
  removeCliAccount,
  setActiveCliAccount,
} from "./harnesses/cliAccounts";

const MAX_DIAGNOSTIC_CHILD_PROCESSES = 80;
const MAX_DIAGNOSTIC_ARGS_CHARS = 500;

// Relative subdirectories scaffolded under a freshly created chat container workspace root.
// The Studio layout lives in studioWorkspaceScaffold.ts alongside its instruction files.
const CHAT_WORKSPACE_SUBDIRECTORIES = ["work", "outputs"] as const;

interface ProcessTableRow {
  readonly pid: number;
  readonly ppid: number;
  readonly rssBytes: number;
  readonly virtualSizeBytes: number;
  readonly command: string;
  readonly args: string;
}

// Normalizes supported GitHub remote URL forms into `owner/repo` for browser-panel links.
function parseGitHubRepositoryNameWithOwnerFromRemoteUrl(url: string | null): string | null {
  const trimmed = url?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }

  const match =
    /^(?:git@github\.com:|ssh:\/\/git@github\.com\/|https:\/\/github\.com\/|git:\/\/github\.com\/)([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(
      trimmed,
    );
  const repositoryNameWithOwner = match?.[1]?.trim() ?? "";
  return repositoryNameWithOwner.length > 0 ? repositoryNameWithOwner : null;
}

function normalizeGitRemoteName(value: string | null): string | null {
  const normalized = value?.trim() ?? "";
  return normalized.length > 0 && normalized !== "." ? normalized : null;
}

function uniqueRemoteCandidates(candidates: ReadonlyArray<string | null>): string[] {
  const unique = new Set<string>();
  for (const candidate of candidates) {
    const normalized = normalizeGitRemoteName(candidate);
    if (normalized) {
      unique.add(normalized);
    }
  }
  return [...unique];
}

function readGitStdoutOrNull(
  git: GitCoreShape,
  cwd: string,
  operation: string,
  args: ReadonlyArray<string>,
) {
  return git
    .execute({
      operation,
      cwd,
      args,
      allowNonZeroExit: true,
      maxOutputBytes: 16_384,
    })
    .pipe(
      Effect.map((result) => {
        if (result.code !== 0) {
          return null;
        }
        const trimmed = result.stdout.trim();
        return trimmed.length > 0 ? trimmed : null;
      }),
      Effect.catch(() => Effect.succeed(null)),
    );
}

function parseGitRemoteNames(stdout: string | null): string[] {
  if (!stdout) {
    return [];
  }
  return stdout
    .split(/\r?\n/g)
    .map((line) => normalizeGitRemoteName(line))
    .filter((remoteName): remoteName is string => remoteName !== null);
}

// Resolves the GitHub repository link from Git config without running the full status path.
function resolveGitHubRepository(git: GitCoreShape, cwd: string) {
  return Effect.gen(function* () {
    const branch = yield* readGitStdoutOrNull(git, cwd, "WsRpc.githubRepository.currentBranch", [
      "branch",
      "--show-current",
    ]);
    const remoteNames = parseGitRemoteNames(
      yield* readGitStdoutOrNull(git, cwd, "WsRpc.githubRepository.remotes", ["remote"]),
    );
    const branchRemote = branch ? yield* git.readConfigValue(cwd, `branch.${branch}.remote`) : null;
    const pushDefaultRemote = yield* git.readConfigValue(cwd, "remote.pushDefault");

    for (const remoteName of uniqueRemoteCandidates([
      branchRemote,
      pushDefaultRemote,
      "origin",
      ...remoteNames,
    ])) {
      const remoteUrl = yield* git.readConfigValue(cwd, `remote.${remoteName}.url`);
      const nameWithOwner = parseGitHubRepositoryNameWithOwnerFromRemoteUrl(remoteUrl);
      if (nameWithOwner) {
        return {
          repository: {
            nameWithOwner,
            url: `https://github.com/${nameWithOwner}`,
          },
        };
      }
    }

    return { repository: null };
  });
}

function truncateDiagnosticText(value: string, limit: number): string {
  return value.length > limit ? `${value.slice(0, Math.max(0, limit - 15))}... [truncated]` : value;
}

function redactProcessArgs(args: string): string {
  const redacted = args
    .replace(
      /(--?(?:api[-_]?key|auth|authorization|key|password|secret|token)(?:=|\s+))(\S+)/gi,
      "$1[redacted]",
    )
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "[redacted]");
  return truncateDiagnosticText(redacted, MAX_DIAGNOSTIC_ARGS_CHARS);
}

function parseProcessTable(output: string): ProcessTableRow[] {
  const rows: ProcessTableRow[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)(?:\s+(.*))?$/);
    if (!match) {
      continue;
    }
    rows.push({
      pid: Number(match[1]),
      ppid: Number(match[2]),
      rssBytes: Number(match[3]) * 1024,
      virtualSizeBytes: Number(match[4]) * 1024,
      command: match[5] ?? "",
      args: redactProcessArgs(match[6] ?? ""),
    });
  }
  return rows;
}

function collectDescendantProcesses(
  rows: readonly ProcessTableRow[],
  rootPid: number,
): ProcessTableRow[] {
  const childrenByParent = new Map<number, ProcessTableRow[]>();
  for (const row of rows) {
    const children = childrenByParent.get(row.ppid) ?? [];
    children.push(row);
    childrenByParent.set(row.ppid, children);
  }

  const descendants: ProcessTableRow[] = [];
  const stack = [...(childrenByParent.get(rootPid) ?? [])];
  while (stack.length > 0) {
    const row = stack.pop()!;
    descendants.push(row);
    stack.push(...(childrenByParent.get(row.pid) ?? []));
  }
  return descendants.toSorted((left, right) => right.rssBytes - left.rssBytes);
}

function readDescendantProcesses(rootPid: number): Promise<ProcessTableRow[]> {
  if (process.platform === "win32") {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    execFile(
      "ps",
      ["-axo", "pid=,ppid=,rss=,vsz=,comm=,args="],
      { maxBuffer: 2 * 1024 * 1024 },
      (_error, stdout) => {
        resolve(collectDescendantProcesses(parseProcessTable(stdout), rootPid));
      },
    );
  });
}

function toWsRpcError(
  cause: unknown,
  fallbackMessage: string,
  commandFailure?: { readonly commandId: CommandId; readonly status: "failed" },
) {
  const error = Schema.is(WsRpcError)(cause)
    ? cause
    : new WsRpcError({
        message:
          cause instanceof Error && cause.message.length > 0 ? cause.message : fallbackMessage,
        cause,
      });
  return commandFailure === undefined
    ? error
    : new WsRpcError({
        message: error.message,
        cause: error.cause,
        ...commandFailure,
      });
}

const failLiveUiStreamForSnapshotResync = (report: LiveUiStreamDropReport) =>
  Effect.fail(
    new WsRpcError({
      message: `${report.message}; restarting stream to refresh snapshot.`,
    }),
  );

// Must mirror the cases of toShellStreamEvent: events rejected here are dropped
// before the live-UI buffer so the sliding window only holds events that can
// actually project to a shell update.
function isShellRelevantEvent(event: OrchestrationEvent): boolean {
  switch (event.type) {
    case "project.created":
    case "project.meta-updated":
    case "project.deleted":
    case "thread.deleted":
      return true;
    default:
      return event.aggregateKind === "thread" && shouldPublishThreadShellForEvent(event);
  }
}

class ComputerRpcContextMiddleware extends RpcMiddleware.Service<ComputerRpcContextMiddleware>()(
  "djl/ComputerRpcContext",
  { error: WsRpcError, requiredForClient: false },
) {}
const ComputerAwareWsRpcGroup = WsRpcGroup.middleware(ComputerRpcContextMiddleware);
const computerRpcContextLayer = Layer.effect(
  ComputerRpcContextMiddleware,
  Effect.gen(function* () {
    const sessions = yield* WsConnectionSessions;
    return ((effect, options) =>
      provideWsConnectionSession(
        effect,
        sessions.lookup(Headers.get(options.headers, WS_CONNECTION_SESSION_HEADER)),
      )) satisfies RpcMiddleware.RpcMiddleware<never, WsRpcError, never>;
  }),
);

// Dictation reads Codex readiness from provider health; a Codex login without a ChatGPT
// session (API key only) can't use the ChatGPT transcription endpoint.
function codexDictationState(
  status: ServerProviderStatus | undefined,
): DictationCodexStatus["state"] {
  if (!status || !status.available) return "unavailable";
  if (status.authStatus === "unauthenticated") return "signedOut";
  if (status.voiceTranscriptionAvailable === false) return "apiKeyOnly";
  return status.voiceTranscriptionAvailable === true || status.authStatus === "authenticated"
    ? "ready"
    : "unavailable";
}

// SSH install and tunnel run on this computer's own ssh and saved keys: owner only, and never
// a device let in by an access link (those sessions carry the owner role too).
function makeMachineSshRpcHandlers(machineSsh: typeof MachineSshService.Service) {
  const requireOwner = Effect.gen(function* () {
    if ((yield* CurrentWsSessionRole) !== "owner" || (yield* CurrentWsDeviceAccess))
      return yield* Effect.fail(
        new WsRpcError({ message: "Only the desktop owner can manage DJL machines over SSH." }),
      );
  });
  const owned = <A, E, R>(effect: Effect.Effect<A, E, R>, fallbackMessage: string) =>
    requireOwner.pipe(
      Effect.andThen(effect),
      Effect.mapError((cause) => toWsRpcError(cause, fallbackMessage)),
    );
  return {
    [MACHINE_WS_METHODS.sshInspect]: (input: MachineSshByServerInput) =>
      owned(machineSsh.inspect(input), "Failed to check the server"),
    [MACHINE_WS_METHODS.sshInstall]: (input: MachineSshByServerInput) =>
      owned(machineSsh.install(input), "Failed to install DJL on the server"),
    [MACHINE_WS_METHODS.sshConnect]: (input: MachineSshByServerInput) =>
      owned(machineSsh.connect(input), "Failed to connect to the machine"),
    [MACHINE_WS_METHODS.sshDisconnect]: (input: MachineSshByServerInput) =>
      owned(machineSsh.disconnect(input), "Failed to disconnect"),
    [MACHINE_WS_METHODS.sshStop]: (input: MachineSshByServerInput) =>
      owned(machineSsh.stop(input), "Failed to stop DJL on the server"),
    [MACHINE_WS_METHODS.sshLogs]: (input: MachineSshByServerInput) =>
      owned(machineSsh.logs(input), "Failed to read the machine's logs"),
    [MACHINE_WS_METHODS.sshTools]: (input: MachineSshByServerInput) =>
      owned(machineSsh.tools(input), "Failed to check the server's tools"),
    [MACHINE_WS_METHODS.sshToolsInstall]: (input: MachineSshToolsInstallInput) =>
      owned(machineSsh.installTools(input), "Failed to install tools on the server"),
    [MACHINE_WS_METHODS.sshDesktopInspect]: (input: MachineSshByServerInput) =>
      owned(machineSsh.desktopInspect(input), "Failed to check the server's desktop"),
    [MACHINE_WS_METHODS.sshDesktopInstall]: (input: MachineSshDesktopSudoInput) =>
      owned(machineSsh.desktopInstall(input), "Failed to set up the remote desktop"),
    [MACHINE_WS_METHODS.sshDesktopStart]: (input: MachineSshByServerInput) =>
      owned(machineSsh.desktopStart(input), "Failed to start the remote desktop"),
    [MACHINE_WS_METHODS.sshDesktopLock]: (input: MachineSshByServerInput) =>
      owned(machineSsh.desktopLock(input), "Failed to lock the remote desktop"),
    [MACHINE_WS_METHODS.sshDesktopStop]: (input: MachineSshByServerInput) =>
      owned(machineSsh.desktopStop(input), "Failed to end the remote desktop"),
    [MACHINE_WS_METHODS.sshDesktopRemove]: (input: MachineSshDesktopSudoInput) =>
      owned(machineSsh.desktopRemove(input), "Failed to remove the remote desktop"),
    [MACHINE_WS_METHODS.sshUninstall]: (input: MachineSshByServerInput) =>
      owned(machineSsh.uninstall(input), "Failed to remove DJL from the server"),
    [MACHINE_WS_METHODS.sshJobs]: () =>
      owned(machineSsh.jobs(), "Failed to read the server setups"),
    [MACHINE_WS_METHODS.sshJobAck]: (input: MachineSshJobAckInput) =>
      owned(machineSsh.acknowledgeJob(input), "Failed to update the server setup"),
    [MACHINE_WS_METHODS.sshPhonePairings]: () =>
      owned(machineSsh.phonePairings(), "Failed to read the machines' phone pairing"),
  };
}

export const makeWsRpcLayer = () =>
  ComputerAwareWsRpcGroup.toLayer(
    Effect.gen(function* () {
      const checkpointDiffQuery = yield* CheckpointDiffQuery;
      const automationService = yield* AutomationService;
      const serverService = yield* ServerService;
      const serverCommandService = yield* ServerCommandService;
      const machineSsh = yield* MachineSshService;
      const groupService = yield* GroupService;
      const botService = yield* BotService;
      const historyImport = yield* HistoryImportService;
      // Desktop-started git actions fan out here so remote observers (the
      // phone bridge) can follow progress that used to reach only the caller.
      const gitActionProgressPubSub = yield* PubSub.unbounded<GitActionProgressEvent>();
      const config = yield* ServerConfig;
      const computerService = Option.getOrUndefined(yield* Effect.serviceOption(ComputerService));
      const connectionSessions = yield* WsConnectionSessions;
      const computerInterests = new ComputerEventInterests(connectionSessions.onClose);
      const computerHandlers = makeWsComputerHandlers(computerService);
      const requireComputerOwner = Effect.gen(function* () {
        if ((yield* CurrentWsSessionRole) !== "owner")
          return yield* Effect.fail(
            new WsRpcError({
              message:
                "Only the desktop owner can change Computer control or read its audit history.",
            }),
          );
      });

      const devServerManager = yield* DevServerManager;
      const documentIntelligence = yield* DocumentIntelligence;
      const documentRenderer = yield* DocumentRenderer;
      const fileSystem = yield* FileSystem.FileSystem;
      const git = yield* GitCore;
      const gitManager = yield* GitManager;
      const gitStatusBroadcaster = yield* GitStatusBroadcaster;
      const keybindings = yield* Keybindings;
      const localModels = yield* LocalModelsService;
      const codingPlans = yield* CodingPlans;
      const voiceAgent = yield* VoiceAgent;
      const providerSessions = yield* ProviderSessionDirectory;
      const ptyAdapter = yield* PtyAdapter;
      const plugins = yield* PluginsService;
      const skillsStore = yield* SkillsStoreService;
      const projectMemory = yield* ProjectMemory;
      const aiDetector = yield* AiDetectorService;
      const dictation = yield* DictationService;
      const open = yield* Open;
      const orchestrationEngine = yield* OrchestrationEngineService;
      const path = yield* Path.Path;
      const profileStatsQuery = yield* ProfileStatsQuery;
      const projectionReadModelQuery = yield* ProjectionSnapshotQuery;
      const providerAdapterRegistry = yield* ProviderAdapterRegistry;
      const providerDiscoveryService = yield* ProviderDiscoveryService;
      const providerHealth = yield* ProviderHealth;
      const isHarnessMaintenanceIdle = () =>
        Effect.runPromise(
          Effect.gen(function* () {
            if (yield* terminalManager.hasRunningProcesses) return false;
            const sessions = yield* providerService.listSessions();
            return !sessions.some(
              (session) =>
                session.status === "running" ||
                session.status === "connecting" ||
                session.activeTurnId !== undefined,
            );
          }),
        );
      const harnessTools = createHarnessToolsController({
        isIdle: isHarnessMaintenanceIdle,
        inspect: (id) =>
          Effect.runPromise(
            serverSettings.getSettings.pipe(
              Effect.flatMap((settings) => inspectHarnessTool(id, settings)),
              Effect.provideService(FileSystem.FileSystem, fileSystem),
            ),
          ),
        run: (before) =>
          Effect.runPromise(
            before.installed &&
              before.id !== "opencode" &&
              before.id !== "grok" &&
              before.id !== "kimi"
              ? providerHealth.updateProvider({ provider: before.id }).pipe(
                  Effect.flatMap((result) => {
                    const state = result.providers.find(
                      (item) => item.provider === before.id,
                    )?.updateState;
                    return state?.status === "succeeded"
                      ? Effect.void
                      : Effect.fail(new Error(state?.message ?? "Provider update failed."));
                  }),
                )
              : serverSettings.getSettings.pipe(
                  Effect.flatMap((settings) => maintainHarnessTool(before, settings)),
                  Effect.provideService(FileSystem.FileSystem, fileSystem),
                ),
          ),
      });
      const providerService = yield* ProviderService;
      const lifecycleEvents = yield* ServerLifecycleEvents;
      const runtimeStartup = yield* ServerRuntimeStartup;
      const serverEnvironment = yield* ServerEnvironment;
      const serverSettings = yield* ServerSettingsService;
      const terminalManager = yield* TerminalManager;
      const automaticUpdater = createAutomaticHarnessUpdater({
        settings: () => Effect.runPromise(serverSettings.getSettings),
        isIdle: isHarnessMaintenanceIdle,
        list: harnessTools.list,
        maintain: (input) => harnessTools.maintain(input),
        report: (provider, succeeded) => {
          void Effect.runPromise(
            Effect.logInfo("Automatic provider maintenance", { provider, succeeded }),
          );
          if (succeeded) void Effect.runPromise(providerHealth.refresh).catch(() => undefined);
        },
      });
      yield* Effect.addFinalizer(() => Effect.sync(() => automaticUpdater.stop()));
      yield* Effect.forever(
        Effect.sleep(60_000).pipe(Effect.andThen(Effect.promise(() => automaticUpdater.tick()))),
      ).pipe(Effect.forkScoped);
      const harnessLogin = createHarnessLoginController({
        terminal: terminalManager,
        cwd: config.homeDir,
      });
      yield* Effect.addFinalizer(() =>
        Effect.promise(() => harnessLogin.dispose()).pipe(Effect.catchCause(() => Effect.void)),
      );
      const textGeneration = yield* TextGeneration;
      const workspaceEntries = yield* WorkspaceEntries;
      const workspaceFileSystem = yield* WorkspaceFileSystem;
      const workPreparationQueue = yield* WorkPreparationQueue;
      const workPreparationRepository = yield* WorkPreparationRepository;

      const canonicalizeProjectWorkspaceRoot = Effect.fnUntraced(function* (
        workspaceRoot: string,
        options: { readonly createIfMissing?: boolean } = {},
      ) {
        const rawWorkspaceRoot = workspaceRoot.trim();
        const expandedWorkspaceRoot =
          rawWorkspaceRoot === "~"
            ? config.homeDir
            : rawWorkspaceRoot.startsWith("~/") || rawWorkspaceRoot.startsWith("~\\")
              ? path.join(config.homeDir, rawWorkspaceRoot.slice(2))
              : rawWorkspaceRoot;
        const normalizedWorkspaceRoot = path.resolve(expandedWorkspaceRoot);
        let workspaceStat = yield* fileSystem
          .stat(normalizedWorkspaceRoot)
          .pipe(Effect.catch(() => Effect.succeed(null)));
        if (!workspaceStat) {
          if (!options.createIfMissing) {
            return yield* new WsRpcError({
              message: `Project directory does not exist: ${normalizedWorkspaceRoot}`,
            });
          }
          yield* fileSystem.makeDirectory(normalizedWorkspaceRoot, { recursive: true }).pipe(
            Effect.mapError(
              (cause) =>
                new WsRpcError({
                  message: `Failed to create project directory: ${normalizedWorkspaceRoot}`,
                  cause,
                }),
            ),
          );
          workspaceStat = yield* fileSystem
            .stat(normalizedWorkspaceRoot)
            .pipe(Effect.catch(() => Effect.succeed(null)));
          if (!workspaceStat) {
            return yield* new WsRpcError({
              message: `Failed to create project directory: ${normalizedWorkspaceRoot}`,
            });
          }
        }
        if (workspaceStat.type !== "Directory") {
          return yield* new WsRpcError({
            message: `Project path is not a directory: ${normalizedWorkspaceRoot}`,
          });
        }
        return yield* realpathNearestExisting(normalizedWorkspaceRoot).pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
        );
      });
      // One mkdir loop shared by every container kind; the relative directory set is the
      // only thing that varies (general chats scaffold work/outputs, Studio mirrors the
      // Claude Outbox layout). Keeping a single implementation keeps error handling and
      // idempotency identical across kinds.
      const prepareWorkspaceSubdirectories = Effect.fnUntraced(function* (
        workspaceRoot: string,
        relativeDirnames: readonly string[],
      ) {
        for (const dirname of relativeDirnames) {
          const childPath = path.join(workspaceRoot, dirname);
          yield* fileSystem.makeDirectory(childPath, { recursive: true }).pipe(
            Effect.mapError(
              (cause) =>
                new WsRpcError({
                  message: `Failed to create workspace directory: ${childPath}`,
                  cause,
                }),
            ),
          );
        }
      });
      const prepareChatWorkspaceRoot = (workspaceRoot: string) =>
        prepareWorkspaceSubdirectories(workspaceRoot, CHAT_WORKSPACE_SUBDIRECTORIES);
      // Instruction files are best-effort: they steer agents toward the Outbox layout but
      // must never fail (or retry-loop) the container create that scaffolds the folders.
      const prepareStudioWorkspaceRoot = (workspaceRoot: string) =>
        prepareWorkspaceSubdirectories(workspaceRoot, STUDIO_WORKSPACE_SUBDIRECTORIES).pipe(
          Effect.andThen(
            ensureStudioWorkspaceInstructionsFiles(workspaceRoot).pipe(
              Effect.catch((cause) =>
                Effect.logWarning("failed to write studio workspace instructions", {
                  workspaceRoot,
                  cause,
                }),
              ),
              Effect.provideService(FileSystem.FileSystem, fileSystem),
              Effect.provideService(Path.Path, path),
            ),
          ),
        );

      const normalizeDispatchCommand = makeDispatchCommandNormalizer<WsRpcError>({
        attachmentsDir: config.attachmentsDir,
        chatWorkspaceRoot: config.chatWorkspaceRoot,
        studioWorkspaceRoot: config.studioWorkspaceRoot,
        fileSystem,
        path,
        canonicalizeProjectWorkspaceRoot,
        prepareChatWorkspaceRoot,
        prepareStudioWorkspaceRoot,
      });

      const importThread = makeImportThreadHandler({
        fileSystem,
        orchestrationEngine,
        path,
        platform: process.platform,
        projectionSnapshotQuery: projectionReadModelQuery,
        providerAdapterRegistry,
        providerService,
      });

      // Terminal-first threads are created with the generic "New terminal" placeholder.
      // The tracker buffers per-terminal input and, once a meaningful command is submitted,
      // surfaces a safe title used to auto-rename the thread on its first command.
      const terminalTitleTracker = new TerminalThreadTitleTracker();
      const resetTerminalTitleBuffer = (threadId: string, terminalId: string | null) =>
        Effect.sync(() => terminalTitleTracker.reset(threadId, terminalId));
      // Terminal auto-titles are best-effort metadata and must never block or fail terminal writes.
      const maybeAutoRenameTerminalThread = Effect.fnUntraced(function* (input: {
        threadId: string;
        terminalId: string;
        data: string;
      }) {
        // Workspace PTYs are not orchestration threads. Avoid chat-title work
        // on every keystroke in a multi-terminal workspace.
        if (input.threadId.startsWith("agent-workspace-")) return;
        const readModel = yield* orchestrationEngine.getReadModel();
        const thread = readModel.threads.find((entry) => entry.id === input.threadId);
        if (!thread) {
          return;
        }
        const nextTitle = terminalTitleTracker.consumeWrite({
          currentTitle: thread.title,
          data: input.data,
          terminalId: input.terminalId,
          threadId: input.threadId,
        });
        if (!nextTitle) {
          return;
        }
        yield* orchestrationEngine.dispatch({
          type: "thread.meta.update",
          commandId: CommandId.makeUnsafe(`server:terminal-title-rename:${crypto.randomUUID()}`),
          threadId: ThreadId.makeUnsafe(input.threadId),
          title: nextTitle,
        });
      });

      const stopLocalServerAndTrackedProjectRun = Effect.fnUntraced(function* (input: {
        pid: number;
        port: number;
      }) {
        const localServerSnapshot = yield* Effect.promise(() => listLocalServers());
        const localServer =
          localServerSnapshot.servers.find(
            (server) => server.pid === input.pid && server.ports.includes(input.port),
          ) ?? null;
        const result = yield* Effect.promise(() => stopLocalServer(input, localServer));
        if (localServer?.isStoppable) {
          const devServers = yield* devServerManager.list;
          const trackedServer = findProjectDevServerForLocalServer({
            localServer,
            devServers: devServers.servers,
          });
          if (trackedServer) {
            yield* devServerManager
              .stop({ projectId: trackedServer.projectId })
              .pipe(Effect.catch(() => Effect.void));
          }
        }
        return result;
      });

      const dictationContext = Effect.gen(function* () {
        const settings = yield* serverSettings.getSettings;
        const statuses = yield* providerHealth.getStatuses;
        return {
          settings: settings.dictation,
          codex: {
            state: codexDictationState(statuses.find((status) => status.provider === "codex")),
          },
        } satisfies DictationContext;
      });
      // DJL's own dictation engine hears on this computer; silence is just nothing.
      const voiceHearOnDevice: Hearing = (clip) =>
        Effect.runPromise(
          dictationContext.pipe(
            Effect.flatMap((context) =>
              dictation.transcribe(
                {
                  mimeType: "audio/wav",
                  sampleRateHz: Math.round(clip.sampleRateHz),
                  durationMs: Math.max(1, Math.round(clip.durationMs)),
                  audioBase64: Buffer.from(clip.bytes).toString("base64"),
                },
                context,
                codexDictationTranscriber,
              ),
            ),
            Effect.map((result) => result.text),
            Effect.catchTag("DictationServiceError", (error) =>
              error.code === "noSpeech" ? Effect.succeed("") : Effect.fail(error),
            ),
          ),
        );
      const codexDictationTranscriber: CodexTranscriber = (clip) =>
        Effect.runPromise(
          providerAdapterRegistry.getByProvider("codex").pipe(
            Effect.flatMap((adapter) =>
              adapter.transcribeVoice
                ? adapter.transcribeVoice({
                    provider: "codex",
                    cwd: clip.cwd ?? config.homeDir,
                    ...(clip.threadId ? { threadId: clip.threadId } : {}),
                    mimeType: clip.mimeType,
                    sampleRateHz: clip.sampleRateHz,
                    durationMs: clip.durationMs,
                    audioBase64: clip.audioBase64,
                  })
                : Effect.fail(new Error("Codex voice transcription is unavailable.")),
            ),
            Effect.map((result) => result.text),
          ),
        );

      const loadServerConfig = Effect.gen(function* () {
        const keybindingsConfig = yield* keybindings.loadConfigState;
        const providerStatuses = yield* providerHealth.getStatuses;
        const documentIntelligenceStatus = yield* documentIntelligence.status;
        return {
          cwd: config.cwd,
          homeDir: config.homeDir,
          chatWorkspaceRoot: config.chatWorkspaceRoot,
          studioWorkspaceRoot: config.studioWorkspaceRoot,
          worktreesDir: config.worktreesDir,
          keybindingsConfigPath: config.keybindingsConfigPath,
          keybindings: keybindingsConfig.keybindings,
          issues: keybindingsConfig.issues,
          providers: providerStatuses,
          availableEditors: resolveAvailableEditors(),
          workCapabilities: resolveWorkCapabilityFlags({
            releaseStage: config.workReleaseStage ?? 5,
            localOcrInstallAvailable:
              documentIntelligenceStatus.installAvailable ||
              documentIntelligenceStatus.state === "ready",
          }),
        };
      });

      const refreshGitStatus = (cwd: string) =>
        gitStatusBroadcaster.refreshStatus(cwd).pipe(Effect.catchCause(() => Effect.void));

      const toShellStreamEvent = (
        event: OrchestrationEvent,
      ): Effect.Effect<Option.Option<OrchestrationShellStreamEvent>, never> => {
        switch (event.type) {
          case "project.created":
          case "project.meta-updated":
            return projectionReadModelQuery.getProjectShellById(event.payload.projectId).pipe(
              Effect.map((project) =>
                Option.map(project, (nextProject) => ({
                  kind: "project-upserted" as const,
                  sequence: event.sequence,
                  project: nextProject,
                })),
              ),
              Effect.catch(() => Effect.succeed(Option.none())),
            );
          case "project.deleted":
            return Effect.succeed(
              Option.some({
                kind: "project-removed" as const,
                sequence: event.sequence,
                projectId: event.payload.projectId,
              }),
            );
          case "thread.deleted":
            return Effect.succeed(
              Option.some({
                kind: "thread-removed" as const,
                sequence: event.sequence,
                threadId: event.payload.threadId,
              }),
            );
          default:
            if (event.aggregateKind !== "thread") return Effect.succeed(Option.none());
            return projectionReadModelQuery
              .getThreadShellById(ThreadId.makeUnsafe(String(event.aggregateId)))
              .pipe(
                Effect.map((thread) =>
                  Option.map(thread, (nextThread) => ({
                    kind: "thread-upserted" as const,
                    sequence: event.sequence,
                    thread: nextThread,
                  })),
                ),
                Effect.catch(() => Effect.succeed(Option.none())),
              );
        }
      };

      const isThreadDetailEventFor = (threadId: ThreadId, event: OrchestrationEvent) =>
        event.aggregateKind === "thread" &&
        event.aggregateId === threadId &&
        isThreadDetailEvent(event);

      const rpcEffect = <A, E, R>(effect: Effect.Effect<A, E, R>, fallbackMessage: string) =>
        effect.pipe(Effect.mapError((cause) => toWsRpcError(cause, fallbackMessage)));
      const ownerComputerHandlers: typeof computerHandlers = {
        [COMPUTER_WS_METHODS.setControlEnabled]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.setControlEnabled](input)),
          ),
        [COMPUTER_WS_METHODS.getStatus]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getStatus](input)),
          ),
        [COMPUTER_WS_METHODS.getAuditHistory]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getAuditHistory](input)),
          ),
        [COMPUTER_WS_METHODS.provision]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.provision](input)),
          ),
        [COMPUTER_WS_METHODS.listWindows]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.listWindows](input)),
          ),
        [COMPUTER_WS_METHODS.getState]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getState](input)),
          ),
        [COMPUTER_WS_METHODS.getScreenSize]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getScreenSize](input)),
          ),
        [COMPUTER_WS_METHODS.launchApp]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.launchApp](input)),
          ),
        [COMPUTER_WS_METHODS.click]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.click](input)),
          ),
        [COMPUTER_WS_METHODS.doubleClick]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.doubleClick](input)),
          ),
        [COMPUTER_WS_METHODS.rightClick]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.rightClick](input)),
          ),
        [COMPUTER_WS_METHODS.moveCursor]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.moveCursor](input)),
          ),
        [COMPUTER_WS_METHODS.drag]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.drag](input)),
          ),
        [COMPUTER_WS_METHODS.scroll]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.scroll](input)),
          ),
        [COMPUTER_WS_METHODS.typeText]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.typeText](input)),
          ),
        [COMPUTER_WS_METHODS.pressKey]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.pressKey](input)),
          ),
        [COMPUTER_WS_METHODS.hotkey]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.hotkey](input)),
          ),
        [COMPUTER_WS_METHODS.setValue]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.setValue](input)),
          ),
        [COMPUTER_WS_METHODS.performAction]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.performAction](input)),
          ),
        [COMPUTER_WS_METHODS.selectText]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.selectText](input)),
          ),
        [COMPUTER_WS_METHODS.getThreadState]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getThreadState](input)),
          ),
        [COMPUTER_WS_METHODS.inputClick]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.inputClick](input)),
          ),
        [COMPUTER_WS_METHODS.inputScroll]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.inputScroll](input)),
          ),
        [COMPUTER_WS_METHODS.inputKey]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.inputKey](input)),
          ),
      };
      const cloudAccount = new CloudAccount({
        secretsDir: config.secretsDir,
        region: async () =>
          (await Effect.runPromise(serverSettings.getSettings)).providers.djlCloud.region,
      });
      const sitePublisher = new SitePublisher({ secretsDir: config.secretsDir });
      /** The chat's project folder, resolved on the server so clients never name a path. */
      const siteProjectRoot = (threadId: ThreadId) =>
        projectionReadModelQuery.getThreadCheckpointContext(threadId).pipe(
          Effect.map((context) =>
            Option.isNone(context)
              ? null
              : (resolveThreadWorkspaceCwd({
                  thread: {
                    id: threadId,
                    projectId: context.value.projectId,
                    envMode: context.value.envMode,
                    worktreePath: context.value.worktreePath,
                  },
                  projects: [
                    {
                      id: context.value.projectId,
                      kind: context.value.projectKind,
                      workspaceRoot: context.value.workspaceRoot,
                    },
                  ],
                }) ?? null),
          ),
        );
      const requireSiteOwner = Effect.gen(function* () {
        if ((yield* CurrentWsSessionRole) !== "owner")
          return yield* Effect.fail(
            new WsRpcError({ message: "Only the desktop owner can publish or unpublish sites." }),
          );
      });
      const sitePublishResult = (run: () => Promise<SitesPublishResult>) =>
        Effect.promise(() =>
          run().catch(
            (error: unknown): SitesPublishResult =>
              error instanceof SitePublishError
                ? {
                    status: "failed",
                    code: error.code,
                    message: error.message,
                    ...(error.log ? { log: error.log } : {}),
                  }
                : {
                    status: "failed",
                    code: "cloud_error",
                    message: error instanceof Error ? error.message : "Publishing failed.",
                  },
          ),
        );

      // Extra Claude Code / Codex accounts share the Agent workspace profile folders.
      const cliAccountOptions = { root: cliAccountsRoot(config.baseDir), homeDir: config.homeDir };

      return WsRpcGroup.of({
        ...ownerComputerHandlers,
        ...makeMachineRpcHandlers(config),
        ...makeMachineSshRpcHandlers(machineSsh),
        [COMPUTER_WS_METHODS.setControlEnabled]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.setControlEnabled](input)),
          ),
        [COMPUTER_WS_METHODS.provision]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.provision](input)),
          ),
        [COMPUTER_WS_METHODS.getAuditHistory]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(computerHandlers[COMPUTER_WS_METHODS.getAuditHistory](input)),
          ),
        [COMPUTER_WS_METHODS.getThreadState]: (input, { headers }) =>
          requireComputerOwner.pipe(
            Effect.andThen(
              Effect.suspend(() => {
                computerInterests.watch(
                  Headers.get(headers, WS_CONNECTION_SESSION_HEADER),
                  input.threadId,
                );
                return computerHandlers[COMPUTER_WS_METHODS.getThreadState](input);
              }),
            ),
          ),
        [COMPUTER_WS_METHODS.subscribeEvents]: (_, { headers }) =>
          Stream.unwrap(
            requireComputerOwner.pipe(
              Effect.as(
                computerService?.supported !== true
                  ? Stream.never
                  : Stream.callback<ComputerEvent>((queue) =>
                      Effect.gen(function* () {
                        const unsubscribe = computerInterests.subscribe(
                          Headers.get(headers, WS_CONNECTION_SESSION_HEADER),
                          computerService.manager.onEvent.bind(computerService.manager),
                          (event) => {
                            Effect.runFork(Queue.offer(queue, event).pipe(Effect.asVoid));
                          },
                        );
                        yield* Effect.addFinalizer(() => Effect.sync(unsubscribe));
                      }),
                    ),
              ),
            ),
          ),

        // The agent-desktop engine's live activity, for the desktop's cursor overlay and preview.
        [AGENT_COMPUTER_WS_METHODS.subscribe]: (input) =>
          Stream.unwrap(
            requireComputerOwner.pipe(
              Effect.as(
                Stream.callback<AgentComputerEvent>((queue) =>
                  Effect.gen(function* () {
                    const unsubscribe = agentComputerHub.subscribe(
                      (event) => {
                        Effect.runFork(Queue.offer(queue, event).pipe(Effect.asVoid));
                      },
                      { cursor: input.cursor },
                    );
                    yield* Effect.addFinalizer(() => Effect.sync(unsubscribe));
                  }),
                ),
              ),
            ),
          ),
        [AGENT_COMPUTER_WS_METHODS.thumbnail]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(Effect.promise(() => agentComputerHub.thumbnail(input.windowId))),
          ),
        [AGENT_COMPUTER_WS_METHODS.getStatus]: () =>
          requireComputerOwner.pipe(
            Effect.andThen(Effect.promise(() => agentComputerHub.status())),
          ),
        // The floating preview's Stop and Settings' Stop all: the same path as a chat's Stop, which
        // ends the computer action at once and interrupts the turn.
        [AGENT_COMPUTER_WS_METHODS.stop]: (input) =>
          requireComputerOwner.pipe(
            Effect.andThen(
              Effect.gen(function* () {
                const stopped = agentComputerHub.stop(input.threadId);
                for (const threadId of stopped)
                  yield* orchestrationEngine
                    .dispatch({
                      type: "thread.turn.interrupt",
                      commandId: CommandId.makeUnsafe(
                        `server:computer-stop:${crypto.randomUUID()}`,
                      ),
                      threadId: ThreadId.makeUnsafe(threadId),
                      createdAt: new Date().toISOString(),
                    })
                    .pipe(Effect.ignore);
                return { stopped: stopped.map((threadId) => ThreadId.makeUnsafe(threadId)) };
              }),
            ),
          ),

        [ORCHESTRATION_WS_METHODS.dispatchCommand]: (command) =>
          Effect.gen(function* () {
            if (command.type === "thread.turn.start") noteTurnReceived(command.message.messageId);
            const { command: normalizedCommand, prepareWorkspaceRoot } =
              yield* normalizeDispatchCommand({ command });
            let commandWithComputerControl = normalizedCommand;
            if (
              normalizedCommand.type === "thread.turn.start" &&
              computerService &&
              process.env.DJL_COMPUTER_ENGINE === "cua"
            ) {
              yield* requireComputerOwner;
              const state = yield* Effect.promise(() =>
                computerService.manager.getThreadState(normalizedCommand.threadId),
              );
              commandWithComputerControl = {
                ...normalizedCommand,
                computerControl: {
                  ...resolveDjlComputerIntent(normalizedCommand),
                  generation: state.controlGeneration ?? 0,
                },
              };
            }
            const result = yield* runtimeStartup.enqueueCommand(
              orchestrationEngine.dispatch(commandWithComputerControl),
            );
            // Only scaffold managed workspace-root subdirectories (Inbox/Outbox/work/outputs)
            // AFTER the decider has accepted the command. A rejected dispatch (e.g. a
            // cross-kind workspace-root ownership conflict) must never mutate the filesystem.
            if (prepareWorkspaceRoot) {
              yield* prepareWorkspaceRoot;
            }
            return {
              commandId: normalizedCommand.commandId,
              status: "confirmed" as const,
              sequence: result.sequence,
            };
          }).pipe(
            Effect.mapError((cause) =>
              toWsRpcError(cause, "Failed to dispatch orchestration command", {
                commandId: command.commandId,
                status: "failed",
              }),
            ),
          ),
        [ORCHESTRATION_WS_METHODS.importThread]: (input) =>
          rpcEffect(importThread(input), "Failed to import thread"),
        [ORCHESTRATION_WS_METHODS.getSnapshot]: () =>
          rpcEffect(
            projectionReadModelQuery.getSnapshot(),
            "Failed to load orchestration snapshot",
          ),
        [ORCHESTRATION_WS_METHODS.getShellSnapshot]: () =>
          rpcEffect(
            projectionReadModelQuery.getShellSnapshot(),
            "Failed to load orchestration shell snapshot",
          ),
        [ORCHESTRATION_WS_METHODS.repairState]: () =>
          rpcEffect(orchestrationEngine.repairState(), "Failed to repair orchestration state"),
        [ORCHESTRATION_WS_METHODS.getTurnDiff]: (input) =>
          rpcEffect(checkpointDiffQuery.getTurnDiff(input), "Failed to load turn diff"),
        [ORCHESTRATION_WS_METHODS.getMessagePage]: (input) =>
          rpcEffect(
            projectionReadModelQuery.getMessagePage(input),
            "Failed to read earlier messages",
          ),
        [ORCHESTRATION_WS_METHODS.getFullThreadDiff]: (input) =>
          rpcEffect(
            checkpointDiffQuery.getFullThreadDiff(input),
            "Failed to load full thread diff",
          ),
        [ORCHESTRATION_WS_METHODS.replayEvents]: (input) =>
          rpcEffect(
            Stream.runCollect(
              orchestrationEngine.readEvents(
                clamp(input.fromSequenceExclusive, {
                  maximum: Number.MAX_SAFE_INTEGER,
                  minimum: 0,
                }),
                input.threadId,
              ),
            ).pipe(Effect.map((events) => Array.from(events))),
            "Failed to replay orchestration events",
          ),
        [ORCHESTRATION_WS_METHODS.subscribeShell]: () =>
          Stream.unwrap(
            projectionReadModelQuery.getShellSnapshot().pipe(
              Effect.map((snapshot) =>
                Stream.concat(
                  Stream.succeed({ kind: "snapshot" as const, snapshot }),
                  // Durable replay closes the snapshot-to-live subscription gap.
                  bufferLiveUiStream(
                    orchestrationEngine
                      .streamDomainEventsFrom(snapshot.snapshotSequence)
                      .pipe(Stream.filter(isShellRelevantEvent)),
                    {
                      label: "orchestration.shell",
                      onDroppedEvents: failLiveUiStreamForSnapshotResync,
                    },
                  ).pipe(
                    Stream.mapEffect(toShellStreamEvent),
                    Stream.flatMap((event) =>
                      Option.isSome(event) ? Stream.succeed(event.value) : Stream.empty,
                    ),
                  ),
                ).pipe(
                  Stream.mapError((cause) =>
                    toWsRpcError(cause, "Failed to resume shell event stream"),
                  ),
                ),
              ),
              Effect.mapError((cause) => toWsRpcError(cause, "Failed to load shell snapshot")),
            ),
          ),
        [ORCHESTRATION_WS_METHODS.unsubscribeShell]: () => Effect.void,
        [ORCHESTRATION_WS_METHODS.subscribeThread]: (input) =>
          Stream.unwrap(
            projectionReadModelQuery
              .getThreadDetailSnapshotById(input.threadId, input.recentMessages)
              .pipe(
                Effect.map((snapshot) =>
                  Option.match(snapshot, {
                    onNone: () => Stream.empty,
                    onSome: (value) =>
                      Stream.concat(
                        Stream.succeed({ kind: "snapshot" as const, snapshot: value }),
                        // Snapshot first, then persisted catch-up, then live events.
                        bufferLiveUiStream(
                          orchestrationEngine
                            .streamDomainEventsFrom(value.snapshotSequence, input.threadId)
                            .pipe(
                              Stream.filter((event) =>
                                isThreadDetailEventFor(input.threadId, event),
                              ),
                            ),
                          {
                            label: "orchestration.thread-detail",
                            onDroppedEvents: failLiveUiStreamForSnapshotResync,
                          },
                        ).pipe(
                          Stream.map(
                            (event): OrchestrationThreadStreamItem => ({
                              kind: "event",
                              event,
                            }),
                          ),
                        ),
                      ).pipe(
                        Stream.mapError((cause) =>
                          toWsRpcError(cause, "Failed to resume thread event stream"),
                        ),
                      ),
                  }),
                ),
                Effect.mapError((cause) => toWsRpcError(cause, "Failed to load thread snapshot")),
              ),
          ),
        [ORCHESTRATION_WS_METHODS.unsubscribeThread]: () => Effect.void,
        [WS_METHODS.subscribeOrchestrationDomainEvents]: (input) => {
          const stream =
            input.fromSequenceExclusive === undefined
              ? orchestrationEngine.streamDomainEvents
              : orchestrationEngine.streamDomainEventsFrom(input.fromSequenceExclusive);
          return bufferLiveUiStream(stream, {
            label: "orchestration.domain-events",
            ...(input.fromSequenceExclusive === undefined
              ? {}
              : { onDroppedEvents: failLiveUiStreamForSnapshotResync }),
          }).pipe(
            Stream.mapError((cause) =>
              toWsRpcError(cause, "Failed to resume orchestration domain events"),
            ),
          );
        },

        [WS_METHODS.projectsListDirectories]: (input) =>
          rpcEffect(
            workspaceEntries.listDirectories(input),
            "Failed to list workspace directories",
          ),
        [WS_METHODS.projectsSearchEntries]: (input) =>
          rpcEffect(workspaceEntries.search(input), "Failed to search workspace entries"),
        [WS_METHODS.projectsDiscoverScripts]: (input) =>
          rpcEffect(workspaceEntries.discoverScripts(input), "Failed to discover project scripts"),
        [WS_METHODS.projectsSearchLocalEntries]: (input) =>
          rpcEffect(workspaceEntries.searchLocal(input), "Failed to search local entries"),
        [WS_METHODS.projectsReadFile]: (input) =>
          rpcEffect(workspaceFileSystem.readFile(input), "Failed to read workspace file"),
        [WS_METHODS.projectsCreateLocalFilePreviewGrant]: (input) =>
          rpcEffect(
            Effect.promise(() => createLocalPreviewGrant({ requestedPath: input.path })),
            "Failed to create local file preview grant",
          ),
        [WS_METHODS.projectsWriteFile]: (input) =>
          rpcEffect(workspaceFileSystem.writeFile(input), "Failed to write workspace file"),
        [WS_METHODS.projectsRunDevServer]: (input) =>
          rpcEffect(devServerManager.run(input), "Failed to start dev server"),
        [WS_METHODS.projectsStopDevServer]: (input) =>
          rpcEffect(devServerManager.stop(input), "Failed to stop dev server"),
        [WS_METHODS.projectsListDevServers]: () =>
          rpcEffect(devServerManager.list, "Failed to list dev servers"),
        [WS_METHODS.subscribeProjectDevServerEvents]: () =>
          Stream.concat(
            Stream.fromEffect(
              devServerManager.list.pipe(
                Effect.map(
                  (result): ProjectDevServerEvent => ({
                    type: "snapshot",
                    servers: result.servers,
                  }),
                ),
              ),
            ),
            bufferLiveUiStream(devServerManager.stream, {
              label: "projects.dev-servers",
              onDroppedEvents: failLiveUiStreamForSnapshotResync,
            }),
          ),
        [WS_METHODS.studioListThreadOutputs]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              // Self-heal the Studio folder tree: an accepted create whose deferred scaffold
              // failed (crash, transient FS error) must not leave Studio without its Outbox
              // forever. mkdir -p is idempotent and cheap, and this endpoint only fires while
              // a Studio chat's environment panel is actually open. Failures degrade to the
              // empty-list behavior.
              yield* prepareStudioWorkspaceRoot(config.studioWorkspaceRoot).pipe(
                Effect.catch(() => Effect.void),
              );
              // Checkpoints cover Git workspaces; file-change activities preserve the same
              // attribution in the default non-Git Studio root. Unknown/non-Studio ids stay empty.
              const context = yield* projectionReadModelQuery.getThreadCheckpointContext(
                input.threadId,
                { includeFileChangeActivityPayloads: true },
              );
              if (Option.isNone(context) || context.value.projectKind !== "studio") {
                return { entries: [] };
              }
              const workspaceCwd = resolveThreadWorkspaceCwd({
                thread: {
                  id: input.threadId,
                  projectId: context.value.projectId,
                  envMode: context.value.envMode,
                  worktreePath: context.value.worktreePath,
                },
                projects: [
                  {
                    id: context.value.projectId,
                    kind: context.value.projectKind,
                    workspaceRoot: context.value.workspaceRoot,
                  },
                ],
              });
              if (!workspaceCwd) {
                return { entries: [] };
              }
              return yield* listStudioThreadOutputs({
                workspaceRoot: workspaceCwd,
                checkpoints: context.value.checkpoints,
                ...(context.value.fileChangeActivityPayloads
                  ? { fileChangeActivityPayloads: context.value.fileChangeActivityPayloads }
                  : {}),
              });
            }),
            "Failed to list studio thread outputs",
          ),
        [WS_METHODS.workDocumentIntelligenceStatus]: () =>
          config.workReleaseStage !== undefined && config.workReleaseStage < 3
            ? Effect.succeed({
                state: "unavailable" as const,
                installAvailable: false,
                version: null,
                engineVersion: null,
                detail: "Local document intelligence is disabled by the DJL Work rollout policy.",
              })
            : rpcEffect(documentIntelligence.status, "Failed to read document-intelligence status"),
        [WS_METHODS.workDocumentIntelligenceInstall]: () =>
          (config.workReleaseStage ?? 5) < 3
            ? Effect.fail(
                new WsRpcError({ message: "Document intelligence is disabled by policy." }),
              )
            : rpcEffect(
                documentIntelligence.install.pipe(
                  Effect.tap(() => workPreparationQueue.resumeNeedsInput),
                ),
                "Failed to install document intelligence",
              ),
        [WS_METHODS.workDocumentIntelligenceRepair]: () =>
          (config.workReleaseStage ?? 5) < 3
            ? Effect.fail(
                new WsRpcError({ message: "Document intelligence is disabled by policy." }),
              )
            : rpcEffect(
                documentIntelligence.repair.pipe(
                  Effect.tap(() => workPreparationQueue.resumeNeedsInput),
                ),
                "Failed to repair document intelligence",
              ),
        [WS_METHODS.workDocumentIntelligenceUninstall]: () =>
          rpcEffect(documentIntelligence.uninstall, "Failed to uninstall document intelligence"),
        [WS_METHODS.workResolveArtifactPath]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const context = yield* projectionReadModelQuery.getThreadCheckpointContext(
                input.threadId,
              );
              if (Option.isNone(context)) {
                return yield* new WsRpcError({ message: "Work task was not found." });
              }
              const resolvedPath = yield* Effect.tryPromise(() =>
                resolveWorkArtifactPath({
                  threadId: input.threadId,
                  projectId: context.value.projectId,
                  projectKind: context.value.projectKind,
                  projectWorkspaceRoot: context.value.workspaceRoot,
                  envMode: context.value.envMode,
                  worktreePath: context.value.worktreePath,
                  requestedPath: input.path,
                }),
              );
              return { path: resolvedPath };
            }),
            "Failed to resolve Work artifact",
          ),
        [WS_METHODS.workPreviewDocument]: (input) =>
          (config.workReleaseStage ?? 5) < 2
            ? Effect.fail(new WsRpcError({ message: "Work document previews are disabled." }))
            : rpcEffect(
                Effect.gen(function* () {
                  const context = yield* projectionReadModelQuery.getThreadCheckpointContext(
                    input.threadId,
                  );
                  if (Option.isNone(context) || context.value.projectKind !== "studio") {
                    return yield* new WsRpcError({ message: "Work task was not found." });
                  }
                  return yield* Effect.tryPromise(() =>
                    previewWorkDocument({
                      threadId: input.threadId,
                      projectId: context.value.projectId,
                      projectKind: context.value.projectKind,
                      projectWorkspaceRoot: context.value.workspaceRoot,
                      envMode: context.value.envMode,
                      worktreePath: context.value.worktreePath,
                      requestedPath: input.path,
                    }),
                  );
                }),
                "Failed to preview Work document",
              ),
        [WS_METHODS.workDocumentRendererStatus]: () =>
          (config.workReleaseStage ?? 5) < 2
            ? Effect.succeed({
                state: "unavailable" as const,
                installAvailable: false,
                version: null,
                rendererVersion: null,
                detail: "Native document previews are disabled by the DJL Work rollout policy.",
              })
            : rpcEffect(documentRenderer.status, "Failed to read document-viewer status"),
        [WS_METHODS.workDocumentRendererInstall]: () =>
          rpcEffect(documentRenderer.install, "Failed to install the document viewer"),
        [WS_METHODS.workDocumentRendererRepair]: () =>
          rpcEffect(documentRenderer.repair, "Failed to repair the document viewer"),
        [WS_METHODS.workDocumentRendererUninstall]: () =>
          rpcEffect(documentRenderer.uninstall, "Failed to uninstall the document viewer"),
        [WS_METHODS.workRequestDocumentRender]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const context = yield* projectionReadModelQuery.getThreadCheckpointContext(
                input.threadId,
              );
              if (Option.isNone(context) || context.value.projectKind !== "studio") {
                return yield* new WsRpcError({ message: "Work task was not found." });
              }
              const filePath = yield* Effect.tryPromise(() =>
                resolveWorkArtifactPath({
                  threadId: input.threadId,
                  projectId: context.value.projectId,
                  projectKind: context.value.projectKind,
                  projectWorkspaceRoot: context.value.workspaceRoot,
                  envMode: context.value.envMode,
                  worktreePath: context.value.worktreePath,
                  requestedPath: input.path,
                }),
              );
              return yield* documentRenderer.requestRender({
                threadId: input.threadId,
                projectId: context.value.projectId,
                filePath,
              });
            }),
            "Failed to request document render",
          ),
        [WS_METHODS.workGetDocumentRender]: (input) =>
          rpcEffect(documentRenderer.getRender(input), "Failed to read document render"),
        [WS_METHODS.workCancelDocumentRender]: (input) =>
          rpcEffect(documentRenderer.cancelRender(input), "Failed to cancel document render"),
        [WS_METHODS.subscribeWorkDocumentRenderEvents]: () =>
          bufferLiveUiStream(documentRenderer.events, {
            label: "work.document-renders",
          }),
        [WS_METHODS.localModelsGetSnapshot]: () =>
          rpcEffect(localModels.getSnapshot, "Failed to load local models"),
        [WS_METHODS.localModelsRefresh]: () =>
          rpcEffect(localModels.refresh, "Failed to refresh local models"),
        [WS_METHODS.localModelsStartRuntime]: (input) =>
          rpcEffect(localModels.startRuntime(input), "Failed to start local model runtime"),
        [WS_METHODS.localModelsInstallModel]: (input) =>
          rpcEffect(localModels.installModel(input), "Failed to install local model"),
        [WS_METHODS.localModelsCancelInstall]: (input) =>
          rpcEffect(localModels.cancelInstall(input), "Failed to cancel local model install"),
        [WS_METHODS.localModelsStartSetup]: (input) =>
          rpcEffect(localModels.startSetup(input), "Failed to start local AI setup"),
        [WS_METHODS.localModelsRetrySetup]: (input) =>
          rpcEffect(localModels.retrySetup(input), "Failed to retry local AI setup"),
        [WS_METHODS.localModelsCancelSetup]: (input) =>
          rpcEffect(localModels.cancelSetup(input), "Failed to cancel local AI setup"),
        [WS_METHODS.localModelsRerunCapabilityCheck]: (input) =>
          rpcEffect(
            localModels.rerunCapabilityCheck(input),
            "Failed to rerun local model capability check",
          ),
        [WS_METHODS.localModelsRemoveModel]: (input) =>
          rpcEffect(localModels.removeModel(input), "Failed to remove local model"),
        [WS_METHODS.localModelsRemoveLegacyRuntime]: () =>
          rpcEffect(localModels.removeLegacyRuntime, "Failed to remove DJL's old local AI"),
        [WS_METHODS.subscribeLocalModelEvents]: () =>
          // Local models exist only in the desktop app. Every client subscribes, so outside it
          // the stream stays silent: failing it made web clients reconnect in a loop.
          config.mode !== "desktop"
            ? Stream.never
            : Stream.merge(
                Stream.fromEffect(
                  localModels.getSnapshot.pipe(
                    Effect.map((snapshot) => ({ type: "snapshot.updated" as const, snapshot })),
                    Effect.mapError((cause) =>
                      toWsRpcError(cause, "Failed to load local model snapshot"),
                    ),
                  ),
                ),
                bufferLiveUiStream(localModels.events, { label: "localModels.events" }),
              ),
        [WS_METHODS.pluginsGetSnapshot]: () =>
          rpcEffect(plugins.getSnapshot, "Failed to load plugins"),
        [WS_METHODS.pluginsInstall]: (input) =>
          rpcEffect(plugins.install(input), "Failed to add plugin"),
        [WS_METHODS.pluginsUninstall]: (input) =>
          rpcEffect(plugins.uninstall(input), "Failed to uninstall plugin"),
        [WS_METHODS.pluginsSetEnabled]: (input) =>
          rpcEffect(plugins.setEnabled(input), "Failed to update plugin"),
        [WS_METHODS.pluginsConnectApp]: (input) =>
          rpcEffect(plugins.connectApp(input), "Failed to start plugin sign-in"),
        [WS_METHODS.pluginsDisconnectApp]: (input) =>
          rpcEffect(plugins.disconnectApp(input), "Failed to disconnect plugin"),
        [WS_METHODS.pluginsAddCustomServer]: (input) =>
          rpcEffect(plugins.addCustomServer(input), "Failed to add the server"),
        [WS_METHODS.pluginsCreateSkill]: (input) =>
          rpcEffect(plugins.createSkill(input), "Failed to create the skill"),
        [WS_METHODS.pluginsSaveAppToken]: (input) =>
          rpcEffect(plugins.saveAppToken(input), "Failed to save the access token"),
        [WS_METHODS.pluginsImportManifest]: (input) =>
          rpcEffect(plugins.importManifest(input), "Failed to add the plugin"),
        [WS_METHODS.pluginsAddMarketplace]: (input) =>
          rpcEffect(plugins.addMarketplace(input), "Failed to add the marketplace"),
        [WS_METHODS.pluginsRefreshMarketplace]: (input) =>
          rpcEffect(plugins.refreshMarketplace(input), "Failed to refresh the marketplace"),
        [WS_METHODS.pluginsRemoveMarketplace]: (input) =>
          rpcEffect(plugins.removeMarketplace(input), "Failed to remove the marketplace"),
        [WS_METHODS.projectMemoryList]: (input) =>
          rpcEffect(
            projectMemory
              .list(
                input.projectId,
                input.includeTaskHistory === undefined
                  ? {}
                  : { includeTaskHistory: input.includeTaskHistory },
              )
              .pipe(Effect.map((items) => ({ items: [...items] }))),
            "Failed to list project memory",
          ),
        [WS_METHODS.projectMemorySave]: (input) =>
          rpcEffect(projectMemory.save(input), "Failed to save project memory"),
        [WS_METHODS.projectMemoryRename]: (input) =>
          rpcEffect(projectMemory.rename(input), "Failed to rename project memory"),
        [WS_METHODS.projectMemoryDelete]: (input) =>
          rpcEffect(projectMemory.delete(input), "Failed to delete project memory"),
        [WS_METHODS.aiDetectorGetState]: () =>
          rpcEffect(aiDetector.getState, "Failed to load AI detector state"),
        [WS_METHODS.aiDetectorInstallModel]: (input) =>
          rpcEffect(aiDetector.installModel(input), "Failed to install AI detector model"),
        [WS_METHODS.aiDetectorCancelInstall]: (input) =>
          rpcEffect(aiDetector.cancelInstall(input), "Failed to cancel AI detector install"),
        [WS_METHODS.aiDetectorRemoveModel]: (input) =>
          rpcEffect(aiDetector.removeModel(input), "Failed to remove AI detector model"),
        [WS_METHODS.aiDetectorClearCache]: () =>
          rpcEffect(aiDetector.clearCache, "Failed to clear AI detector cache"),
        [WS_METHODS.subscribeAiDetectorEvents]: () =>
          Stream.merge(
            Stream.fromEffect(
              aiDetector.getState.pipe(
                Effect.map((state) => ({ type: "state.updated" as const, state })),
                Effect.mapError((cause) => toWsRpcError(cause, "Failed to load AI detector state")),
              ),
            ),
            bufferLiveUiStream(aiDetector.events, { label: "aiDetector.events" }),
          ),
        [WS_METHODS.dictationGetStatus]: () =>
          rpcEffect(
            dictationContext.pipe(Effect.flatMap(dictation.getStatus)),
            "Failed to load dictation status",
          ),
        [WS_METHODS.dictationTranscribe]: (input) =>
          rpcEffect(
            dictationContext.pipe(
              Effect.flatMap((context) =>
                dictation.transcribe(input, context, codexDictationTranscriber),
              ),
            ),
            "Voice transcription failed",
          ),
        [WS_METHODS.dictationInstall]: (input) =>
          rpcEffect(
            dictationContext.pipe(Effect.flatMap((context) => dictation.install(input, context))),
            "Failed to start the dictation download",
          ),
        [WS_METHODS.dictationCancelInstall]: (input) =>
          rpcEffect(
            dictationContext.pipe(
              Effect.flatMap((context) => dictation.cancelInstall(input, context)),
            ),
            "Failed to cancel the dictation download",
          ),
        [WS_METHODS.dictationRemoveModel]: (input) =>
          rpcEffect(
            dictationContext.pipe(
              Effect.flatMap((context) => dictation.removeModel(input, context)),
            ),
            "Failed to remove the Whisper model",
          ),
        [WS_METHODS.subscribeDictationEvents]: () =>
          Stream.merge(
            Stream.fromEffect(
              dictationContext.pipe(
                Effect.flatMap(dictation.getStatus),
                Effect.map((status) => ({ type: "status.updated" as const, status })),
                Effect.mapError((cause) => toWsRpcError(cause, "Failed to load dictation status")),
              ),
            ),
            bufferLiveUiStream(dictation.events, { label: "dictation.events" }),
          ),
        [WS_METHODS.workListPreparedDocuments]: (input) =>
          (config.workReleaseStage ?? 5) < 2
            ? Effect.succeed({ artifacts: [] })
            : rpcEffect(
                Effect.gen(function* () {
                  const context = yield* projectionReadModelQuery.getThreadCheckpointContext(
                    input.threadId,
                  );
                  if (Option.isNone(context) || context.value.projectKind !== "studio") {
                    return { artifacts: [] };
                  }

                  const artifacts = yield* workPreparationRepository.listRecentArtifactsForThread(
                    input.threadId,
                  );
                  const seenAttachments = new Set<string>();
                  return {
                    artifacts: artifacts.flatMap((artifact) => {
                      if (seenAttachments.has(artifact.attachmentId)) return [];
                      seenAttachments.add(artifact.attachmentId);
                      return [toDocumentArtifactPreview(artifact)];
                    }),
                  };
                }),
                "Failed to list prepared documents",
              ),
        [WS_METHODS.filesystemBrowse]: (input) =>
          rpcEffect(workspaceEntries.browse(input), "Failed to browse filesystem"),
        [WS_METHODS.shellOpenInEditor]: (input) =>
          rpcEffect(open.openInEditor(input), "Failed to open editor"),

        [WS_METHODS.gitGithubRepository]: (input) =>
          rpcEffect(resolveGitHubRepository(git, input.cwd), "Failed to resolve GitHub repository"),
        [WS_METHODS.gitStatus]: (input) =>
          rpcEffect(gitStatusBroadcaster.getStatus(input), "Failed to read git status"),
        [WS_METHODS.gitReadWorkingTreeDiff]: (input) =>
          rpcEffect(gitManager.readWorkingTreeDiff(input), "Failed to read working tree diff"),
        [WS_METHODS.gitSummarizeDiff]: (input) =>
          rpcEffect(gitManager.summarizeDiff(input), "Failed to summarize diff"),
        [WS_METHODS.gitPull]: (input) =>
          rpcEffect(
            git.pullCurrentBranch(input.cwd).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to pull branch",
          ),
        [WS_METHODS.gitRunStackedAction]: (input) =>
          bufferLiveUiStream(
            Stream.callback<GitActionProgressEvent, WsRpcError>((queue) =>
              gitManager
                .runStackedAction(input, {
                  actionId: input.actionId,
                  progressReporter: {
                    publish: (event) =>
                      Queue.offer(queue, event).pipe(
                        Effect.andThen(PubSub.publish(gitActionProgressPubSub, event)),
                        Effect.asVoid,
                      ),
                  },
                })
                .pipe(
                  Effect.tap(() => refreshGitStatus(input.cwd)),
                  Effect.matchCauseEffect({
                    onFailure: (cause) =>
                      Queue.fail(queue, toWsRpcError(cause, "Git action failed")),
                    onSuccess: () => Queue.end(queue).pipe(Effect.asVoid),
                  }),
                ),
            ),
            { label: "git.stacked-action" },
          ),
        [WS_METHODS.gitResolvePullRequest]: (input) =>
          rpcEffect(gitManager.resolvePullRequest(input), "Failed to resolve pull request"),
        [WS_METHODS.gitPullRequestSnapshot]: (input) =>
          rpcEffect(
            gitManager.pullRequestSnapshot(input),
            "Failed to load pull request checks and comments",
          ),
        [WS_METHODS.gitMergePullRequest]: (input) =>
          rpcEffect(gitManager.mergePullRequest(input), "Failed to merge the pull request"),
        [WS_METHODS.gitDeletePullRequestBranch]: (input) =>
          rpcEffect(
            gitManager.deletePullRequestBranch(input),
            "Failed to delete the pull request's branch",
          ),
        [WS_METHODS.gitPreparePullRequestThread]: (input) =>
          rpcEffect(
            gitManager
              .preparePullRequestThread(input)
              .pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to prepare pull request thread",
          ),
        [WS_METHODS.gitListBranches]: (input) =>
          rpcEffect(git.listBranches(input), "Failed to list branches"),
        [WS_METHODS.gitCreateWorktree]: (input) =>
          rpcEffect(
            git.createWorktree(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to create worktree",
          ),
        [WS_METHODS.gitCreateDetachedWorktree]: (input) =>
          rpcEffect(
            git.createDetachedWorktree(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to create detached worktree",
          ),
        [WS_METHODS.gitRemoveWorktree]: (input) =>
          rpcEffect(
            git.removeWorktree(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to remove worktree",
          ),
        [WS_METHODS.gitCreateBranch]: (input) =>
          rpcEffect(
            git.createBranch(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to create branch",
          ),
        [WS_METHODS.gitCheckout]: (input) =>
          rpcEffect(
            Effect.scoped(git.checkoutBranch(input)).pipe(
              Effect.tap(() => refreshGitStatus(input.cwd)),
            ),
            "Failed to checkout branch",
          ),
        [WS_METHODS.gitStashAndCheckout]: (input) =>
          rpcEffect(
            Effect.scoped(git.stashAndCheckout(input)).pipe(
              Effect.tap(() => refreshGitStatus(input.cwd)),
            ),
            "Failed to stash and checkout",
          ),
        [WS_METHODS.gitStashDrop]: (input) =>
          rpcEffect(
            git.stashDrop(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to drop stash",
          ),
        [WS_METHODS.gitStashInfo]: (input) =>
          rpcEffect(git.stashInfo(input), "Failed to read stash"),
        [WS_METHODS.gitRemoveIndexLock]: (input) =>
          rpcEffect(git.removeIndexLock(input), "Failed to remove Git index lock"),
        [WS_METHODS.gitInit]: (input) =>
          rpcEffect(
            git.initRepo(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to initialize repository",
          ),
        [WS_METHODS.gitStageFiles]: (input) =>
          rpcEffect(
            git.stageFiles(input.cwd, input.paths).pipe(
              Effect.tap(() => refreshGitStatus(input.cwd)),
              Effect.as({ ok: true }),
            ),
            "Failed to stage files",
          ),
        [WS_METHODS.gitUnstageFiles]: (input) =>
          rpcEffect(
            git.unstageFiles(input.cwd, input.paths).pipe(
              Effect.tap(() => refreshGitStatus(input.cwd)),
              Effect.as({ ok: true }),
            ),
            "Failed to unstage files",
          ),
        [WS_METHODS.gitHandoffThread]: (input) =>
          rpcEffect(
            gitManager.handoffThread(input).pipe(Effect.tap(() => refreshGitStatus(input.cwd))),
            "Failed to hand off thread",
          ),

        [WS_METHODS.terminalList]: () =>
          rpcEffect(terminalManager.listSessions, "Failed to list terminals"),
        [WS_METHODS.terminalOpen]: (input) =>
          rpcEffect(
            resetTerminalTitleBuffer(input.threadId, input.terminalId ?? DEFAULT_TERMINAL_ID).pipe(
              Effect.andThen(
                serverSettings.getSettings.pipe(
                  Effect.flatMap((settings) =>
                    openProfileTerminal(
                      input,
                      settings,
                      path.join(config.baseDir, "userdata", "terminal-accounts"),
                      terminalManager,
                    ),
                  ),
                ),
              ),
            ),
            "Failed to open terminal",
          ),
        [WS_METHODS.terminalWrite]: (input) =>
          rpcEffect(
            terminalManager.write(input).pipe(
              Effect.tap(() =>
                maybeAutoRenameTerminalThread({
                  threadId: input.threadId,
                  terminalId: input.terminalId ?? DEFAULT_TERMINAL_ID,
                  data: input.data,
                }).pipe(Effect.catch(() => Effect.void)),
              ),
            ),
            "Failed to write terminal",
          ),
        [WS_METHODS.terminalAckOutput]: (input) =>
          rpcEffect(terminalManager.ackOutput(input), "Failed to acknowledge terminal output"),
        [WS_METHODS.terminalResize]: (input) =>
          rpcEffect(terminalManager.resize(input), "Failed to resize terminal"),
        [WS_METHODS.terminalClear]: (input) =>
          rpcEffect(terminalManager.clear(input), "Failed to clear terminal"),
        [WS_METHODS.terminalRestart]: (input) =>
          rpcEffect(
            resetTerminalTitleBuffer(input.threadId, input.terminalId ?? DEFAULT_TERMINAL_ID).pipe(
              Effect.andThen(terminalManager.restart(input)),
            ),
            "Failed to restart terminal",
          ),
        [WS_METHODS.terminalClose]: (input) =>
          rpcEffect(
            resetTerminalTitleBuffer(input.threadId, input.terminalId ?? null).pipe(
              Effect.andThen(terminalManager.close(input)),
            ),
            "Failed to close terminal",
          ),
        [WS_METHODS.subscribeGitActionProgress]: () =>
          bufferLiveUiStream(Stream.fromPubSub(gitActionProgressPubSub), {
            label: "git.action-progress",
          }),
        [WS_METHODS.subscribeTerminalEvents]: () =>
          // Terminal output is an ordered byte stream with renderer ACK accounting.
          // Keep this lossless: dropping chunks would create holes until reattach.
          Stream.callback((queue) =>
            Effect.gen(function* () {
              const unsubscribe = yield* terminalManager.subscribe((event) => {
                Effect.runFork(Queue.offer(queue, event).pipe(Effect.asVoid));
              });
              yield* Effect.addFinalizer(() => Effect.sync(unsubscribe));
            }),
          ),

        [WS_METHODS.serverGetConfig]: () =>
          rpcEffect(loadServerConfig, "Failed to load server config"),
        [WS_METHODS.serverGetEnvironment]: () =>
          rpcEffect(serverEnvironment.getDescriptor, "Failed to load server environment"),
        [WS_METHODS.serverGetSettings]: () =>
          rpcEffect(serverSettings.getSettings, "Failed to load server settings"),
        [WS_METHODS.serverUpdateSettings]: (input) =>
          rpcEffect(serverSettings.updateSettings(input), "Failed to update server settings"),
        [WS_METHODS.serverRefreshProviders]: () =>
          rpcEffect(
            providerHealth.refresh.pipe(Effect.map((providers) => ({ providers }))),
            "Failed to refresh providers",
          ),
        [WS_METHODS.serverUpdateProvider]: (input) => providerHealth.updateProvider(input),
        [WS_METHODS.serverListWorktrees]: () => Effect.succeed({ worktrees: [] }),
        [WS_METHODS.serverListLocalServers]: () =>
          rpcEffect(
            Effect.promise(() => listLocalServers()),
            "Failed to list local servers",
          ),
        [WS_METHODS.serverStopLocalServer]: (input) =>
          rpcEffect(stopLocalServerAndTrackedProjectRun(input), "Failed to stop local server"),
        [WS_METHODS.statsGetProfileStats]: (input) =>
          rpcEffect(profileStatsQuery.getProfileStats(input), "Failed to load profile stats"),
        [WS_METHODS.statsGetProfileTokenStats]: (input) =>
          rpcEffect(
            profileStatsQuery.getProfileTokenStats(input),
            "Failed to load profile token stats",
          ),
        [WS_METHODS.statsGetRecentStartups]: (input) =>
          rpcEffect(profileStatsQuery.getRecentStartups(input), "Failed to load recent startups"),
        [WS_METHODS.serverGetProviderUsageSnapshot]: (input) =>
          rpcEffect(getProviderUsageSnapshot(input), "Failed to load provider usage"),
        [WS_METHODS.serverListProviderUsage]: (input) =>
          rpcEffect(
            serverSettings.getSettings.pipe(
              Effect.orElseSucceed(() => null),
              Effect.flatMap((settings) =>
                listProviderUsage(input, settings?.providers.claudeAgent.binaryPath),
              ),
            ),
            "Failed to load provider usage",
          ),
        [WS_METHODS.serverGetDiagnostics]: () =>
          rpcEffect(
            Effect.gen(function* () {
              const [projection, fullChildProcesses] = yield* Effect.all([
                projectionReadModelQuery.getCounts(),
                Effect.promise(() => readDescendantProcesses(process.pid)),
              ]);
              const childProcesses = fullChildProcesses.slice(0, MAX_DIAGNOSTIC_CHILD_PROCESSES);
              const memory = process.memoryUsage();
              const diagnostics: ServerDiagnosticsResult = {
                generatedAt: new Date().toISOString(),
                process: {
                  pid: process.pid,
                  uptimeSeconds: Math.max(0, Math.round(process.uptime())),
                  memory: {
                    rssBytes: Math.max(0, Math.round(memory.rss)),
                    heapTotalBytes: Math.max(0, Math.round(memory.heapTotal)),
                    heapUsedBytes: Math.max(0, Math.round(memory.heapUsed)),
                    externalBytes: Math.max(0, Math.round(memory.external)),
                    arrayBuffersBytes: Math.max(0, Math.round(memory.arrayBuffers)),
                  },
                },
                childProcesses,
                childProcessTotalCount: fullChildProcesses.length,
                childProcessTotalRssBytes: fullChildProcesses.reduce(
                  (total, processRow) => total + processRow.rssBytes,
                  0,
                ),
                projection,
              };
              return diagnostics;
            }),
            "Failed to load server diagnostics",
          ),
        [WS_METHODS.serverTranscribeVoice]: (input) =>
          rpcEffect(
            providerAdapterRegistry
              .getByProvider(input.provider)
              .pipe(
                Effect.flatMap((adapter) =>
                  adapter.transcribeVoice
                    ? adapter.transcribeVoice(input)
                    : Effect.fail(
                        new Error(
                          `Voice transcription is unavailable for provider '${input.provider}'.`,
                        ),
                      ),
                ),
              ),
            "Voice transcription failed",
          ),
        [WS_METHODS.serverGenerateThreadRecap]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const settings = yield* serverSettings.getSettings;
              const modelSelection =
                input.textGenerationModelSelection ?? settings.textGenerationModelSelection;
              return yield* textGeneration.generateThreadRecap({
                cwd: input.cwd,
                newMaterial: input.newMaterial,
                ...(input.previousRecap ? { previousRecap: input.previousRecap } : {}),
                ...(input.currentState ? { currentState: input.currentState } : {}),
                ...(input.codexHomePath ? { codexHomePath: input.codexHomePath } : {}),
                model: input.textGenerationModel ?? modelSelection.model,
                modelSelection,
                ...(input.providerOptions ? { providerOptions: input.providerOptions } : {}),
              });
            }),
            "Failed to generate thread recap",
          ),
        [WS_METHODS.serverGenerateNextMessageSuggestion]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              // Same rule as AI thread titles: the chat's own model when its provider can
              // write text, otherwise the configured writing model; none for Local chat.
              const settings = yield* serverSettings.getSettings;
              const selection = resolveChatTextGenerationInput(
                input.threadModelSelection,
                settings.textGenerationModelSelection,
                input.providerOptions,
              );
              if (!selection) {
                return { suggestion: "" };
              }
              return yield* textGeneration.generateNextMessageSuggestion({
                cwd: input.cwd,
                conversation: input.conversation,
                model: selection.modelSelection.model,
                modelSelection: selection.modelSelection,
                ...(selection.codexHomePath ? { codexHomePath: selection.codexHomePath } : {}),
                ...(selection.providerOptions
                  ? { providerOptions: selection.providerOptions }
                  : {}),
              });
            }),
            "Failed to generate a next-message suggestion",
          ),
        [WS_METHODS.serverGenerateAutomationIntent]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const settings = yield* serverSettings.getSettings;
              const modelSelection =
                input.textGenerationModelSelection ?? settings.textGenerationModelSelection;
              return yield* textGeneration.generateAutomationIntent({
                cwd: input.cwd,
                message: input.message,
                ...(input.defaultMode ? { defaultMode: input.defaultMode } : {}),
                nowIso: input.nowIso,
                ...(input.codexHomePath ? { codexHomePath: input.codexHomePath } : {}),
                model: input.textGenerationModel ?? modelSelection.model,
                modelSelection,
                ...(input.providerOptions ? { providerOptions: input.providerOptions } : {}),
              });
            }),
            "Failed to generate automation intent",
          ),
        [WS_METHODS.serverUpsertKeybinding]: (input) =>
          rpcEffect(
            keybindings
              .upsertKeybindingRule(input)
              .pipe(
                Effect.map((keybindingsConfig) => ({ keybindings: keybindingsConfig, issues: [] })),
              ),
            "Failed to update keybinding",
          ),
        [WS_METHODS.subscribeServerLifecycle]: () =>
          Stream.concat(
            Stream.fromEffect(
              lifecycleEvents.snapshot.pipe(
                Effect.map((snapshot) =>
                  Array.from(snapshot.events).toSorted(
                    (left, right) => left.sequence - right.sequence,
                  ),
                ),
              ),
            ).pipe(Stream.flatMap(Stream.fromIterable)),
            bufferLiveUiStream(lifecycleEvents.stream, {
              label: "server.lifecycle",
              onDroppedEvents: failLiveUiStreamForSnapshotResync,
            }),
          ).pipe(
            Stream.map(
              (event): ServerLifecycleStreamEvent =>
                event.type === "welcome"
                  ? { type: "welcome", payload: event.payload }
                  : event.type === "ready"
                    ? { type: "ready", payload: event.payload }
                    : { type: "maintenance", payload: event.payload },
            ),
          ),
        [WS_METHODS.subscribeServerConfig]: () =>
          Stream.concat(
            Stream.fromEffect(
              loadServerConfig.pipe(
                Effect.map(
                  (config): ServerConfigStreamEvent => ({ type: "snapshot" as const, config }),
                ),
              ),
            ),
            Stream.merge(
              bufferLiveUiStream(keybindings.streamChanges, {
                label: "server.keybindings",
                onDroppedEvents: failLiveUiStreamForSnapshotResync,
              }).pipe(
                Stream.map((event) => ({
                  type: "configUpdated" as const,
                  payload: { issues: event.issues, providers: [] },
                })),
              ),
              Stream.merge(
                bufferLiveUiStream(providerHealth.streamChanges, {
                  label: "server.provider-statuses",
                  onDroppedEvents: failLiveUiStreamForSnapshotResync,
                }).pipe(
                  Stream.map((providers) => ({
                    type: "providerStatuses" as const,
                    payload: { providers },
                  })),
                ),
                bufferLiveUiStream(serverSettings.streamChanges, {
                  label: "server.settings",
                  onDroppedEvents: failLiveUiStreamForSnapshotResync,
                }).pipe(
                  Stream.map((settings) => ({
                    type: "settingsUpdated" as const,
                    payload: { settings },
                  })),
                ),
              ),
            ),
          ).pipe(Stream.mapError((cause) => toWsRpcError(cause, "Server config stream failed"))),
        [WS_METHODS.subscribeServerProviderStatuses]: () =>
          Stream.concat(
            Stream.fromEffect(
              providerHealth.getStatuses.pipe(Effect.map((providers) => ({ providers }))),
            ),
            bufferLiveUiStream(providerHealth.streamChanges, {
              label: "server.provider-statuses",
              onDroppedEvents: failLiveUiStreamForSnapshotResync,
            }).pipe(Stream.map((providers) => ({ providers }))),
          ),
        [WS_METHODS.subscribeServerSettings]: () =>
          Stream.concat(
            Stream.fromEffect(
              serverSettings.getSettings.pipe(Effect.map((settings) => ({ settings }))),
            ),
            bufferLiveUiStream(serverSettings.streamChanges, {
              label: "server.settings",
              onDroppedEvents: failLiveUiStreamForSnapshotResync,
            }).pipe(Stream.map((settings) => ({ settings }))),
          ).pipe(Stream.mapError((cause) => toWsRpcError(cause, "Server settings stream failed"))),

        [WS_METHODS.providerGetComposerCapabilities]: (input) =>
          rpcEffect(
            providerDiscoveryService.getComposerCapabilities(input),
            "Failed to get composer capabilities",
          ),
        [WS_METHODS.providerCompactThread]: (input) =>
          rpcEffect(providerService.compactThread(input), "Failed to compact thread"),
        [WS_METHODS.providerPrewarmSession]: (input) =>
          rpcEffect(
            providerService.prewarmSession?.(input) ?? Effect.void,
            "Failed to prewarm session",
          ),
        [WS_METHODS.providerListCommands]: (input) =>
          rpcEffect(providerDiscoveryService.listCommands(input), "Failed to list commands"),
        [WS_METHODS.providerListSkills]: (input) =>
          rpcEffect(providerDiscoveryService.listSkills(input), "Failed to list skills"),
        [WS_METHODS.providerListSkillsCatalog]: (input) =>
          rpcEffect(
            Effect.tryPromise(() =>
              discoverSkillsCatalog({
                cwd: input.cwd ?? null,
                homeDir: config.homeDir,
                djlBaseDir: config.baseDir,
                includeDuplicateOrigins: true,
              }),
            ).pipe(
              Effect.map((skills) => ({
                skills,
                djlSkillsDir: djlSkillsDir(config.baseDir),
              })),
            ),
            "Failed to list the skills catalog",
          ),
        [WS_METHODS.providerListPlugins]: (input) =>
          rpcEffect(providerDiscoveryService.listPlugins(input), "Failed to list plugins"),
        [WS_METHODS.providerReadPlugin]: (input) =>
          rpcEffect(providerDiscoveryService.readPlugin(input), "Failed to read plugin"),
        [WS_METHODS.providerListModels]: (input) =>
          rpcEffect(providerDiscoveryService.listModels(input), "Failed to list models"),
        [WS_METHODS.providerListAgents]: (input) =>
          rpcEffect(providerDiscoveryService.listAgents(input), "Failed to list agents"),
        [WS_METHODS.openCodeListModelProviders]: (input) =>
          rpcEffect(
            providerDiscoveryService.listModelProviders(input).pipe(
              Effect.catchCause((cause) =>
                Effect.uninterruptible(
                  Effect.logWarning("OpenCode model-provider RPC ended unexpectedly", {
                    interruptsOnly: Cause.hasInterruptsOnly(cause),
                  }).pipe(Effect.andThen(Effect.failCause(cause))),
                ),
              ),
            ),
            "Failed to list OpenCode model providers",
          ),
        [WS_METHODS.harnessListTools]: () =>
          rpcEffect(
            Effect.tryPromise(() => harnessTools.list()),
            "Failed to check provider tools",
          ),
        [WS_METHODS.harnessMaintainTool]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => harnessTools.maintain(input)).pipe(
              Effect.tap(() => providerHealth.refresh),
            ),
            "Failed to install or update provider tool",
          ),
        [WS_METHODS.harnessProfileAccount]: (input) =>
          rpcEffect(
            serverSettings.getSettings.pipe(
              Effect.flatMap((settings) =>
                Effect.tryPromise(async () => {
                  // The main account is the CLI's normal login, not a profile folder.
                  const normal = readNormalCliIdentity(input, settings, cliAccountOptions);
                  if (normal) return { ...input, ...(await normal) };
                  return readProfileAccount(
                    input,
                    settings,
                    path.join(config.baseDir, "userdata", "terminal-accounts"),
                  );
                }),
              ),
            ),
            "Failed to check profile account",
          ),
        [WS_METHODS.cloudGetStatus]: () =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.status()),
            "Could not check the DJL Cloud account",
          ),
        [WS_METHODS.cloudStartSignIn]: () =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.startSignIn()),
            "Could not start DJL Cloud sign-in",
          ),
        [WS_METHODS.cloudPollSignIn]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.pollSignIn(input.deviceCode)),
            "Could not complete DJL Cloud sign-in",
          ),
        [WS_METHODS.cloudSignOut]: () =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.signOut()),
            "Could not sign out of DJL Cloud",
          ),
        [WS_METHODS.cloudStartBrowserSignIn]: () =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.startBrowserSignIn()),
            "Could not start DJL Cloud sign-in",
          ),
        [WS_METHODS.cloudCompleteBrowserSignIn]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => cloudAccount.completeBrowserSignIn(input)),
            "Could not complete DJL Cloud sign-in",
          ),
        [WS_METHODS.sitesList]: () =>
          rpcEffect(
            Effect.tryPromise(async () => {
              const result = await sitePublisher.list();
              return result.signedIn
                ? { signedIn: true, sites: result.sites, limits: result.limits }
                : { signedIn: false, sites: [], limits: null };
            }),
            "Could not load your sites",
          ),
        [WS_METHODS.sitesProjectStatus]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const root = yield* siteProjectRoot(input.threadId);
              const signedIn = (yield* Effect.promise(() => cloudAccount.session())) !== null;
              if (!root)
                return { signedIn, projectAvailable: false, linkedSite: null, suggestedName: "" };
              const linkedSite = signedIn
                ? yield* Effect.tryPromise(() => sitePublisher.linkedSite(root))
                : null;
              return {
                signedIn,
                projectAvailable: true,
                linkedSite,
                suggestedName: linkedSite?.name ?? suggestSiteName(path.basename(root)),
              };
            }),
            "Could not read this project's site",
          ),
        [WS_METHODS.sitesNameAvailable]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => sitePublisher.nameAvailable(input.name)),
            "Could not check that name",
          ),
        [WS_METHODS.sitesPublish]: (input) =>
          rpcEffect(
            requireSiteOwner.pipe(
              Effect.andThen(siteProjectRoot(input.threadId)),
              Effect.flatMap((root) =>
                root
                  ? sitePublishResult(async () => ({
                      status: "published",
                      site: await sitePublisher.publish({
                        projectRoot: root,
                        ...(input.name ? { name: input.name } : {}),
                        ...(input.acceptTerms !== undefined
                          ? { acceptTerms: input.acceptTerms }
                          : {}),
                      }),
                    }))
                  : Effect.succeed<SitesPublishResult>({
                      status: "failed",
                      code: "no_site",
                      message: "This chat has no project folder to publish.",
                    }),
              ),
            ),
            "Could not publish the site",
          ),
        [WS_METHODS.sitesUnpublish]: (input) =>
          rpcEffect(
            requireSiteOwner.pipe(
              Effect.andThen(
                sitePublishResult(async () => ({
                  status: "published",
                  site: await sitePublisher.unpublish(input.siteId),
                })),
              ),
            ),
            "Could not unpublish the site",
          ),
        [WS_METHODS.harnessListAccounts]: () =>
          rpcEffect(
            serverSettings.getSettings.pipe(
              Effect.flatMap((settings) => Effect.promise(() => listHarnessAccounts(settings))),
            ),
            "Failed to check harness accounts",
          ),
        [WS_METHODS.voiceGetStatus]: () =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.getStatus()),
            "Failed to load the voice agent",
          ),
        [WS_METHODS.voiceConnectKey]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.connectKey(input)),
            "Failed to save the key",
          ),
        [WS_METHODS.voiceRemoveKey]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.removeKey(input)),
            "Failed to remove the key",
          ),
        [WS_METHODS.voiceListVoices]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.listVoices(input)),
            "Failed to load voices",
          ),
        [WS_METHODS.voicePreview]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.preview(input)),
            "Failed to play the sample",
          ),
        [WS_METHODS.voiceTryIt]: () =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.tryIt()),
            "Failed to try the voice agent",
          ),
        [WS_METHODS.voiceBrainModels]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.brainModels(input)),
            "Failed to list the brain's models",
          ),
        [WS_METHODS.voiceTurn]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.turn(input, { hearOnDevice: voiceHearOnDevice })),
            "The voice call turn failed",
          ),
        [WS_METHODS.voiceTurnStream]: (input) =>
          Stream.callback<VoiceTurnEvent, WsRpcError>((queue) =>
            Effect.tryPromise(() =>
              voiceAgent.turn(input, {
                hearOnDevice: voiceHearOnDevice,
                onEvent: (event) => {
                  Effect.runFork(Queue.offer(queue, event).pipe(Effect.asVoid));
                },
              }),
            ).pipe(
              Effect.matchCauseEffect({
                onFailure: (cause) =>
                  Queue.fail(queue, toWsRpcError(cause, "The voice call turn failed")),
                onSuccess: (result) =>
                  Queue.offer(queue, { kind: "done" as const, result }).pipe(
                    Effect.andThen(Queue.end(queue)),
                    Effect.asVoid,
                  ),
              }),
            ),
          ),
        [WS_METHODS.voiceHear]: (input) =>
          rpcEffect(
            Effect.tryPromise(() =>
              voiceAgent.hear(input, { hearOnDevice: voiceHearOnDevice }),
            ).pipe(Effect.as({})),
            "Failed to hear the sentence",
          ),
        [WS_METHODS.voiceEndCall]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => voiceAgent.endCall(input)).pipe(Effect.as({})),
            "Failed to end the call",
          ),
        // Claude Code's own call, in the chat's Claude session. The chat's headless Claude steps
        // aside (its session is kept) and comes back with the next message after the call.
        [WS_METHODS.voiceClaudeCall]: (input) =>
          Stream.callback<ClaudeCallEvent, WsRpcError>((queue) =>
            Effect.gen(function* () {
              const binding = Option.getOrUndefined(
                yield* providerSessions.getBinding(input.threadId),
              );
              const cursor = binding?.resumeCursor as { nativeSessionId?: unknown } | null;
              const payload = (binding?.runtimePayload ?? {}) as {
                cwd?: unknown;
                activeTurnId?: unknown;
                modelSelection?: { model?: unknown };
                providerOptions?: { claudeAgent?: Record<string, unknown> };
              };
              if (binding?.provider !== "claudeAgent")
                return yield* Effect.fail(new Error("Calling Claude works in a chat with Claude."));
              if (typeof cursor?.nativeSessionId !== "string" || typeof payload.cwd !== "string")
                return yield* Effect.fail(
                  new Error("Send Claude a message in this chat first, then call."),
                );
              if (typeof payload.activeTurnId === "string" && binding.status === "running")
                return yield* Effect.fail(
                  new Error("Claude is working in this chat. Wait or stop it, then call."),
                );
              const options = payload.providerOptions?.claudeAgent;
              const launch = yield* Effect.tryPromise(() =>
                claudeCallLaunch({
                  threadId: input.threadId,
                  sessionId: cursor.nativeSessionId as string,
                  cwd: payload.cwd as string,
                  runtimeMode: binding.runtimeMode ?? DEFAULT_RUNTIME_MODE,
                  model:
                    typeof payload.modelSelection?.model === "string"
                      ? payload.modelSelection.model
                      : undefined,
                  options: {
                    ...(typeof options?.binaryPath === "string"
                      ? { binaryPath: options.binaryPath }
                      : {}),
                    ...(typeof options?.configDir === "string"
                      ? { configDir: options.configDir }
                      : {}),
                    ...(typeof options?.permissionMode === "string"
                      ? { permissionMode: options.permissionMode }
                      : {}),
                  },
                }),
              );
              // One Claude per session: the headless one steps aside for the call.
              if (providerService.stopRuntimeSession)
                yield* providerService.stopRuntimeSession({ threadId: input.threadId });
              const emit = (event: ClaudeCallEvent) => {
                Effect.runFork(Queue.offer(queue, event).pipe(Effect.asVoid));
              };
              yield* Effect.tryPromise(
                (signal) =>
                  startClaudeCall({
                    threadId: input.threadId,
                    launch,
                    emit,
                    signal,
                    spawn: (spec, size) =>
                      Effect.runPromise(
                        ptyAdapter.spawn({
                          shell: spec.executable,
                          args: [...spec.args],
                          cwd: spec.cwd,
                          env: spec.env,
                          ...size,
                        }),
                      ),
                  }).done,
              );
              yield* Queue.end(queue);
            }).pipe(
              Effect.catchCause((cause) =>
                Queue.fail(queue, toWsRpcError(Cause.squash(cause), "The call with Claude failed")),
              ),
            ),
          ),
        [WS_METHODS.voiceClaudeCallControl]: (input) =>
          rpcEffect(
            Effect.try({ try: () => controlClaudeCall(input), catch: (cause) => cause }).pipe(
              Effect.as({}),
            ),
            "Failed to control the call with Claude",
          ),
        [WS_METHODS.codingPlansList]: () =>
          rpcEffect(codingPlans.list, "Failed to load coding plans"),
        [WS_METHODS.codingPlansConnect]: (input) =>
          rpcEffect(codingPlans.connect(input), "Failed to connect the coding plan"),
        [WS_METHODS.codingPlansDisconnect]: (input) =>
          rpcEffect(codingPlans.disconnect(input), "Failed to disconnect the coding plan"),
        [WS_METHODS.codingPlansImportFromOpenCode]: (input) =>
          rpcEffect(codingPlans.importFromOpenCode(input), "Failed to import the coding plan key"),
        [WS_METHODS.harnessStartLogin]: (input) =>
          rpcEffect(
            Effect.tryPromise((signal) =>
              harnessLogin.start(
                input,
                () => Effect.runPromise(serverSettings.getSettings),
                signal,
              ),
            ),
            "Failed to start sign-in",
          ),
        [WS_METHODS.harnessEndLogin]: (input) =>
          rpcEffect(
            Effect.tryPromise(() => harnessLogin.end(input.harness)).pipe(
              Effect.tap(() => providerHealth.refresh),
            ),
            "Failed to close sign-in",
          ),
        [WS_METHODS.harnessListClaudeCompatibleKeys]: () =>
          rpcEffect(
            Effect.tryPromise(() => listClaudeCompatibleKeys(config.secretsDir)),
            "Failed to read coding plan keys",
          ),
        [WS_METHODS.harnessSetClaudeCompatibleKey]: (input) =>
          rpcEffect(
            Effect.tryPromise(async () => {
              await writeClaudeCompatibleKey(config.secretsDir, input.provider, input.apiKey);
              return listClaudeCompatibleKeys(config.secretsDir);
            }).pipe(Effect.tap(() => providerHealth.refresh)),
            "Failed to save the coding plan key",
          ),
        [WS_METHODS.cliAccountsList]: () =>
          rpcEffect(
            serverSettings.getSettings.pipe(
              Effect.flatMap((settings) =>
                Effect.tryPromise(async () => ({
                  accounts: await listCliAccounts(settings, cliAccountOptions),
                })),
              ),
            ),
            "Failed to list AI accounts",
          ),
        [WS_METHODS.cliAccountsAdd]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const settings = yield* serverSettings.getSettings;
              const { account, patch } = yield* Effect.tryPromise(() =>
                addCliAccount(settings, input, cliAccountOptions),
              );
              yield* serverSettings.updateSettings(patch);
              return {
                id: account.id,
                provider: account.provider,
                name: account.name,
                isDefault: false,
                active: false,
                status: "signedOut" as const,
                email: null,
              };
            }),
            "Failed to add the account",
          ),
        [WS_METHODS.cliAccountsRemove]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const settings = yield* serverSettings.getSettings;
              const patch = yield* Effect.tryPromise(() =>
                removeCliAccount(settings, input.id, cliAccountOptions),
              );
              const next = yield* serverSettings.updateSettings(patch);
              yield* providerHealth.refresh;
              return {
                accounts: yield* Effect.tryPromise(() => listCliAccounts(next, cliAccountOptions)),
              };
            }),
            "Failed to remove the account",
          ),
        [WS_METHODS.cliAccountsSetActive]: (input) =>
          rpcEffect(
            Effect.gen(function* () {
              const settings = yield* serverSettings.getSettings;
              const patch = yield* Effect.try({
                try: () => setActiveCliAccount(settings, input.provider, input.id),
                catch: (cause) => cause,
              });
              const next = yield* serverSettings.updateSettings(patch);
              // Accounts and the model picker reflect the account new chats now use.
              yield* providerHealth.refresh;
              return {
                accounts: yield* Effect.tryPromise(() => listCliAccounts(next, cliAccountOptions)),
              };
            }),
            "Failed to switch accounts",
          ),
        [WS_METHODS.cliAccountsUsage]: (input) =>
          rpcEffect(
            serverSettings.getSettings.pipe(
              Effect.flatMap((settings) =>
                Effect.tryPromise(() =>
                  cliAccountsUsage(settings, {
                    homeDir: config.homeDir,
                    ...(input.forceRefresh ? { forceRefresh: true } : {}),
                  }),
                ),
              ),
            ),
            "Failed to read account usage",
          ),
        [WS_METHODS.skillsStoreSnapshot]: () =>
          rpcEffect(skillsStore.snapshot, "Failed to load the skills store"),
        [WS_METHODS.skillsStoreSearch]: (input) =>
          rpcEffect(skillsStore.search(input.query), "Failed to search skills.sh"),
        [WS_METHODS.skillsStorePreview]: (input) =>
          rpcEffect(skillsStore.preview(input.id), "Failed to load the skill"),
        [WS_METHODS.skillsStoreInstall]: (input) =>
          rpcEffect(skillsStore.install(input), "Failed to install the skill"),
        [WS_METHODS.skillsStoreRemove]: (input) =>
          rpcEffect(skillsStore.remove(input.id), "Failed to remove the skill"),
        [WS_METHODS.serversList]: () => rpcEffect(serverService.list(), "Failed to list servers"),
        [WS_METHODS.serversCreate]: (input) =>
          rpcEffect(serverService.create(input), "Failed to add server"),
        [WS_METHODS.serversUpdate]: (input) =>
          rpcEffect(serverService.update(input), "Failed to update server"),
        [WS_METHODS.serversDelete]: (input) =>
          rpcEffect(serverService.remove(input), "Failed to remove server"),
        [WS_METHODS.serversTestConnection]: (input) =>
          rpcEffect(serverService.testConnection(input), "Failed to test connection"),
        [WS_METHODS.serversTrustHostKey]: (input) =>
          rpcEffect(serverService.trustHostKey(input), "Failed to trust host key"),
        [WS_METHODS.serversRefreshStats]: (input) =>
          rpcEffect(serverService.refreshStats(input), "Failed to refresh stats"),
        [WS_METHODS.serversImportPreview]: () =>
          rpcEffect(serverService.importPreview(), "Failed to read SSH config"),
        [WS_METHODS.serversImportApply]: (input) =>
          rpcEffect(serverService.importApply(input), "Failed to import servers"),
        [WS_METHODS.serversCheckCapabilities]: () =>
          rpcEffect(serverService.checkCapabilities(), "Failed to check ssh"),
        [WS_METHODS.serversListLocalKeys]: () =>
          rpcEffect(serverService.listLocalKeys(), "Failed to list keys"),
        [WS_METHODS.serversResolveCommand]: (input) =>
          rpcEffect(serverCommandService.resolve(input), "Failed to resolve server command"),
        [WS_METHODS.serversListCommands]: (input) =>
          rpcEffect(serverCommandService.listByServer(input), "Failed to list server commands"),
        [WS_METHODS.subscribeServerEvents]: () =>
          Stream.merge(
            Stream.fromEffect(
              serverCommandService
                .listPending()
                .pipe(Effect.map((pending) => ({ type: "snapshot" as const, pending }))),
            ),
            serverCommandService.streamEvents,
          ).pipe(Stream.mapError((cause) => toWsRpcError(cause, "Server event stream failed"))),
        [WS_METHODS.botsList]: () => rpcEffect(botService.list(), "Failed to list bots"),
        [WS_METHODS.botsCreate]: (input) =>
          rpcEffect(botService.create(input), "Failed to create bot"),
        [WS_METHODS.botsUpdate]: (input) =>
          rpcEffect(botService.update(input), "Failed to update bot"),
        [WS_METHODS.botsDelete]: (input) =>
          rpcEffect(
            // Groups the bot was in are re-sent, so open clients drop its look.
            groupService.removingBot(input.botId, botService.delete(input)),
            "Failed to delete bot",
          ),
        [WS_METHODS.botsReadHome]: (input) =>
          rpcEffect(botService.readHome(input), "Failed to read bot"),
        [WS_METHODS.botsWriteMemory]: (input) =>
          rpcEffect(botService.writeMemory(input), "Failed to save bot memory"),
        [WS_METHODS.botsMemoryHistory]: (input) =>
          rpcEffect(botService.memoryHistory(input), "Failed to read memory history"),
        [WS_METHODS.botsRestoreMemory]: (input) =>
          rpcEffect(botService.restoreMemory(input), "Failed to restore bot memory"),
        [WS_METHODS.botsListOutputs]: (input) =>
          rpcEffect(botService.listOutputs(input), "Failed to list bot files"),
        [WS_METHODS.botsExport]: (input) =>
          rpcEffect(botService.exportBot(input), "Failed to share bot"),
        [WS_METHODS.botsPreviewImport]: ({ source }) =>
          rpcEffect(botService.previewImport(source), "Failed to read bot file"),
        [WS_METHODS.botsFetchCatalog]: () =>
          rpcEffect(botService.fetchCatalog(), "The gallery isn't reachable right now"),
        [WS_METHODS.historySyncPastChats]: () =>
          rpcEffect(historyImport.sync({ force: true }), "Failed to bring in past chats"),
        [WS_METHODS.botsApprovalsList]: () =>
          rpcEffect(botService.listApprovals(), "Failed to list drafts to approve"),
        [WS_METHODS.botsApprovalsResolve]: (input) =>
          rpcEffect(botService.resolveApproval(input), "Failed to answer the draft"),
        [WS_METHODS.botsProfileGet]: () =>
          rpcEffect(botService.getProfile(), "Failed to read the business profile"),
        [WS_METHODS.botsProfileSet]: (input) =>
          rpcEffect(botService.setProfile(input), "Failed to save the business profile"),
        [WS_METHODS.botsListPresets]: () =>
          rpcEffect(botService.listPresets(), "Failed to list bot templates"),
        [WS_METHODS.botsCreateFromPreset]: (input) =>
          rpcEffect(botService.createFromPreset(input), "Failed to create bot"),
        [WS_METHODS.groupsList]: () =>
          rpcEffect(
            Effect.all({
              groups: groupService.list(),
              replies: groupService.listReplies(),
              live: Effect.sync(groupService.live),
              reactions: groupService.listReactions(),
              missions: groupService.listMissions(),
            }),
            "Failed to list groups",
          ),
        [WS_METHODS.groupsCreate]: (input) =>
          rpcEffect(groupService.create(input), "Failed to create group"),
        [WS_METHODS.groupsUpdate]: (input) =>
          rpcEffect(groupService.update(input), "Failed to update group"),
        [WS_METHODS.groupsDelete]: (input) =>
          rpcEffect(groupService.delete(input), "Failed to delete group"),
        [WS_METHODS.groupsAddMember]: (input) =>
          rpcEffect(groupService.addMember(input), "Failed to add member"),
        [WS_METHODS.groupsUpdateMember]: (input) =>
          rpcEffect(groupService.updateMember(input), "Failed to update member"),
        [WS_METHODS.groupsRemoveMember]: (input) =>
          rpcEffect(groupService.removeMember(input), "Failed to remove member"),
        [WS_METHODS.groupsStopMember]: (input) =>
          rpcEffect(groupService.stopMember(input), "Failed to stop member"),
        [WS_METHODS.groupsResolvePause]: (input) =>
          rpcEffect(groupService.resolvePause(input), "Failed to continue group"),
        [WS_METHODS.groupsResetMember]: (input) =>
          rpcEffect(groupService.resetMember(input), "Failed to start a fresh session"),
        [WS_METHODS.groupsUndoRound]: (input) =>
          rpcEffect(groupService.undoRound(input), "Failed to undo the changes"),
        [WS_METHODS.groupsReact]: (input) =>
          rpcEffect(groupService.react(input), "Failed to react"),
        [WS_METHODS.groupsMissionPlan]: (input) =>
          rpcEffect(groupService.missionPlan(input), "Failed to plan the mission"),
        [WS_METHODS.groupsMissionStart]: (input) =>
          rpcEffect(groupService.missionStart(input), "Failed to start the mission"),
        [WS_METHODS.groupsMissionStop]: (input) =>
          rpcEffect(groupService.missionStop(input), "Failed to stop the mission"),
        [WS_METHODS.groupsMissionRemoveStep]: (input) =>
          rpcEffect(groupService.missionRemoveStep(input), "Failed to change the mission"),
        [WS_METHODS.groupsInviteGuest]: (input) =>
          rpcEffect(groupService.inviteGuest(input), "Failed to invite the guest"),
        [WS_METHODS.groupsUpdateGuest]: (input) =>
          rpcEffect(groupService.updateGuest(input), "Failed to change the guest"),
        [WS_METHODS.groupsRemoveGuest]: (input) =>
          rpcEffect(groupService.removeGuest(input), "Failed to remove the guest"),
        [WS_METHODS.groupsGuestAgentJoin]: (input) =>
          rpcEffect(groupService.guestAgentJoin(input), "Failed to bring the agent in"),
        [WS_METHODS.groupsGuestAgentReply]: (input) =>
          rpcEffect(groupService.guestAgentReply(input), "Failed to take the agent's answer"),
        [WS_METHODS.groupsGuestAgentDraft]: (input) =>
          rpcEffect(groupService.guestAgentDraft(input), "Failed to take the agent's draft"),
        [WS_METHODS.subscribeGuestAgentTurns]: (input) => groupService.guestAgentTurns(input),
        [WS_METHODS.groupsLentAgentOpen]: (input) =>
          rpcEffect(groupService.lentAgentOpen(input), "Failed to open the lent agent"),
        [WS_METHODS.groupsLentAgentClose]: (input) =>
          rpcEffect(groupService.lentAgentClose(input), "Failed to close the lent agent"),
        [WS_METHODS.subscribeLentAgentAsk]: (input) => groupService.lentAgentAsk(input),
        [WS_METHODS.subscribeGroupEvents]: () =>
          Stream.merge(
            Stream.fromEffect(
              Effect.all({
                groups: groupService.list(),
                replies: groupService.listReplies(),
                live: Effect.sync(groupService.live),
                reactions: groupService.listReactions(),
                missions: groupService.listMissions(),
              }).pipe(Effect.map((snapshot) => ({ type: "snapshot" as const, ...snapshot }))),
            ),
            groupService.streamEvents,
          ).pipe(Stream.mapError((cause) => toWsRpcError(cause, "Group event stream failed"))),
        [WS_METHODS.automationList]: (input) =>
          rpcEffect(automationService.list(input), "Failed to list automations"),
        [WS_METHODS.automationCreate]: (input) =>
          rpcEffect(automationService.create(input), "Failed to create automation"),
        [WS_METHODS.automationUpdate]: (input) =>
          rpcEffect(automationService.update(input), "Failed to update automation"),
        [WS_METHODS.automationDelete]: (input) =>
          rpcEffect(automationService.delete(input), "Failed to delete automation"),
        [WS_METHODS.automationRunNow]: (input) =>
          rpcEffect(automationService.runNow(input), "Failed to run automation"),
        [WS_METHODS.automationCancelRun]: (input) =>
          rpcEffect(automationService.cancelRun(input), "Failed to cancel automation run"),
        [WS_METHODS.automationMarkRunRead]: (input) =>
          rpcEffect(automationService.markRunRead(input), "Failed to update automation run"),
        [WS_METHODS.automationArchiveRun]: (input) =>
          rpcEffect(automationService.archiveRun(input), "Failed to update automation run"),
        [WS_METHODS.automationWebhookEnable]: (input) =>
          rpcEffect(automationService.enableWebhook(input), "Failed to turn on the routine's link"),
        [WS_METHODS.automationWebhookDisable]: (input) =>
          rpcEffect(
            automationService.disableWebhook(input),
            "Failed to turn off the routine's link",
          ),
        [WS_METHODS.automationWebhookStatus]: (input) =>
          rpcEffect(automationService.webhookStatus(input), "Failed to load the routine's link"),
        [WS_METHODS.subscribeAutomationEvents]: () =>
          Stream.merge(
            Stream.fromEffect(
              automationService.list({}).pipe(
                Effect.map(({ definitions, runs }) => ({
                  type: "snapshot" as const,
                  definitions,
                  runs,
                })),
              ),
            ),
            automationService.streamEvents,
          ).pipe(Stream.mapError((cause) => toWsRpcError(cause, "Automation event stream failed"))),
      });
    }),
  );

const makeRpcWebSocketHttpEffect = RpcServer.toHttpEffectWebsocket(ComputerAwareWsRpcGroup, {
  spanPrefix: "ws.rpc",
  spanAttributes: {
    "rpc.transport": "websocket",
    "rpc.system": "effect-rpc",
  },
  // JSON keeps the wire format symmetric with any web build. A serialization
  // mismatch on this single multiplexed socket is a hard connect failure, and the
  // desktop/dev setup routinely runs server and web on independently-built copies.
}).pipe(
  Effect.provide(
    makeWsRpcLayer().pipe(
      Layer.provideMerge(computerRpcContextLayer),
      Layer.provideMerge(RpcSerialization.layerJson),
    ),
  ),
);

export const websocketRpcRouteLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const rpcWebSocketHttpEffect = yield* makeRpcWebSocketHttpEffect;
    const router = yield* HttpRouter.HttpRouter;
    yield* router.add(
      "GET",
      "/ws",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const config = yield* ServerConfig;
        const serverAuth = yield* ServerAuth;
        const sessions = yield* SessionCredentialService;
        const url = HttpServerRequest.toURL(request);
        if (
          !url ||
          shouldRejectUntrustedRequestOrigin({
            rawOrigin: request.headers.origin,
            requestOrigin: url.origin,
            config,
            requestUrl: url,
          })
        ) {
          return HttpServerResponse.text("Forbidden", { status: 403 });
        }
        const connectionSessions = yield* WsConnectionSessions;
        const runConnected = (
          session: import("./wsConnectionSessions").WsConnectionSession,
          wrapRequest: (
            request: HttpServerRequest.HttpServerRequest,
          ) => HttpServerRequest.HttpServerRequest = (connectionRequest) => connectionRequest,
        ) =>
          Effect.gen(function* () {
            const key = yield* connectionSessions.register(session);
            return yield* rpcWebSocketHttpEffect.pipe(
              Effect.provideService(
                HttpServerRequest.HttpServerRequest,
                wrapRequest(
                  request.modify({
                    headers: Headers.set(request.headers, WS_CONNECTION_SESSION_HEADER, key),
                  }),
                ),
              ),
            );
          });
        const authenticatedSession = isLegacyTokenAuthorized({
          config,
          url,
          remoteAddress: request.remoteAddress,
        })
          ? null
          : yield* serverAuth.authenticateWebSocketUpgrade(makeEffectAuthRequest(request));

        if (!authenticatedSession) {
          const ownerSession = {
            role: "owner" as const,
            attachmentPrincipal: LOCAL_LOOPBACK_ATTACHMENT_PRINCIPAL,
          };
          // A device let in by an access link is cut off the moment it is revoked.
          const access = matchAccessToken(config, url);
          if (access?.kind !== "device") return yield* runConnected(ownerSession);
          return yield* Effect.acquireUseRelease(
            Effect.sync(() => watchDeviceRevocation(config.baseDir, access.deviceId)),
            (watch) => runConnected({ ...ownerSession, deviceAccess: true }, watch.wrapRequest),
            (watch) => Effect.sync(watch.dispose),
          );
        }

        return yield* Effect.acquireUseRelease(
          sessions.markConnected(authenticatedSession.sessionId),
          () =>
            runConnected({
              role: authenticatedSession.role,
              attachmentPrincipal: attachmentPrincipalForSession(authenticatedSession.sessionId),
            }),
          () => sessions.markDisconnected(authenticatedSession.sessionId),
        );
      }).pipe(Effect.catchTag("AuthError", (error) => Effect.succeed(authErrorResponse(error)))),
    );
  }),
);
