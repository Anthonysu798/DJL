import { ComputerServiceLive } from "./computer/Layers/ComputerService";
import { WsConnectionSessionsLive } from "./wsConnectionSessions";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { Layer } from "effect";

import { SocialOAuthResumeReactorLive } from "./marketing/SocialOAuthResumeReactor";
import { SocialReportDeliveryReactorLive } from "./marketing/SocialReportDeliveryReactor";
import { AutomationRunReactorLive } from "./automation/Layers/AutomationRunReactor";
import { AutomationSchedulerLive } from "./automation/Layers/AutomationScheduler";
import { HistoryImportServiceLive } from "./historyImport/HistoryImportService";
import { AutomationServiceLive } from "./automation/Layers/AutomationService";
import { CheckpointDiffQueryLive } from "./checkpointing/Layers/CheckpointDiffQuery";
import { CheckpointStoreLive } from "./checkpointing/Layers/CheckpointStore";
import { CheckpointReactorLive } from "./orchestration/Layers/CheckpointReactor";
import { OrchestrationReactorLive } from "./orchestration/Layers/OrchestrationReactor";
import { StudioOutputReactorLive } from "./orchestration/Layers/StudioOutputReactor";
import { WorkPreparationQueueLive } from "./orchestration/Layers/WorkPreparationQueue";
import { ProviderCommandReactorLive } from "./orchestration/Layers/ProviderCommandReactor";
import { ProviderRuntimeIngestionLive } from "./orchestration/Layers/ProviderRuntimeIngestion";
import { RuntimeReceiptBusLive } from "./orchestration/Layers/RuntimeReceiptBus";
import { ThreadDeletionReactorLive } from "./orchestration/Layers/ThreadDeletionReactor";
import { OrchestrationLayerLive } from "./orchestration/runtimeLayer";

import { DevServerManagerLive } from "./devServerManager";
import { KeybindingsLive } from "./keybindings";
import { GitCoreLive } from "./git/Layers/GitCore";
import { GitLayerLive, TextGenerationLayerLive } from "./git/runtimeLayer";
import { TerminalLayerLive } from "./terminal/runtimeLayer";
import { AuthControlPlaneLive } from "./auth/Layers/AuthControlPlane";
import { BootstrapCredentialServiceLive } from "./auth/Layers/BootstrapCredentialService";
import { ServerAuthLive } from "./auth/Layers/ServerAuth";
import { ServerAuthPolicyLive } from "./auth/Layers/ServerAuthPolicy";
import { ServerSecretStoreLive } from "./auth/Layers/ServerSecretStore";
import { SessionCredentialServiceLive } from "./auth/Layers/SessionCredentialService";
import { ProfileStatsQueryLive } from "./profileStats";
import { ProfileStatsArchiveLive } from "./profileStatsArchive";
import { ServerLifecycleEventsLive } from "./serverLifecycleEvents";
import { ServerRuntimeStartupLive } from "./serverRuntimeStartup";
import { ServerSettingsLive } from "./serverSettings";
import { WorkspaceLayerLive } from "./workspace/runtimeLayer";
import { ProjectFaviconResolverLive } from "./project/Layers/ProjectFaviconResolver";
import { ServerEnvironmentLive } from "./environment/Layers/ServerEnvironment";
import { AutomationRepositoryLive } from "./persistence/Layers/AutomationRepository";
import { ServerCommandRepositoryLive } from "./persistence/Layers/ServerCommandRepository";
import { ServerRepositoryLive } from "./persistence/Layers/ServerRepository";
import { ServerCommandServiceLive } from "./servers/Layers/ServerCommandService";
import { ServerServiceLive } from "./servers/Layers/ServerService";
import { ShimRuntimeLive } from "./servers/shimRuntime";
import { SshRunnerLive } from "./servers/SshRunner";
import { MachineSshServiceLive } from "./machines/ssh/MachineSshService";
import { ProjectionTurnRepositoryLive } from "./persistence/Layers/ProjectionTurns";
import { WorkPreparationRepositoryLive } from "./persistence/Layers/WorkPreparationRepository";
import { DocumentIntelligenceLive } from "./work/Layers/DocumentIntelligence";
import { DocumentRendererLive } from "./work/Layers/DocumentRenderer";
import { ProjectMemoryLive } from "./memory/Layers/ProjectMemory";
import { MemoryReactorLive } from "./orchestration/Layers/MemoryReactor";
import { AccountFailoverReactorLive } from "./orchestration/Layers/AccountFailoverReactor";
import { AiDetectorServiceLive } from "./aiDetector/Layers/AiDetectorService";
import { DictationServiceLive } from "./dictation/Layers/DictationService";
import { GroupServiceLive } from "./groups/Layers/GroupService";
import { BotServiceLive } from "./bots/Layers/BotService";
import { BotRepositoryLive } from "./persistence/Layers/BotRepository.ts";
import { GroupRepositoryLive } from "./persistence/Layers/GroupRepository";
import { ComputerActivityGenerationLive } from "./work/Layers/ComputerActivityGeneration";

export { makeServerProviderLayer } from "./provider/runtimeLayer";

export function makeServerRuntimeServicesLayer() {
  const checkpointStoreLayer = CheckpointStoreLive.pipe(Layer.provide(GitCoreLive));

  const checkpointDiffQueryLayer = CheckpointDiffQueryLive.pipe(
    Layer.provideMerge(OrchestrationLayerLive),
    Layer.provideMerge(checkpointStoreLayer),
  );

  const runtimeServicesLayer = Layer.mergeAll(
    OrchestrationLayerLive,
    ComputerServiceLive,
    checkpointStoreLayer,
    checkpointDiffQueryLayer,
    RuntimeReceiptBusLive,
  );
  const runtimeIngestionLayer = ProviderRuntimeIngestionLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
  );
  const studioOutputReactorLayer = StudioOutputReactorLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
  );
  const projectMemoryLayer = ProjectMemoryLive;
  const workPreparationQueueLayer = WorkPreparationQueueLive.pipe(
    Layer.provideMerge(WorkPreparationRepositoryLive),
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(DocumentIntelligenceLive),
    Layer.provideMerge(projectMemoryLayer),
  );
  const memoryReactorLayer = MemoryReactorLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(projectMemoryLayer),
  );
  const accountFailoverReactorLayer = AccountFailoverReactorLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(ServerSettingsLive),
  );
  const providerCommandReactorLayer = ProviderCommandReactorLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
    Layer.provideMerge(studioOutputReactorLayer),
    Layer.provideMerge(workPreparationQueueLayer),
    Layer.provideMerge(GitCoreLive),
    Layer.provideMerge(TextGenerationLayerLive),
    Layer.provideMerge(ServerSettingsLive),
    Layer.provideMerge(ServerRepositoryLive),
  );
  const checkpointReactorLayer = CheckpointReactorLive.pipe(
    Layer.provideMerge(runtimeServicesLayer),
  );
  const profileStatsArchiveLayer = ProfileStatsArchiveLive.pipe(
    Layer.provideMerge(checkpointStoreLayer),
  );
  const orchestrationReactorLayer = OrchestrationReactorLive.pipe(
    Layer.provideMerge(runtimeIngestionLayer),
    Layer.provideMerge(providerCommandReactorLayer),
    Layer.provideMerge(checkpointReactorLayer),
    Layer.provideMerge(studioOutputReactorLayer),
    Layer.provideMerge(workPreparationQueueLayer),
    Layer.provideMerge(memoryReactorLayer),
    Layer.provideMerge(accountFailoverReactorLayer),
  );
  const threadDeletionReactorLayer = ThreadDeletionReactorLive.pipe(
    Layer.provideMerge(profileStatsArchiveLayer),
    Layer.provideMerge(OrchestrationLayerLive),
    Layer.provideMerge(TerminalLayerLive),
  );
  // Shares the single memoized TerminalManager with the top-level TerminalLayerLive.
  const devServerManagerLayer = DevServerManagerLive.pipe(Layer.provide(TerminalLayerLive));
  const sessionCredentialLayer = SessionCredentialServiceLive.pipe(
    Layer.provide(ServerSecretStoreLive),
  );
  const authControlPlaneLayer = AuthControlPlaneLive.pipe(
    Layer.provide(BootstrapCredentialServiceLive),
    Layer.provide(sessionCredentialLayer),
  );
  const serverAuthLayer = ServerAuthLive.pipe(
    Layer.provide(ServerAuthPolicyLive),
    Layer.provide(BootstrapCredentialServiceLive),
    Layer.provide(sessionCredentialLayer),
    Layer.provide(authControlPlaneLayer),
  );
  const authServicesLayer = Layer.mergeAll(
    ServerAuthPolicyLive,
    ServerSecretStoreLive,
    BootstrapCredentialServiceLive,
    sessionCredentialLayer,
    authControlPlaneLayer,
    serverAuthLayer,
  );
  const automationServiceLayer = AutomationServiceLive.pipe(
    Layer.provideMerge(AutomationRepositoryLive),
    Layer.provideMerge(ProjectionTurnRepositoryLive),
    Layer.provideMerge(GitCoreLive),
    Layer.provideMerge(TextGenerationLayerLive),
    Layer.provideMerge(ServerSettingsLive),
    Layer.provideMerge(runtimeServicesLayer),
  );
  const automationSchedulerLayer = AutomationSchedulerLive.pipe(
    Layer.provideMerge(automationServiceLayer),
    Layer.provideMerge(AutomationRepositoryLive),
  );
  const automationRunReactorLayer = AutomationRunReactorLive.pipe(
    Layer.provideMerge(automationServiceLayer),
  );
  const serverRegistryLayer = ServerServiceLive.pipe(
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(SshRunnerLive),
    Layer.provideMerge(authServicesLayer),
  );
  const machineSshLayer = MachineSshServiceLive.pipe(
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(SshRunnerLive),
    Layer.provideMerge(authServicesLayer),
  );
  // ShimRuntimeLive is built at boot so the djl-ssh env and PATH exist before any harness spawns.
  const serverCommandLayer = ServerCommandServiceLive.pipe(
    Layer.provideMerge(ServerCommandRepositoryLive),
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(SshRunnerLive),
    Layer.provideMerge(ShimRuntimeLive),
    Layer.provideMerge(authServicesLayer),
  );

  const groupServiceLayer = GroupServiceLive.pipe(
    Layer.provideMerge(GroupRepositoryLive),
    // Bot members bring their bot's provider, model, soul and memory.
    Layer.provideMerge(BotRepositoryLive),
    Layer.provideMerge(OrchestrationLayerLive),
    Layer.provideMerge(ServerSettingsLive),
  );

  const botServiceLayer = BotServiceLive.pipe(
    Layer.provideMerge(BotRepositoryLive),
    // Deleting a bot deletes its routines; "ask before acting" reaches them too.
    Layer.provideMerge(automationServiceLayer),
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(OrchestrationLayerLive),
  );

  // Chats made in Codex, Claude Code and Cursor, brought into their DJL projects.
  const historyImportLayer = HistoryImportServiceLive.pipe(
    Layer.provideMerge(OrchestrationLayerLive),
    Layer.provideMerge(ServerSettingsLive),
    Layer.provideMerge(runtimeServicesLayer),
  );

  return Layer.mergeAll(
    ComputerServiceLive,
    historyImportLayer,
    WsConnectionSessionsLive,
    SocialOAuthResumeReactorLive.pipe(Layer.provideMerge(runtimeServicesLayer)),
    SocialReportDeliveryReactorLive.pipe(Layer.provideMerge(runtimeServicesLayer)),
    automationServiceLayer,
    serverRegistryLayer,
    machineSshLayer,
    groupServiceLayer,
    botServiceLayer,
    serverCommandLayer,
    automationSchedulerLayer,
    automationRunReactorLayer,
    AutomationRepositoryLive,
    WorkPreparationRepositoryLive,
    DocumentIntelligenceLive,
    DocumentRendererLive,
    AiDetectorServiceLive,
    DictationServiceLive,
    projectMemoryLayer,
    memoryReactorLayer,
    workPreparationQueueLayer,
    orchestrationReactorLayer,
    threadDeletionReactorLayer,
    devServerManagerLayer,
    GitLayerLive,
    TextGenerationLayerLive,
    TerminalLayerLive,
    KeybindingsLive,
    ServerSettingsLive,
    ComputerActivityGenerationLive.pipe(Layer.provide(ServerSettingsLive)),
    ServerEnvironmentLive,
    ProfileStatsQueryLive,
    authServicesLayer,
    ServerLifecycleEventsLive,
    ServerRuntimeStartupLive,
    WorkspaceLayerLive,
    ProjectFaviconResolverLive,
  ).pipe(Layer.provideMerge(NodeServices.layer));
}
