import {
  MACHINE_WS_METHODS,
  MachineAccessAddressesResult,
  MachineAccessByIdInput,
  MachineAccessCreateLinkInput,
  MachineAccessLinkCreated,
  MachineAccessListResult,
  MachineEmptyInput,
  MachineHostCapabilities,
  MachinePhonePairing,
  MachineSshByServerInput,
  MachineSshConnectResult,
  MachineSshInspectResult,
  MachineSshInstallResult,
  MachineSshLogsResult,
  MachineSshToolsInstallInput,
  MachineSshDesktopInspectResult,
  MachineSshDesktopStartResult,
  MachineSshDesktopSudoInput,
  MachineSshJobAckInput,
  MachineSshJobsResult,
  MachineSshToolsResult,
  MachineSshPhonePairingsResult,
} from "./machines";
import {
  COMPUTER_WS_METHODS,
  ComputerState,
  ThreadComputerState,
  ComputerGetStatusInput,
  ComputerStatusResult,
  ComputerProvisionInput,
  ComputerProvisionResult,
  ComputerListWindowsInput,
  ComputerListWindowsResult,
  ComputerGetStateInput,
  ComputerGetScreenSizeInput,
  ComputerGetScreenSizeResult,
  ComputerSetControlEnabledInput,
  ComputerControlEnabledResult,
  ComputerThreadInput,
  ComputerLaunchAppInput,
  ComputerLaunchAppResult,
  ComputerClickInput,
  ComputerDoubleClickInput,
  ComputerRightClickInput,
  ComputerMoveCursorInput,
  ComputerDragInput,
  ComputerScrollInput,
  ComputerTypeTextInput,
  ComputerPressKeyInput,
  ComputerHotkeyInput,
  ComputerSetValueInput,
  ComputerPerformActionInput,
  ComputerSelectTextInput,
  ComputerInputClickInput,
  ComputerInputScrollInput,
  ComputerInputKeyInput,
  ComputerActionResult,
  ComputerEvent,
} from "./computer";
import { ComputerGetAuditHistoryInput, ComputerGetAuditHistoryResult } from "./computerAudit";
import { PastChatsSyncResult } from "./historyImport";
import { Schema } from "effect";
import {
  HarnessTool,
  HarnessToolsResult,
  HarnessMaintainToolInput,
  HarnessProfileAccountInput,
  HarnessProfileAccount,
  HarnessAccountsResult,
  HarnessLoginInput,
  HarnessLoginResult,
  HarnessEndLoginInput,
  ClaudeCompatibleKeysResult,
  ClaudeCompatibleSetKeyInput,
} from "./harnessAccounts";
import {
  CodingPlanConnectInput,
  CodingPlanConnectResult,
  CodingPlanIdInput,
  CodingPlansListResult,
} from "./codingPlans";
import {
  ClaudeCallControlInput,
  ClaudeCallEvent,
  ClaudeCallInput,
  VoiceBrainModelsInput,
  VoiceBrainModelsResult,
  VoiceConnectKeyInput,
  VoiceEndCallInput,
  VoiceKeyInput,
  VoiceKeyStatus,
  VoiceListResult,
  VoicePreviewInput,
  VoicePreviewResult,
  VoiceProviderInput,
  VoiceStatus,
  VoiceTryItResult,
  VoiceTurnInput,
  VoiceHearInput,
  VoiceTurnEvent,
  VoiceTurnResult,
} from "./voice";
import {
  CliAccountAddInput,
  CliAccountRemoveInput,
  CliAccountSetActiveInput,
  CliAccountSummary,
  CliAccountsListResult,
  CliAccountsUsageInput,
  CliAccountsUsageResult,
} from "./cliAccounts";
import {
  SkillsStoreChangeResult,
  SkillsStorePreview,
  SkillsStorePreviewInput,
  SkillsStoreSearchInput,
  SkillsStoreSearchResultList,
  SkillsStoreSkillInput,
  SkillsStoreSnapshot,
} from "./skillsStore";
import {
  CloudAccountStatus,
  CloudBrowserSignInCompleteInput,
  CloudBrowserSignInStartResult,
  CloudEmptyInput,
  CloudSignInPollInput,
  CloudSignInPollResult,
  CloudSignInStartResult,
} from "./cloud";
import {
  SitesListResult,
  SitesNameInput,
  SitesNameResult,
  SitesProjectStatus,
  SitesPublishInput,
  SitesPublishResult,
  SitesThreadInput,
  SitesUnpublishInput,
} from "./sites";
import * as Rpc from "effect/unstable/rpc/Rpc";
import * as RpcGroup from "effect/unstable/rpc/RpcGroup";
import {
  EmptyServersInput,
  ServerByIdInput,
  ServerCapabilities,
  ServerConnectionTest,
  ServerCreateInput,
  ServerDeleteInput,
  ServerImportApplyInput,
  ServerImportApplyResult,
  ServerImportPreviewResult,
  ServerCommandRecord,
  ServerCommandStreamEvent,
  ServerListCommandsInput,
  ServerListCommandsResult,
  ServerListLocalKeysResult,
  ServerListResult,
  ServerResolveCommandInput,
  ServerRecord,
  ServerRefreshStatsResult,
  ServerTrustHostKeyInput,
  ServerUpdateInput,
} from "./servers";
import {
  Group,
  GroupAddMemberInput,
  GroupCreateInput,
  GroupDeleteResult,
  GroupEvent,
  GroupListResult,
  GroupMemberRef,
  GroupRef,
  GroupResolvePauseInput,
  GroupUndoRoundInput,
  GroupMission,
  GroupMissionPlanInput,
  GroupMissionRef,
  GroupGuestRef,
  GroupGuestAgentDraftInput,
  GroupGuestAgentJoinInput,
  GroupGuestAgentReplyInput,
  GroupGuestAgentTurnEvent,
  GroupInviteGuestInput,
  LentAgentAskEvent,
  LentAgentAskInput,
  LentAgentRef,
  LentAgentSession,
  GroupMissionRemoveStepInput,
  GroupUpdateGuestInput,
  GroupMissionStartInput,
  GroupReactInput,
  GroupUpdateInput,
  GroupUpdateMemberInput,
} from "./groups";
import {
  Bot,
  BotCreateInput,
  BotDeleteResult,
  BotCatalog,
  BotExportResult,
  BotHome,
  BotImportPreviewResult,
  BotPreviewImportInput,
  BotListResult,
  BotApproval,
  BotApprovalResolveInput,
  BotApprovalsListResult,
  BusinessProfile,
  BotCreateFromPresetInput,
  BotCreateFromPresetResult,
  BotPresetsListResult,
  BotMemoryHistoryResult,
  BotOutputsResult,
  BotRef,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BotWriteMemoryInput,
} from "./bots";
import { CommandId } from "./baseSchemas";
import {
  AGENT_COMPUTER_WS_METHODS,
  AgentComputerEvent,
  AgentComputerStatus,
  AgentComputerStopInput,
  AgentComputerStopResult,
  AgentComputerSubscribeInput,
  AgentComputerThumbnail,
  AgentComputerThumbnailInput,
} from "./agentComputer";

import {
  AutomationCancelRunInput,
  AutomationCancelRunResult,
  AutomationArchiveRunInput,
  AutomationCreateInput,
  AutomationDefinition,
  AutomationDeleteInput,
  AutomationListInput,
  AutomationListResult,
  AutomationMarkRunReadInput,
  AutomationRunActionResult,
  AutomationRunNowInput,
  AutomationRunNowResult,
  AutomationStreamEvent,
  AutomationUpdateInput,
  AutomationWebhookDisableInput,
  AutomationWebhookEnableInput,
  AutomationWebhookEnableResult,
  AutomationWebhookStatus,
  AutomationWebhookStatusInput,
} from "./automation";
import { OpenInEditorInput } from "./editor";
import { FilesystemBrowseInput, FilesystemBrowseResult } from "./filesystem";
import { StudioListThreadOutputsInput, StudioListThreadOutputsResult } from "./studio";
import {
  DocumentRenderEvent,
  DocumentRendererStatus,
  DocumentIntelligenceStatus,
  WorkCancelDocumentRenderInput,
  WorkCancelDocumentRenderResult,
  WorkGetDocumentRenderInput,
  WorkGetDocumentRenderResult,
  WorkListPreparedDocumentsInput,
  WorkListPreparedDocumentsResult,
  WorkPreviewDocumentInput,
  WorkPreviewDocumentResult,
  WorkRequestDocumentRenderInput,
  WorkRequestDocumentRenderResult,
  WorkResolveArtifactPathInput,
  WorkResolveArtifactPathResult,
} from "./document";
import {
  GitCheckoutInput,
  GitActionProgressEvent,
  GitCreateBranchInput,
  GitCreateDetachedWorktreeInput,
  GitCreateDetachedWorktreeResult,
  GitCreateWorktreeInput,
  GitCreateWorktreeResult,
  GitHubRepositoryInput,
  GitHubRepositoryResult,
  GitHandoffThreadInput,
  GitHandoffThreadResult,
  GitInitInput,
  GitListBranchesInput,
  GitListBranchesResult,
  GitPreparePullRequestThreadInput,
  GitPreparePullRequestThreadResult,
  GitPullInput,
  GitPullRequestRefInput,
  GitPullRequestSnapshotInput,
  GitPullRequestSnapshotResult,
  GitMergePullRequestInput,
  GitMergePullRequestResult,
  GitDeletePullRequestBranchInput,
  GitDeletePullRequestBranchResult,
  GitPullResult,
  GitReadWorkingTreeDiffInput,
  GitReadWorkingTreeDiffResult,
  GitRemoveIndexLockInput,
  GitRemoveWorktreeInput,
  GitResolvePullRequestResult,
  GitRunStackedActionInput,
  GitStageFilesInput,
  GitStageFilesResult,
  GitStashAndCheckoutInput,
  GitStashDropInput,
  GitStashInfoInput,
  GitStashInfoResult,
  GitStatusInput,
  GitStatusResult,
  GitSummarizeDiffInput,
  GitSummarizeDiffResult,
  GitUnstageFilesInput,
  GitUnstageFilesResult,
} from "./git";
import { KeybindingRule } from "./keybindings";
import {
  ClientOrchestrationCommand,
  ORCHESTRATION_WS_METHODS,
  OrchestrationEvent,
  OrchestrationImportThreadInput,
  OrchestrationImportThreadResult,
  OrchestrationRpcSchemas,
  OrchestrationShellStreamItem,
  OrchestrationSubscribeDomainEventsInput,
  OrchestrationThreadStreamItem,
  ProjectMemoryDeleteInput,
  ProjectMemoryItem,
  ProjectMemoryListInput,
  ProjectMemoryListResult,
  ProjectMemoryRenameInput,
  ProjectMemorySaveInput,
} from "./orchestration";
import { ProviderCompactThreadInput, ProviderSessionStartInput } from "./provider";
import {
  ProviderGetComposerCapabilitiesInput,
  ProviderComposerCapabilities,
  ProviderListAgentsInput,
  ProviderListAgentsResult,
  ProviderListCommandsInput,
  ProviderListCommandsResult,
  ProviderListModelsInput,
  ProviderListModelsResult,
  ProviderListPluginsInput,
  ProviderListPluginsResult,
  ProviderListSkillsInput,
  ProviderListSkillsResult,
  ProviderSkillsCatalogInput,
  ProviderSkillsCatalogResult,
  ProviderReadPluginInput,
  ProviderReadPluginResult,
  OpenCodeListModelProvidersInput,
  OpenCodeListModelProvidersResult,
} from "./providerDiscovery";
import {
  ProjectCreateLocalFilePreviewGrantInput,
  ProjectCreateLocalFilePreviewGrantResult,
  ProjectDevServerEvent,
  ProjectDiscoverScriptsInput,
  ProjectDiscoverScriptsResult,
  ProjectListDevServersResult,
  ProjectListDirectoriesInput,
  ProjectListDirectoriesResult,
  ProjectReadFileInput,
  ProjectReadFileResult,
  ProjectRunDevServerInput,
  ProjectRunDevServerResult,
  ProjectSearchEntriesInput,
  ProjectSearchEntriesResult,
  ProjectSearchLocalEntriesInput,
  ProjectSearchLocalEntriesResult,
  ProjectStopDevServerInput,
  ProjectStopDevServerResult,
  ProjectWriteFileInput,
  ProjectWriteFileResult,
} from "./project";
import {
  ServerConfig,
  ServerConfigStreamEvent,
  ServerDiagnosticsResult,
  ServerGenerateAutomationIntentInput,
  ServerGenerateAutomationIntentResult,
  ServerGenerateNextMessageSuggestionInput,
  ServerGenerateNextMessageSuggestionResult,
  ServerGenerateThreadRecapInput,
  ServerGenerateThreadRecapResult,
  ServerGetEnvironmentResult,
  ServerGetProviderUsageSnapshotInput,
  ServerGetProviderUsageSnapshotResult,
  ServerListProviderUsageInput,
  ServerListProviderUsageResult,
  ServerLifecycleStreamEvent,
  ServerGetSettingsResult,
  ServerListLocalServersResult,
  ServerListWorktreesResult,
  ServerProviderUpdateError,
  ServerProviderUpdateInput,
  ServerProviderUpdateResult,
  ServerRefreshProvidersResult,
  ServerStopLocalServerInput,
  ServerStopLocalServerResult,
  ServerUpdateSettingsInput,
  ServerUpdateSettingsResult,
  ServerUpsertKeybindingResult,
  ServerVoiceTranscriptionInput,
  ServerVoiceTranscriptionResult,
} from "./server";
import {
  TerminalAckOutputInput,
  TerminalClearInput,
  TerminalCloseInput,
  TerminalEvent,
  TerminalOpenInput,
  TerminalResizeInput,
  TerminalRestartInput,
  TerminalSessionSnapshot,
  TerminalSessionSummary,
  TerminalWriteInput,
} from "./terminal";
import {
  StatsGetProfileStatsInput,
  StatsGetProfileStatsResult,
  StatsGetProfileTokenStatsInput,
  StatsGetProfileTokenStatsResult,
  StatsGetRecentStartupsInput,
  StatsGetRecentStartupsResult,
} from "./stats";
import { WS_METHODS } from "./ws";
import {
  LocalModelCancelInstallInput,
  LocalModelCapabilityCheckInput,
  LocalModelEvent,
  LocalModelInstallInput,
  LocalModelInstallJob,
  LocalModelRemoveInput,
  LocalModelRuntimeInput,
  LocalModelSetupInput,
  LocalModelSetupJob,
  LocalModelSetupJobInput,
  LocalModelsSnapshot,
} from "./localModels";
import {
  DictationEvent,
  DictationInstallInput,
  DictationRemoveModelInput,
  DictationStatus,
  DictationTranscribeInput,
  DictationTranscribeResult,
} from "./dictation";
import {
  PluginAppInput,
  PluginAppTokenInput,
  PluginCreateSkillInput,
  PluginCreateSkillResult,
  PluginCustomServerInput,
  PluginConnectResult,
  PluginIdInput,
  PluginImportInput,
  PluginImportResult,
  PluginMarketplaceInput,
  PluginMarketplaceResult,
  PluginSetEnabledInput,
  PluginSourceInput,
  PluginsSnapshot,
} from "./plugins";
import {
  AiDetectorCancelInstallInput,
  AiDetectorEvent,
  AiDetectorInstallModelInput,
  AiDetectorRemoveModelInput,
  AiDetectorState,
} from "./aiDetector";

export class WsRpcError extends Schema.TaggedErrorClass<WsRpcError>()("WsRpcError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect),
  commandId: Schema.optional(CommandId),
  status: Schema.optional(Schema.Literal("failed")),
}) {}

export const WsOrchestrationDispatchCommandRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.dispatchCommand,
  {
    payload: ClientOrchestrationCommand,
    success: OrchestrationRpcSchemas.dispatchCommand.output,
    error: WsRpcError,
  },
);

export const WsOrchestrationImportThreadRpc = Rpc.make(ORCHESTRATION_WS_METHODS.importThread, {
  payload: OrchestrationImportThreadInput,
  success: OrchestrationImportThreadResult,
  error: WsRpcError,
});

export const WsOrchestrationGetSnapshotRpc = Rpc.make(ORCHESTRATION_WS_METHODS.getSnapshot, {
  payload: OrchestrationRpcSchemas.getSnapshot.input,
  success: OrchestrationRpcSchemas.getSnapshot.output,
  error: WsRpcError,
});

export const WsOrchestrationGetShellSnapshotRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.getShellSnapshot,
  {
    payload: OrchestrationRpcSchemas.getShellSnapshot.input,
    success: OrchestrationRpcSchemas.getShellSnapshot.output,
    error: WsRpcError,
  },
);

export const WsOrchestrationRepairStateRpc = Rpc.make(ORCHESTRATION_WS_METHODS.repairState, {
  payload: OrchestrationRpcSchemas.repairState.input,
  success: OrchestrationRpcSchemas.repairState.output,
  error: WsRpcError,
});

export const WsOrchestrationGetTurnDiffRpc = Rpc.make(ORCHESTRATION_WS_METHODS.getTurnDiff, {
  payload: OrchestrationRpcSchemas.getTurnDiff.input,
  success: OrchestrationRpcSchemas.getTurnDiff.output,
  error: WsRpcError,
});

export const WsOrchestrationGetMessagePageRpc = Rpc.make(ORCHESTRATION_WS_METHODS.getMessagePage, {
  payload: OrchestrationRpcSchemas.getMessagePage.input,
  success: OrchestrationRpcSchemas.getMessagePage.output,
  error: WsRpcError,
});

export const WsOrchestrationGetFullThreadDiffRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.getFullThreadDiff,
  {
    payload: OrchestrationRpcSchemas.getFullThreadDiff.input,
    success: OrchestrationRpcSchemas.getFullThreadDiff.output,
    error: WsRpcError,
  },
);

export const WsOrchestrationReplayEventsRpc = Rpc.make(ORCHESTRATION_WS_METHODS.replayEvents, {
  payload: OrchestrationRpcSchemas.replayEvents.input,
  success: OrchestrationRpcSchemas.replayEvents.output,
  error: WsRpcError,
});

export const WsOrchestrationSubscribeShellRpc = Rpc.make(ORCHESTRATION_WS_METHODS.subscribeShell, {
  payload: OrchestrationRpcSchemas.subscribeShell.input,
  success: OrchestrationShellStreamItem,
  error: WsRpcError,
  stream: true,
});

export const WsOrchestrationUnsubscribeShellRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.unsubscribeShell,
  {
    payload: OrchestrationRpcSchemas.unsubscribeShell.input,
    success: Schema.Void,
    error: WsRpcError,
  },
);

export const WsOrchestrationSubscribeThreadRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.subscribeThread,
  {
    payload: OrchestrationRpcSchemas.subscribeThread.input,
    success: OrchestrationThreadStreamItem,
    error: WsRpcError,
    stream: true,
  },
);

export const WsOrchestrationSubscribeDomainEventsRpc = Rpc.make(
  WS_METHODS.subscribeOrchestrationDomainEvents,
  {
    payload: OrchestrationSubscribeDomainEventsInput,
    success: OrchestrationEvent,
    error: WsRpcError,
    stream: true,
  },
);

export const WsOrchestrationUnsubscribeThreadRpc = Rpc.make(
  ORCHESTRATION_WS_METHODS.unsubscribeThread,
  {
    payload: OrchestrationRpcSchemas.unsubscribeThread.input,
    success: Schema.Void,
    error: WsRpcError,
  },
);

export const WsProjectsListDirectoriesRpc = Rpc.make(WS_METHODS.projectsListDirectories, {
  payload: ProjectListDirectoriesInput,
  success: ProjectListDirectoriesResult,
  error: WsRpcError,
});

export const WsProjectsDiscoverScriptsRpc = Rpc.make(WS_METHODS.projectsDiscoverScripts, {
  payload: ProjectDiscoverScriptsInput,
  success: ProjectDiscoverScriptsResult,
  error: WsRpcError,
});

export const WsProjectsSearchEntriesRpc = Rpc.make(WS_METHODS.projectsSearchEntries, {
  payload: ProjectSearchEntriesInput,
  success: ProjectSearchEntriesResult,
  error: WsRpcError,
});

export const WsProjectsSearchLocalEntriesRpc = Rpc.make(WS_METHODS.projectsSearchLocalEntries, {
  payload: ProjectSearchLocalEntriesInput,
  success: ProjectSearchLocalEntriesResult,
  error: WsRpcError,
});

export const WsProjectsReadFileRpc = Rpc.make(WS_METHODS.projectsReadFile, {
  payload: ProjectReadFileInput,
  success: ProjectReadFileResult,
  error: WsRpcError,
});

export const WsProjectsCreateLocalFilePreviewGrantRpc = Rpc.make(
  WS_METHODS.projectsCreateLocalFilePreviewGrant,
  {
    payload: ProjectCreateLocalFilePreviewGrantInput,
    success: ProjectCreateLocalFilePreviewGrantResult,
    error: WsRpcError,
  },
);

export const WsProjectsWriteFileRpc = Rpc.make(WS_METHODS.projectsWriteFile, {
  payload: ProjectWriteFileInput,
  success: ProjectWriteFileResult,
  error: WsRpcError,
});

export const WsProjectsRunDevServerRpc = Rpc.make(WS_METHODS.projectsRunDevServer, {
  payload: ProjectRunDevServerInput,
  success: ProjectRunDevServerResult,
  error: WsRpcError,
});

export const WsProjectsStopDevServerRpc = Rpc.make(WS_METHODS.projectsStopDevServer, {
  payload: ProjectStopDevServerInput,
  success: ProjectStopDevServerResult,
  error: WsRpcError,
});

export const WsProjectsListDevServersRpc = Rpc.make(WS_METHODS.projectsListDevServers, {
  payload: Schema.Struct({}),
  success: ProjectListDevServersResult,
  error: WsRpcError,
});

export const WsSubscribeProjectDevServerEventsRpc = Rpc.make(
  WS_METHODS.subscribeProjectDevServerEvents,
  {
    payload: Schema.Struct({}),
    success: ProjectDevServerEvent,
    error: WsRpcError,
    stream: true,
  },
);

export const WsStudioListThreadOutputsRpc = Rpc.make(WS_METHODS.studioListThreadOutputs, {
  payload: StudioListThreadOutputsInput,
  success: StudioListThreadOutputsResult,
  error: WsRpcError,
});

export const WsWorkDocumentIntelligenceStatusRpc = Rpc.make(
  WS_METHODS.workDocumentIntelligenceStatus,
  {
    payload: Schema.Struct({}),
    success: DocumentIntelligenceStatus,
    error: WsRpcError,
  },
);

export const WsWorkDocumentIntelligenceInstallRpc = Rpc.make(
  WS_METHODS.workDocumentIntelligenceInstall,
  {
    payload: Schema.Struct({}),
    success: DocumentIntelligenceStatus,
    error: WsRpcError,
  },
);

export const WsWorkDocumentIntelligenceRepairRpc = Rpc.make(
  WS_METHODS.workDocumentIntelligenceRepair,
  {
    payload: Schema.Struct({}),
    success: DocumentIntelligenceStatus,
    error: WsRpcError,
  },
);

export const WsWorkDocumentIntelligenceUninstallRpc = Rpc.make(
  WS_METHODS.workDocumentIntelligenceUninstall,
  {
    payload: Schema.Struct({}),
    success: Schema.Void,
    error: WsRpcError,
  },
);

export const WsWorkListPreparedDocumentsRpc = Rpc.make(WS_METHODS.workListPreparedDocuments, {
  payload: WorkListPreparedDocumentsInput,
  success: WorkListPreparedDocumentsResult,
  error: WsRpcError,
});

export const WsWorkPreviewDocumentRpc = Rpc.make(WS_METHODS.workPreviewDocument, {
  payload: WorkPreviewDocumentInput,
  success: WorkPreviewDocumentResult,
  error: WsRpcError,
});

export const WsWorkResolveArtifactPathRpc = Rpc.make(WS_METHODS.workResolveArtifactPath, {
  payload: WorkResolveArtifactPathInput,
  success: WorkResolveArtifactPathResult,
  error: WsRpcError,
});

export const WsWorkDocumentRendererStatusRpc = Rpc.make(WS_METHODS.workDocumentRendererStatus, {
  payload: Schema.Struct({}),
  success: DocumentRendererStatus,
  error: WsRpcError,
});

export const WsWorkDocumentRendererInstallRpc = Rpc.make(WS_METHODS.workDocumentRendererInstall, {
  payload: Schema.Struct({}),
  success: DocumentRendererStatus,
  error: WsRpcError,
});

export const WsWorkDocumentRendererRepairRpc = Rpc.make(WS_METHODS.workDocumentRendererRepair, {
  payload: Schema.Struct({}),
  success: DocumentRendererStatus,
  error: WsRpcError,
});

export const WsWorkDocumentRendererUninstallRpc = Rpc.make(
  WS_METHODS.workDocumentRendererUninstall,
  { payload: Schema.Struct({}), success: Schema.Void, error: WsRpcError },
);

export const WsWorkRequestDocumentRenderRpc = Rpc.make(WS_METHODS.workRequestDocumentRender, {
  payload: WorkRequestDocumentRenderInput,
  success: WorkRequestDocumentRenderResult,
  error: WsRpcError,
});

export const WsWorkGetDocumentRenderRpc = Rpc.make(WS_METHODS.workGetDocumentRender, {
  payload: WorkGetDocumentRenderInput,
  success: WorkGetDocumentRenderResult,
  error: WsRpcError,
});

export const WsWorkCancelDocumentRenderRpc = Rpc.make(WS_METHODS.workCancelDocumentRender, {
  payload: WorkCancelDocumentRenderInput,
  success: WorkCancelDocumentRenderResult,
  error: WsRpcError,
});

export const WsSubscribeWorkDocumentRenderEventsRpc = Rpc.make(
  WS_METHODS.subscribeWorkDocumentRenderEvents,
  {
    payload: Schema.Struct({}),
    success: DocumentRenderEvent,
    error: WsRpcError,
    stream: true,
  },
);

export const WsLocalModelsGetSnapshotRpc = Rpc.make(WS_METHODS.localModelsGetSnapshot, {
  payload: Schema.Struct({}),
  success: LocalModelsSnapshot,
  error: WsRpcError,
});

export const WsLocalModelsRefreshRpc = Rpc.make(WS_METHODS.localModelsRefresh, {
  payload: Schema.Struct({}),
  success: LocalModelsSnapshot,
  error: WsRpcError,
});

export const WsLocalModelsStartRuntimeRpc = Rpc.make(WS_METHODS.localModelsStartRuntime, {
  payload: LocalModelRuntimeInput,
  success: LocalModelsSnapshot,
  error: WsRpcError,
});

export const WsLocalModelsInstallModelRpc = Rpc.make(WS_METHODS.localModelsInstallModel, {
  payload: LocalModelInstallInput,
  success: LocalModelInstallJob,
  error: WsRpcError,
});

export const WsLocalModelsCancelInstallRpc = Rpc.make(WS_METHODS.localModelsCancelInstall, {
  payload: LocalModelCancelInstallInput,
  success: LocalModelInstallJob,
  error: WsRpcError,
});

export const WsLocalModelsStartSetupRpc = Rpc.make(WS_METHODS.localModelsStartSetup, {
  payload: LocalModelSetupInput,
  success: LocalModelSetupJob,
  error: WsRpcError,
});

export const WsLocalModelsRetrySetupRpc = Rpc.make(WS_METHODS.localModelsRetrySetup, {
  payload: LocalModelSetupJobInput,
  success: LocalModelSetupJob,
  error: WsRpcError,
});

export const WsLocalModelsCancelSetupRpc = Rpc.make(WS_METHODS.localModelsCancelSetup, {
  payload: LocalModelSetupJobInput,
  success: LocalModelSetupJob,
  error: WsRpcError,
});

export const WsLocalModelsRemoveModelRpc = Rpc.make(WS_METHODS.localModelsRemoveModel, {
  payload: LocalModelRemoveInput,
  success: LocalModelsSnapshot,
  error: WsRpcError,
});

export const WsLocalModelsRemoveLegacyRuntimeRpc = Rpc.make(
  WS_METHODS.localModelsRemoveLegacyRuntime,
  {
    payload: Schema.Struct({}),
    success: LocalModelsSnapshot,
    error: WsRpcError,
  },
);

export const WsLocalModelsRerunCapabilityCheckRpc = Rpc.make(
  WS_METHODS.localModelsRerunCapabilityCheck,
  {
    payload: LocalModelCapabilityCheckInput,
    success: LocalModelsSnapshot,
    error: WsRpcError,
  },
);

export const WsSubscribeLocalModelEventsRpc = Rpc.make(WS_METHODS.subscribeLocalModelEvents, {
  payload: Schema.Struct({}),
  success: LocalModelEvent,
  error: WsRpcError,
  stream: true,
});

export const WsPluginsGetSnapshotRpc = Rpc.make(WS_METHODS.pluginsGetSnapshot, {
  payload: Schema.Struct({}),
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsInstallRpc = Rpc.make(WS_METHODS.pluginsInstall, {
  payload: PluginIdInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsUninstallRpc = Rpc.make(WS_METHODS.pluginsUninstall, {
  payload: PluginIdInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsSetEnabledRpc = Rpc.make(WS_METHODS.pluginsSetEnabled, {
  payload: PluginSetEnabledInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsConnectAppRpc = Rpc.make(WS_METHODS.pluginsConnectApp, {
  payload: PluginAppInput,
  success: PluginConnectResult,
  error: WsRpcError,
});

export const WsPluginsDisconnectAppRpc = Rpc.make(WS_METHODS.pluginsDisconnectApp, {
  payload: PluginAppInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsAddCustomServerRpc = Rpc.make(WS_METHODS.pluginsAddCustomServer, {
  payload: PluginCustomServerInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsCreateSkillRpc = Rpc.make(WS_METHODS.pluginsCreateSkill, {
  payload: PluginCreateSkillInput,
  success: PluginCreateSkillResult,
  error: WsRpcError,
});

export const WsPluginsSaveAppTokenRpc = Rpc.make(WS_METHODS.pluginsSaveAppToken, {
  payload: PluginAppTokenInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsPluginsImportManifestRpc = Rpc.make(WS_METHODS.pluginsImportManifest, {
  payload: PluginImportInput,
  success: PluginImportResult,
  error: WsRpcError,
});

export const WsPluginsAddMarketplaceRpc = Rpc.make(WS_METHODS.pluginsAddMarketplace, {
  payload: PluginMarketplaceInput,
  success: PluginMarketplaceResult,
  error: WsRpcError,
});

export const WsPluginsRefreshMarketplaceRpc = Rpc.make(WS_METHODS.pluginsRefreshMarketplace, {
  payload: PluginSourceInput,
  success: PluginMarketplaceResult,
  error: WsRpcError,
});

export const WsPluginsRemoveMarketplaceRpc = Rpc.make(WS_METHODS.pluginsRemoveMarketplace, {
  payload: PluginSourceInput,
  success: PluginsSnapshot,
  error: WsRpcError,
});

export const WsProjectMemoryListRpc = Rpc.make(WS_METHODS.projectMemoryList, {
  payload: ProjectMemoryListInput,
  success: ProjectMemoryListResult,
  error: WsRpcError,
});

export const WsProjectMemorySaveRpc = Rpc.make(WS_METHODS.projectMemorySave, {
  payload: ProjectMemorySaveInput,
  success: ProjectMemoryItem,
  error: WsRpcError,
});

export const WsProjectMemoryRenameRpc = Rpc.make(WS_METHODS.projectMemoryRename, {
  payload: ProjectMemoryRenameInput,
  success: ProjectMemoryItem,
  error: WsRpcError,
});

export const WsProjectMemoryDeleteRpc = Rpc.make(WS_METHODS.projectMemoryDelete, {
  payload: ProjectMemoryDeleteInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsAiDetectorGetStateRpc = Rpc.make(WS_METHODS.aiDetectorGetState, {
  payload: Schema.Struct({}),
  success: AiDetectorState,
  error: WsRpcError,
});

export const WsAiDetectorInstallModelRpc = Rpc.make(WS_METHODS.aiDetectorInstallModel, {
  payload: AiDetectorInstallModelInput,
  success: AiDetectorState,
  error: WsRpcError,
});

export const WsAiDetectorCancelInstallRpc = Rpc.make(WS_METHODS.aiDetectorCancelInstall, {
  payload: AiDetectorCancelInstallInput,
  success: AiDetectorState,
  error: WsRpcError,
});

export const WsAiDetectorRemoveModelRpc = Rpc.make(WS_METHODS.aiDetectorRemoveModel, {
  payload: AiDetectorRemoveModelInput,
  success: AiDetectorState,
  error: WsRpcError,
});

export const WsAiDetectorClearCacheRpc = Rpc.make(WS_METHODS.aiDetectorClearCache, {
  payload: Schema.Struct({}),
  success: AiDetectorState,
  error: WsRpcError,
});

export const WsDictationGetStatusRpc = Rpc.make(WS_METHODS.dictationGetStatus, {
  payload: Schema.Struct({}),
  success: DictationStatus,
  error: WsRpcError,
});

export const WsDictationTranscribeRpc = Rpc.make(WS_METHODS.dictationTranscribe, {
  payload: DictationTranscribeInput,
  success: DictationTranscribeResult,
  error: WsRpcError,
});

export const WsDictationInstallRpc = Rpc.make(WS_METHODS.dictationInstall, {
  payload: DictationInstallInput,
  success: DictationStatus,
  error: WsRpcError,
});

export const WsDictationCancelInstallRpc = Rpc.make(WS_METHODS.dictationCancelInstall, {
  payload: DictationInstallInput,
  success: DictationStatus,
  error: WsRpcError,
});

export const WsDictationRemoveModelRpc = Rpc.make(WS_METHODS.dictationRemoveModel, {
  payload: DictationRemoveModelInput,
  success: DictationStatus,
  error: WsRpcError,
});

export const WsSubscribeDictationEventsRpc = Rpc.make(WS_METHODS.subscribeDictationEvents, {
  payload: Schema.Struct({}),
  success: DictationEvent,
  error: WsRpcError,
  stream: true,
});

export const WsSubscribeAiDetectorEventsRpc = Rpc.make(WS_METHODS.subscribeAiDetectorEvents, {
  payload: Schema.Struct({}),
  success: AiDetectorEvent,
  error: WsRpcError,
  stream: true,
});

export const WsFilesystemBrowseRpc = Rpc.make(WS_METHODS.filesystemBrowse, {
  payload: FilesystemBrowseInput,
  success: FilesystemBrowseResult,
  error: WsRpcError,
});

export const WsShellOpenInEditorRpc = Rpc.make(WS_METHODS.shellOpenInEditor, {
  payload: OpenInEditorInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitStatusRpc = Rpc.make(WS_METHODS.gitStatus, {
  payload: GitStatusInput,
  success: GitStatusResult,
  error: WsRpcError,
});

export const WsGitGithubRepositoryRpc = Rpc.make(WS_METHODS.gitGithubRepository, {
  payload: GitHubRepositoryInput,
  success: GitHubRepositoryResult,
  error: WsRpcError,
});

export const WsGitReadWorkingTreeDiffRpc = Rpc.make(WS_METHODS.gitReadWorkingTreeDiff, {
  payload: GitReadWorkingTreeDiffInput,
  success: GitReadWorkingTreeDiffResult,
  error: WsRpcError,
});

export const WsGitSummarizeDiffRpc = Rpc.make(WS_METHODS.gitSummarizeDiff, {
  payload: GitSummarizeDiffInput,
  success: GitSummarizeDiffResult,
  error: WsRpcError,
});

export const WsGitPullRpc = Rpc.make(WS_METHODS.gitPull, {
  payload: GitPullInput,
  success: GitPullResult,
  error: WsRpcError,
});

export const WsGitRunStackedActionRpc = Rpc.make(WS_METHODS.gitRunStackedAction, {
  payload: GitRunStackedActionInput,
  success: GitActionProgressEvent,
  error: WsRpcError,
  stream: true,
});

export const WsGitResolvePullRequestRpc = Rpc.make(WS_METHODS.gitResolvePullRequest, {
  payload: GitPullRequestRefInput,
  success: GitResolvePullRequestResult,
  error: WsRpcError,
});

export const WsGitPullRequestSnapshotRpc = Rpc.make(WS_METHODS.gitPullRequestSnapshot, {
  payload: GitPullRequestSnapshotInput,
  success: GitPullRequestSnapshotResult,
  error: WsRpcError,
});

export const WsGitMergePullRequestRpc = Rpc.make(WS_METHODS.gitMergePullRequest, {
  payload: GitMergePullRequestInput,
  success: GitMergePullRequestResult,
  error: WsRpcError,
});

export const WsGitDeletePullRequestBranchRpc = Rpc.make(WS_METHODS.gitDeletePullRequestBranch, {
  payload: GitDeletePullRequestBranchInput,
  success: GitDeletePullRequestBranchResult,
  error: WsRpcError,
});

export const WsGitPreparePullRequestThreadRpc = Rpc.make(WS_METHODS.gitPreparePullRequestThread, {
  payload: GitPreparePullRequestThreadInput,
  success: GitPreparePullRequestThreadResult,
  error: WsRpcError,
});

export const WsGitListBranchesRpc = Rpc.make(WS_METHODS.gitListBranches, {
  payload: GitListBranchesInput,
  success: GitListBranchesResult,
  error: WsRpcError,
});

export const WsGitCreateWorktreeRpc = Rpc.make(WS_METHODS.gitCreateWorktree, {
  payload: GitCreateWorktreeInput,
  success: GitCreateWorktreeResult,
  error: WsRpcError,
});

export const WsGitCreateDetachedWorktreeRpc = Rpc.make(WS_METHODS.gitCreateDetachedWorktree, {
  payload: GitCreateDetachedWorktreeInput,
  success: GitCreateDetachedWorktreeResult,
  error: WsRpcError,
});

export const WsGitRemoveWorktreeRpc = Rpc.make(WS_METHODS.gitRemoveWorktree, {
  payload: GitRemoveWorktreeInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitCreateBranchRpc = Rpc.make(WS_METHODS.gitCreateBranch, {
  payload: GitCreateBranchInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitCheckoutRpc = Rpc.make(WS_METHODS.gitCheckout, {
  payload: GitCheckoutInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitStashAndCheckoutRpc = Rpc.make(WS_METHODS.gitStashAndCheckout, {
  payload: GitStashAndCheckoutInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitStashDropRpc = Rpc.make(WS_METHODS.gitStashDrop, {
  payload: GitStashDropInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitStashInfoRpc = Rpc.make(WS_METHODS.gitStashInfo, {
  payload: GitStashInfoInput,
  success: GitStashInfoResult,
  error: WsRpcError,
});

export const WsGitRemoveIndexLockRpc = Rpc.make(WS_METHODS.gitRemoveIndexLock, {
  payload: GitRemoveIndexLockInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitInitRpc = Rpc.make(WS_METHODS.gitInit, {
  payload: GitInitInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsGitStageFilesRpc = Rpc.make(WS_METHODS.gitStageFiles, {
  payload: GitStageFilesInput,
  success: GitStageFilesResult,
  error: WsRpcError,
});

export const WsGitUnstageFilesRpc = Rpc.make(WS_METHODS.gitUnstageFiles, {
  payload: GitUnstageFilesInput,
  success: GitUnstageFilesResult,
  error: WsRpcError,
});

export const WsGitHandoffThreadRpc = Rpc.make(WS_METHODS.gitHandoffThread, {
  payload: GitHandoffThreadInput,
  success: GitHandoffThreadResult,
  error: WsRpcError,
});

export const WsTerminalListRpc = Rpc.make(WS_METHODS.terminalList, {
  payload: Schema.Struct({}),
  success: Schema.Array(TerminalSessionSummary),
  error: WsRpcError,
});

export const WsTerminalOpenRpc = Rpc.make(WS_METHODS.terminalOpen, {
  payload: TerminalOpenInput,
  success: TerminalSessionSnapshot,
  error: WsRpcError,
});

export const WsTerminalWriteRpc = Rpc.make(WS_METHODS.terminalWrite, {
  payload: TerminalWriteInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsTerminalAckOutputRpc = Rpc.make(WS_METHODS.terminalAckOutput, {
  payload: TerminalAckOutputInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsTerminalResizeRpc = Rpc.make(WS_METHODS.terminalResize, {
  payload: TerminalResizeInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsTerminalClearRpc = Rpc.make(WS_METHODS.terminalClear, {
  payload: TerminalClearInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsTerminalRestartRpc = Rpc.make(WS_METHODS.terminalRestart, {
  payload: TerminalRestartInput,
  success: TerminalSessionSnapshot,
  error: WsRpcError,
});

export const WsTerminalCloseRpc = Rpc.make(WS_METHODS.terminalClose, {
  payload: TerminalCloseInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsSubscribeTerminalEventsRpc = Rpc.make(WS_METHODS.subscribeTerminalEvents, {
  payload: Schema.Struct({}),
  success: TerminalEvent,
  error: WsRpcError,
  stream: true,
});

// Every stacked git action's progress, not just the caller's own, so remote
// observers such as the phone bridge can follow desktop-started actions.
export const WsSubscribeGitActionProgressRpc = Rpc.make(WS_METHODS.subscribeGitActionProgress, {
  payload: Schema.Struct({}),
  success: GitActionProgressEvent,
  error: WsRpcError,
  stream: true,
});

export const WsServerGetConfigRpc = Rpc.make(WS_METHODS.serverGetConfig, {
  payload: Schema.Struct({}),
  success: ServerConfig,
  error: WsRpcError,
});

export const WsServerGetEnvironmentRpc = Rpc.make(WS_METHODS.serverGetEnvironment, {
  payload: Schema.Struct({}),
  success: ServerGetEnvironmentResult,
  error: WsRpcError,
});

export const WsServerGetSettingsRpc = Rpc.make(WS_METHODS.serverGetSettings, {
  payload: Schema.Struct({}),
  success: ServerGetSettingsResult,
  error: WsRpcError,
});

export const WsServerUpdateSettingsRpc = Rpc.make(WS_METHODS.serverUpdateSettings, {
  payload: ServerUpdateSettingsInput,
  success: ServerUpdateSettingsResult,
  error: WsRpcError,
});

export const WsServerRefreshProvidersRpc = Rpc.make(WS_METHODS.serverRefreshProviders, {
  payload: Schema.Struct({}),
  success: ServerRefreshProvidersResult,
  error: WsRpcError,
});

export const WsServerUpdateProviderRpc = Rpc.make(WS_METHODS.serverUpdateProvider, {
  payload: ServerProviderUpdateInput,
  success: ServerProviderUpdateResult,
  error: ServerProviderUpdateError,
});

export const WsServerListWorktreesRpc = Rpc.make(WS_METHODS.serverListWorktrees, {
  payload: Schema.Struct({}),
  success: ServerListWorktreesResult,
  error: WsRpcError,
});

export const WsServerListLocalServersRpc = Rpc.make(WS_METHODS.serverListLocalServers, {
  payload: Schema.Struct({}),
  success: ServerListLocalServersResult,
  error: WsRpcError,
});

export const WsServerStopLocalServerRpc = Rpc.make(WS_METHODS.serverStopLocalServer, {
  payload: ServerStopLocalServerInput,
  success: ServerStopLocalServerResult,
  error: WsRpcError,
});

export const WsServerGetProviderUsageSnapshotRpc = Rpc.make(
  WS_METHODS.serverGetProviderUsageSnapshot,
  {
    payload: ServerGetProviderUsageSnapshotInput,
    success: ServerGetProviderUsageSnapshotResult,
    error: WsRpcError,
  },
);

export const WsServerListProviderUsageRpc = Rpc.make(WS_METHODS.serverListProviderUsage, {
  payload: ServerListProviderUsageInput,
  success: ServerListProviderUsageResult,
  error: WsRpcError,
});

export const WsStatsGetProfileStatsRpc = Rpc.make(WS_METHODS.statsGetProfileStats, {
  payload: StatsGetProfileStatsInput,
  success: StatsGetProfileStatsResult,
  error: WsRpcError,
});

export const WsStatsGetProfileTokenStatsRpc = Rpc.make(WS_METHODS.statsGetProfileTokenStats, {
  payload: StatsGetProfileTokenStatsInput,
  success: StatsGetProfileTokenStatsResult,
  error: WsRpcError,
});

export const WsStatsGetRecentStartupsRpc = Rpc.make(WS_METHODS.statsGetRecentStartups, {
  payload: StatsGetRecentStartupsInput,
  success: StatsGetRecentStartupsResult,
  error: WsRpcError,
});

export const WsServerGetDiagnosticsRpc = Rpc.make(WS_METHODS.serverGetDiagnostics, {
  payload: Schema.Struct({}),
  success: ServerDiagnosticsResult,
  error: WsRpcError,
});

export const WsServerTranscribeVoiceRpc = Rpc.make(WS_METHODS.serverTranscribeVoice, {
  payload: ServerVoiceTranscriptionInput,
  success: ServerVoiceTranscriptionResult,
  error: WsRpcError,
});

export const WsServerGenerateThreadRecapRpc = Rpc.make(WS_METHODS.serverGenerateThreadRecap, {
  payload: ServerGenerateThreadRecapInput,
  success: ServerGenerateThreadRecapResult,
  error: WsRpcError,
});

export const WsServerGenerateNextMessageSuggestionRpc = Rpc.make(
  WS_METHODS.serverGenerateNextMessageSuggestion,
  {
    payload: ServerGenerateNextMessageSuggestionInput,
    success: ServerGenerateNextMessageSuggestionResult,
    error: WsRpcError,
  },
);

export const WsServerGenerateAutomationIntentRpc = Rpc.make(
  WS_METHODS.serverGenerateAutomationIntent,
  {
    payload: ServerGenerateAutomationIntentInput,
    success: ServerGenerateAutomationIntentResult,
    error: WsRpcError,
  },
);

export const WsServerUpsertKeybindingRpc = Rpc.make(WS_METHODS.serverUpsertKeybinding, {
  payload: KeybindingRule,
  success: ServerUpsertKeybindingResult,
  error: WsRpcError,
});

export const WsSubscribeServerLifecycleRpc = Rpc.make(WS_METHODS.subscribeServerLifecycle, {
  payload: Schema.Struct({}),
  success: ServerLifecycleStreamEvent,
  error: WsRpcError,
  stream: true,
});

export const WsSubscribeServerConfigRpc = Rpc.make(WS_METHODS.subscribeServerConfig, {
  payload: Schema.Struct({}),
  success: ServerConfigStreamEvent,
  error: WsRpcError,
  stream: true,
});

export const WsSubscribeServerProviderStatusesRpc = Rpc.make(
  WS_METHODS.subscribeServerProviderStatuses,
  {
    payload: Schema.Struct({}),
    success: ServerRefreshProvidersResult,
    error: WsRpcError,
    stream: true,
  },
);

export const WsSubscribeServerSettingsRpc = Rpc.make(WS_METHODS.subscribeServerSettings, {
  payload: Schema.Struct({}),
  success: Schema.Struct({ settings: ServerGetSettingsResult }),
  error: WsRpcError,
  stream: true,
});

export const WsProviderGetComposerCapabilitiesRpc = Rpc.make(
  WS_METHODS.providerGetComposerCapabilities,
  {
    payload: ProviderGetComposerCapabilitiesInput,
    success: ProviderComposerCapabilities,
    error: WsRpcError,
  },
);

export const WsProviderCompactThreadRpc = Rpc.make(WS_METHODS.providerCompactThread, {
  payload: ProviderCompactThreadInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsProviderPrewarmSessionRpc = Rpc.make(WS_METHODS.providerPrewarmSession, {
  payload: ProviderSessionStartInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsProviderListCommandsRpc = Rpc.make(WS_METHODS.providerListCommands, {
  payload: ProviderListCommandsInput,
  success: ProviderListCommandsResult,
  error: WsRpcError,
});

export const WsProviderListSkillsRpc = Rpc.make(WS_METHODS.providerListSkills, {
  payload: ProviderListSkillsInput,
  success: ProviderListSkillsResult,
  error: WsRpcError,
});

export const WsProviderListSkillsCatalogRpc = Rpc.make(WS_METHODS.providerListSkillsCatalog, {
  payload: ProviderSkillsCatalogInput,
  success: ProviderSkillsCatalogResult,
  error: WsRpcError,
});

export const WsProviderListPluginsRpc = Rpc.make(WS_METHODS.providerListPlugins, {
  payload: ProviderListPluginsInput,
  success: ProviderListPluginsResult,
  error: WsRpcError,
});

export const WsProviderReadPluginRpc = Rpc.make(WS_METHODS.providerReadPlugin, {
  payload: ProviderReadPluginInput,
  success: ProviderReadPluginResult,
  error: WsRpcError,
});

export const WsProviderListModelsRpc = Rpc.make(WS_METHODS.providerListModels, {
  payload: ProviderListModelsInput,
  success: ProviderListModelsResult,
  error: WsRpcError,
});

export const WsProviderListAgentsRpc = Rpc.make(WS_METHODS.providerListAgents, {
  payload: ProviderListAgentsInput,
  success: ProviderListAgentsResult,
  error: WsRpcError,
});

export const WsOpenCodeListModelProvidersRpc = Rpc.make(WS_METHODS.openCodeListModelProviders, {
  payload: OpenCodeListModelProvidersInput,
  success: OpenCodeListModelProvidersResult,
  error: WsRpcError,
});

export const WsHarnessListToolsRpc = Rpc.make(WS_METHODS.harnessListTools, {
  payload: Schema.Struct({}),
  success: HarnessToolsResult,
  error: WsRpcError,
});
export const WsHarnessMaintainToolRpc = Rpc.make(WS_METHODS.harnessMaintainTool, {
  payload: HarnessMaintainToolInput,
  success: HarnessTool,
  error: WsRpcError,
});

export const WsHarnessProfileAccountRpc = Rpc.make(WS_METHODS.harnessProfileAccount, {
  payload: HarnessProfileAccountInput,
  success: HarnessProfileAccount,
  error: WsRpcError,
});
export const WsCloudGetStatusRpc = Rpc.make(WS_METHODS.cloudGetStatus, {
  payload: CloudEmptyInput,
  success: CloudAccountStatus,
  error: WsRpcError,
});
export const WsCloudStartSignInRpc = Rpc.make(WS_METHODS.cloudStartSignIn, {
  payload: CloudEmptyInput,
  success: CloudSignInStartResult,
  error: WsRpcError,
});
export const WsCloudPollSignInRpc = Rpc.make(WS_METHODS.cloudPollSignIn, {
  payload: CloudSignInPollInput,
  success: CloudSignInPollResult,
  error: WsRpcError,
});
export const WsCloudSignOutRpc = Rpc.make(WS_METHODS.cloudSignOut, {
  payload: CloudEmptyInput,
  success: CloudAccountStatus,
  error: WsRpcError,
});
export const WsCloudStartBrowserSignInRpc = Rpc.make(WS_METHODS.cloudStartBrowserSignIn, {
  payload: CloudEmptyInput,
  success: CloudBrowserSignInStartResult,
  error: WsRpcError,
});
export const WsCloudCompleteBrowserSignInRpc = Rpc.make(WS_METHODS.cloudCompleteBrowserSignIn, {
  payload: CloudBrowserSignInCompleteInput,
  success: CloudAccountStatus,
  error: WsRpcError,
});
export const WsSitesListRpc = Rpc.make(WS_METHODS.sitesList, {
  payload: CloudEmptyInput,
  success: SitesListResult,
  error: WsRpcError,
});
export const WsSitesProjectStatusRpc = Rpc.make(WS_METHODS.sitesProjectStatus, {
  payload: SitesThreadInput,
  success: SitesProjectStatus,
  error: WsRpcError,
});
export const WsSitesNameAvailableRpc = Rpc.make(WS_METHODS.sitesNameAvailable, {
  payload: SitesNameInput,
  success: SitesNameResult,
  error: WsRpcError,
});
export const WsSitesPublishRpc = Rpc.make(WS_METHODS.sitesPublish, {
  payload: SitesPublishInput,
  success: SitesPublishResult,
  error: WsRpcError,
});
export const WsSitesUnpublishRpc = Rpc.make(WS_METHODS.sitesUnpublish, {
  payload: SitesUnpublishInput,
  success: SitesPublishResult,
  error: WsRpcError,
});
export const WsHarnessListAccountsRpc = Rpc.make(WS_METHODS.harnessListAccounts, {
  payload: Schema.Struct({}),
  success: HarnessAccountsResult,
  error: WsRpcError,
});
export const WsHarnessStartLoginRpc = Rpc.make(WS_METHODS.harnessStartLogin, {
  payload: HarnessLoginInput,
  success: HarnessLoginResult,
  error: WsRpcError,
});
export const WsCodingPlansListRpc = Rpc.make(WS_METHODS.codingPlansList, {
  payload: Schema.Struct({}),
  success: CodingPlansListResult,
  error: WsRpcError,
});
export const WsCodingPlansConnectRpc = Rpc.make(WS_METHODS.codingPlansConnect, {
  payload: CodingPlanConnectInput,
  success: CodingPlanConnectResult,
  error: WsRpcError,
});
export const WsCodingPlansDisconnectRpc = Rpc.make(WS_METHODS.codingPlansDisconnect, {
  payload: CodingPlanIdInput,
  success: CodingPlanConnectResult,
  error: WsRpcError,
});
export const WsCodingPlansImportFromOpenCodeRpc = Rpc.make(
  WS_METHODS.codingPlansImportFromOpenCode,
  {
    payload: CodingPlanIdInput,
    success: CodingPlanConnectResult,
    error: WsRpcError,
  },
);
export const WsHarnessEndLoginRpc = Rpc.make(WS_METHODS.harnessEndLogin, {
  payload: HarnessEndLoginInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsHarnessListClaudeCompatibleKeysRpc = Rpc.make(
  WS_METHODS.harnessListClaudeCompatibleKeys,
  { payload: Schema.Struct({}), success: ClaudeCompatibleKeysResult, error: WsRpcError },
);
export const WsHarnessSetClaudeCompatibleKeyRpc = Rpc.make(
  WS_METHODS.harnessSetClaudeCompatibleKey,
  { payload: ClaudeCompatibleSetKeyInput, success: ClaudeCompatibleKeysResult, error: WsRpcError },
);

export const WsCliAccountsListRpc = Rpc.make(WS_METHODS.cliAccountsList, {
  payload: Schema.Struct({}),
  success: CliAccountsListResult,
  error: WsRpcError,
});
export const WsCliAccountsAddRpc = Rpc.make(WS_METHODS.cliAccountsAdd, {
  payload: CliAccountAddInput,
  success: CliAccountSummary,
  error: WsRpcError,
});
export const WsCliAccountsRemoveRpc = Rpc.make(WS_METHODS.cliAccountsRemove, {
  payload: CliAccountRemoveInput,
  success: CliAccountsListResult,
  error: WsRpcError,
});
export const WsCliAccountsSetActiveRpc = Rpc.make(WS_METHODS.cliAccountsSetActive, {
  payload: CliAccountSetActiveInput,
  success: CliAccountsListResult,
  error: WsRpcError,
});
export const WsCliAccountsUsageRpc = Rpc.make(WS_METHODS.cliAccountsUsage, {
  payload: CliAccountsUsageInput,
  success: CliAccountsUsageResult,
  error: WsRpcError,
});

export const WsSkillsStoreSnapshotRpc = Rpc.make(WS_METHODS.skillsStoreSnapshot, {
  payload: Schema.Struct({}),
  success: SkillsStoreSnapshot,
  error: WsRpcError,
});
export const WsSkillsStoreSearchRpc = Rpc.make(WS_METHODS.skillsStoreSearch, {
  payload: SkillsStoreSearchInput,
  success: SkillsStoreSearchResultList,
  error: WsRpcError,
});
export const WsSkillsStorePreviewRpc = Rpc.make(WS_METHODS.skillsStorePreview, {
  payload: SkillsStorePreviewInput,
  success: SkillsStorePreview,
  error: WsRpcError,
});
export const WsSkillsStoreInstallRpc = Rpc.make(WS_METHODS.skillsStoreInstall, {
  payload: SkillsStoreSkillInput,
  success: SkillsStoreChangeResult,
  error: WsRpcError,
});
export const WsSkillsStoreRemoveRpc = Rpc.make(WS_METHODS.skillsStoreRemove, {
  payload: SkillsStoreSkillInput,
  success: SkillsStoreSnapshot,
  error: WsRpcError,
});

export const WsServersListRpc = Rpc.make(WS_METHODS.serversList, {
  payload: EmptyServersInput,
  success: ServerListResult,
  error: WsRpcError,
});

export const WsServersCreateRpc = Rpc.make(WS_METHODS.serversCreate, {
  payload: ServerCreateInput,
  success: ServerRecord,
  error: WsRpcError,
});

export const WsServersUpdateRpc = Rpc.make(WS_METHODS.serversUpdate, {
  payload: ServerUpdateInput,
  success: ServerRecord,
  error: WsRpcError,
});

export const WsServersDeleteRpc = Rpc.make(WS_METHODS.serversDelete, {
  payload: ServerDeleteInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsServersTestConnectionRpc = Rpc.make(WS_METHODS.serversTestConnection, {
  payload: ServerByIdInput,
  success: ServerConnectionTest,
  error: WsRpcError,
});

export const WsServersTrustHostKeyRpc = Rpc.make(WS_METHODS.serversTrustHostKey, {
  payload: ServerTrustHostKeyInput,
  success: ServerConnectionTest,
  error: WsRpcError,
});

export const WsServersRefreshStatsRpc = Rpc.make(WS_METHODS.serversRefreshStats, {
  payload: ServerByIdInput,
  success: ServerRefreshStatsResult,
  error: WsRpcError,
});

export const WsServersImportPreviewRpc = Rpc.make(WS_METHODS.serversImportPreview, {
  payload: EmptyServersInput,
  success: ServerImportPreviewResult,
  error: WsRpcError,
});

export const WsServersImportApplyRpc = Rpc.make(WS_METHODS.serversImportApply, {
  payload: ServerImportApplyInput,
  success: ServerImportApplyResult,
  error: WsRpcError,
});

export const WsServersCheckCapabilitiesRpc = Rpc.make(WS_METHODS.serversCheckCapabilities, {
  payload: EmptyServersInput,
  success: ServerCapabilities,
  error: WsRpcError,
});

export const WsServersListLocalKeysRpc = Rpc.make(WS_METHODS.serversListLocalKeys, {
  payload: EmptyServersInput,
  success: ServerListLocalKeysResult,
  error: WsRpcError,
});

export const WsServersResolveCommandRpc = Rpc.make(WS_METHODS.serversResolveCommand, {
  payload: ServerResolveCommandInput,
  success: ServerCommandRecord,
  error: WsRpcError,
});

export const WsServersListCommandsRpc = Rpc.make(WS_METHODS.serversListCommands, {
  payload: ServerListCommandsInput,
  success: ServerListCommandsResult,
  error: WsRpcError,
});

export const WsSubscribeServerEventsRpc = Rpc.make(WS_METHODS.subscribeServerEvents, {
  payload: EmptyServersInput,
  success: ServerCommandStreamEvent,
  error: WsRpcError,
  stream: true,
});

export const WsBotsListRpc = Rpc.make(WS_METHODS.botsList, {
  payload: Schema.Struct({}),
  success: BotListResult,
  error: WsRpcError,
});
export const WsBotsCreateRpc = Rpc.make(WS_METHODS.botsCreate, {
  payload: BotCreateInput,
  success: Bot,
  error: WsRpcError,
});
export const WsBotsUpdateRpc = Rpc.make(WS_METHODS.botsUpdate, {
  payload: BotUpdateInput,
  success: Bot,
  error: WsRpcError,
});
export const WsBotsDeleteRpc = Rpc.make(WS_METHODS.botsDelete, {
  payload: BotRef,
  success: BotDeleteResult,
  error: WsRpcError,
});
export const WsBotsReadHomeRpc = Rpc.make(WS_METHODS.botsReadHome, {
  payload: BotRef,
  success: BotHome,
  error: WsRpcError,
});
export const WsBotsWriteMemoryRpc = Rpc.make(WS_METHODS.botsWriteMemory, {
  payload: BotWriteMemoryInput,
  success: BotHome,
  error: WsRpcError,
});
export const WsBotsMemoryHistoryRpc = Rpc.make(WS_METHODS.botsMemoryHistory, {
  payload: BotRef,
  success: BotMemoryHistoryResult,
  error: WsRpcError,
});
export const WsBotsRestoreMemoryRpc = Rpc.make(WS_METHODS.botsRestoreMemory, {
  payload: BotRestoreMemoryInput,
  success: BotHome,
  error: WsRpcError,
});
export const WsBotsListOutputsRpc = Rpc.make(WS_METHODS.botsListOutputs, {
  payload: BotRef,
  success: BotOutputsResult,
  error: WsRpcError,
});
export const WsBotsExportRpc = Rpc.make(WS_METHODS.botsExport, {
  payload: BotRef,
  success: BotExportResult,
  error: WsRpcError,
});
export const WsBotsPreviewImportRpc = Rpc.make(WS_METHODS.botsPreviewImport, {
  payload: BotPreviewImportInput,
  success: BotImportPreviewResult,
  error: WsRpcError,
});
export const WsBotsFetchCatalogRpc = Rpc.make(WS_METHODS.botsFetchCatalog, {
  payload: Schema.Struct({}),
  success: BotCatalog,
  error: WsRpcError,
});
export const WsHistorySyncPastChatsRpc = Rpc.make(WS_METHODS.historySyncPastChats, {
  payload: Schema.Struct({}),
  success: PastChatsSyncResult,
  error: WsRpcError,
});
export const WsBotsApprovalsListRpc = Rpc.make(WS_METHODS.botsApprovalsList, {
  payload: Schema.Struct({}),
  success: BotApprovalsListResult,
  error: WsRpcError,
});
export const WsBotsApprovalsResolveRpc = Rpc.make(WS_METHODS.botsApprovalsResolve, {
  payload: BotApprovalResolveInput,
  success: BotApproval,
  error: WsRpcError,
});
export const WsBotsProfileGetRpc = Rpc.make(WS_METHODS.botsProfileGet, {
  payload: Schema.Struct({}),
  success: BusinessProfile,
  error: WsRpcError,
});
export const WsBotsProfileSetRpc = Rpc.make(WS_METHODS.botsProfileSet, {
  payload: BusinessProfile,
  success: BusinessProfile,
  error: WsRpcError,
});
export const WsBotsListPresetsRpc = Rpc.make(WS_METHODS.botsListPresets, {
  payload: Schema.Struct({}),
  success: BotPresetsListResult,
  error: WsRpcError,
});
export const WsBotsCreateFromPresetRpc = Rpc.make(WS_METHODS.botsCreateFromPreset, {
  payload: BotCreateFromPresetInput,
  success: BotCreateFromPresetResult,
  error: WsRpcError,
});
export const WsGroupsListRpc = Rpc.make(WS_METHODS.groupsList, {
  payload: Schema.Struct({}),
  success: GroupListResult,
  error: WsRpcError,
});
export const WsGroupsCreateRpc = Rpc.make(WS_METHODS.groupsCreate, {
  payload: GroupCreateInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsUpdateRpc = Rpc.make(WS_METHODS.groupsUpdate, {
  payload: GroupUpdateInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsDeleteRpc = Rpc.make(WS_METHODS.groupsDelete, {
  payload: GroupRef,
  success: GroupDeleteResult,
  error: WsRpcError,
});
export const WsGroupsAddMemberRpc = Rpc.make(WS_METHODS.groupsAddMember, {
  payload: GroupAddMemberInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsUpdateMemberRpc = Rpc.make(WS_METHODS.groupsUpdateMember, {
  payload: GroupUpdateMemberInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsRemoveMemberRpc = Rpc.make(WS_METHODS.groupsRemoveMember, {
  payload: GroupMemberRef,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsStopMemberRpc = Rpc.make(WS_METHODS.groupsStopMember, {
  payload: GroupMemberRef,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsGroupsResolvePauseRpc = Rpc.make(WS_METHODS.groupsResolvePause, {
  payload: GroupResolvePauseInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsGroupsResetMemberRpc = Rpc.make(WS_METHODS.groupsResetMember, {
  payload: GroupMemberRef,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsUndoRoundRpc = Rpc.make(WS_METHODS.groupsUndoRound, {
  payload: GroupUndoRoundInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsGroupsReactRpc = Rpc.make(WS_METHODS.groupsReact, {
  payload: GroupReactInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsGroupsMissionPlanRpc = Rpc.make(WS_METHODS.groupsMissionPlan, {
  payload: GroupMissionPlanInput,
  success: GroupMission,
  error: WsRpcError,
});
export const WsGroupsMissionStartRpc = Rpc.make(WS_METHODS.groupsMissionStart, {
  payload: GroupMissionStartInput,
  success: GroupMission,
  error: WsRpcError,
});
export const WsGroupsMissionStopRpc = Rpc.make(WS_METHODS.groupsMissionStop, {
  payload: GroupMissionRef,
  success: GroupMission,
  error: WsRpcError,
});
export const WsGroupsMissionRemoveStepRpc = Rpc.make(WS_METHODS.groupsMissionRemoveStep, {
  payload: GroupMissionRemoveStepInput,
  success: GroupMission,
  error: WsRpcError,
});
export const WsGroupsInviteGuestRpc = Rpc.make(WS_METHODS.groupsInviteGuest, {
  payload: GroupInviteGuestInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsUpdateGuestRpc = Rpc.make(WS_METHODS.groupsUpdateGuest, {
  payload: GroupUpdateGuestInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsRemoveGuestRpc = Rpc.make(WS_METHODS.groupsRemoveGuest, {
  payload: GroupGuestRef,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsGuestAgentJoinRpc = Rpc.make(WS_METHODS.groupsGuestAgentJoin, {
  payload: GroupGuestAgentJoinInput,
  success: Group,
  error: WsRpcError,
});
export const WsGroupsGuestAgentReplyRpc = Rpc.make(WS_METHODS.groupsGuestAgentReply, {
  payload: GroupGuestAgentReplyInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsGroupsGuestAgentDraftRpc = Rpc.make(WS_METHODS.groupsGuestAgentDraft, {
  payload: GroupGuestAgentDraftInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsSubscribeGuestAgentTurnsRpc = Rpc.make(WS_METHODS.subscribeGuestAgentTurns, {
  payload: GroupGuestRef,
  success: GroupGuestAgentTurnEvent,
  error: WsRpcError,
  stream: true,
});
export const WsGroupsLentAgentOpenRpc = Rpc.make(WS_METHODS.groupsLentAgentOpen, {
  payload: LentAgentRef,
  success: LentAgentSession,
  error: WsRpcError,
});
export const WsGroupsLentAgentCloseRpc = Rpc.make(WS_METHODS.groupsLentAgentClose, {
  payload: LentAgentRef,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsSubscribeLentAgentAskRpc = Rpc.make(WS_METHODS.subscribeLentAgentAsk, {
  payload: LentAgentAskInput,
  success: LentAgentAskEvent,
  error: WsRpcError,
  stream: true,
});
export const WsSubscribeGroupEventsRpc = Rpc.make(WS_METHODS.subscribeGroupEvents, {
  payload: Schema.Struct({}),
  success: GroupEvent,
  error: WsRpcError,
  stream: true,
});

export const WsAutomationListRpc = Rpc.make(WS_METHODS.automationList, {
  payload: AutomationListInput,
  success: AutomationListResult,
  error: WsRpcError,
});

export const WsAutomationCreateRpc = Rpc.make(WS_METHODS.automationCreate, {
  payload: AutomationCreateInput,
  success: AutomationDefinition,
  error: WsRpcError,
});

export const WsAutomationUpdateRpc = Rpc.make(WS_METHODS.automationUpdate, {
  payload: AutomationUpdateInput,
  success: AutomationDefinition,
  error: WsRpcError,
});

export const WsAutomationDeleteRpc = Rpc.make(WS_METHODS.automationDelete, {
  payload: AutomationDeleteInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsAutomationRunNowRpc = Rpc.make(WS_METHODS.automationRunNow, {
  payload: AutomationRunNowInput,
  success: AutomationRunNowResult,
  error: WsRpcError,
});

export const WsAutomationCancelRunRpc = Rpc.make(WS_METHODS.automationCancelRun, {
  payload: AutomationCancelRunInput,
  success: AutomationCancelRunResult,
  error: WsRpcError,
});

export const WsAutomationMarkRunReadRpc = Rpc.make(WS_METHODS.automationMarkRunRead, {
  payload: AutomationMarkRunReadInput,
  success: AutomationRunActionResult,
  error: WsRpcError,
});

export const WsAutomationArchiveRunRpc = Rpc.make(WS_METHODS.automationArchiveRun, {
  payload: AutomationArchiveRunInput,
  success: AutomationRunActionResult,
  error: WsRpcError,
});

export const WsAutomationWebhookEnableRpc = Rpc.make(WS_METHODS.automationWebhookEnable, {
  payload: AutomationWebhookEnableInput,
  success: AutomationWebhookEnableResult,
  error: WsRpcError,
});

export const WsAutomationWebhookDisableRpc = Rpc.make(WS_METHODS.automationWebhookDisable, {
  payload: AutomationWebhookDisableInput,
  success: Schema.Void,
  error: WsRpcError,
});

export const WsAutomationWebhookStatusRpc = Rpc.make(WS_METHODS.automationWebhookStatus, {
  payload: AutomationWebhookStatusInput,
  success: AutomationWebhookStatus,
  error: WsRpcError,
});

export const WsSubscribeAutomationEventsRpc = Rpc.make(WS_METHODS.subscribeAutomationEvents, {
  payload: Schema.Struct({}),
  success: AutomationStreamEvent,
  error: WsRpcError,
  stream: true,
});

// ── Computer control ────────────────────────────────────────────────
// Two callers, two gates. The agent reaches these methods through the MCP
// gateway only, gated on the session's `computer:control` capability lease;
// the human pane reaches them through its own authenticated WebSocket with no
// turn attached and no gateway in between. The group is kept separate so both
// admission rules stay visible next to the contract they guard.

export const WsComputerGetStatusRpc = Rpc.make(COMPUTER_WS_METHODS.getStatus, {
  payload: ComputerGetStatusInput,
  success: ComputerStatusResult,
  error: WsRpcError,
});

export const WsComputerGetAuditHistoryRpc = Rpc.make(COMPUTER_WS_METHODS.getAuditHistory, {
  payload: ComputerGetAuditHistoryInput,
  success: ComputerGetAuditHistoryResult,
  error: WsRpcError,
});

export const WsComputerProvisionRpc = Rpc.make(COMPUTER_WS_METHODS.provision, {
  payload: ComputerProvisionInput,
  success: ComputerProvisionResult,
  error: WsRpcError,
});

export const WsComputerListWindowsRpc = Rpc.make(COMPUTER_WS_METHODS.listWindows, {
  payload: ComputerListWindowsInput,
  success: ComputerListWindowsResult,
  error: WsRpcError,
});

export const WsComputerGetStateRpc = Rpc.make(COMPUTER_WS_METHODS.getState, {
  payload: ComputerGetStateInput,
  success: ComputerState,
  error: WsRpcError,
});

export const WsComputerGetScreenSizeRpc = Rpc.make(COMPUTER_WS_METHODS.getScreenSize, {
  payload: ComputerGetScreenSizeInput,
  success: ComputerGetScreenSizeResult,
  error: WsRpcError,
});

export const WsComputerLaunchAppRpc = Rpc.make(COMPUTER_WS_METHODS.launchApp, {
  payload: ComputerLaunchAppInput,
  success: ComputerLaunchAppResult,
  error: WsRpcError,
});

export const WsComputerClickRpc = Rpc.make(COMPUTER_WS_METHODS.click, {
  payload: ComputerClickInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerDoubleClickRpc = Rpc.make(COMPUTER_WS_METHODS.doubleClick, {
  payload: ComputerDoubleClickInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerRightClickRpc = Rpc.make(COMPUTER_WS_METHODS.rightClick, {
  payload: ComputerRightClickInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerMoveCursorRpc = Rpc.make(COMPUTER_WS_METHODS.moveCursor, {
  payload: ComputerMoveCursorInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerDragRpc = Rpc.make(COMPUTER_WS_METHODS.drag, {
  payload: ComputerDragInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerScrollRpc = Rpc.make(COMPUTER_WS_METHODS.scroll, {
  payload: ComputerScrollInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerTypeTextRpc = Rpc.make(COMPUTER_WS_METHODS.typeText, {
  payload: ComputerTypeTextInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerPressKeyRpc = Rpc.make(COMPUTER_WS_METHODS.pressKey, {
  payload: ComputerPressKeyInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerHotkeyRpc = Rpc.make(COMPUTER_WS_METHODS.hotkey, {
  payload: ComputerHotkeyInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerSetValueRpc = Rpc.make(COMPUTER_WS_METHODS.setValue, {
  payload: ComputerSetValueInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerPerformActionRpc = Rpc.make(COMPUTER_WS_METHODS.performAction, {
  payload: ComputerPerformActionInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerSelectTextRpc = Rpc.make(COMPUTER_WS_METHODS.selectText, {
  payload: ComputerSelectTextInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerSetControlEnabledRpc = Rpc.make(COMPUTER_WS_METHODS.setControlEnabled, {
  payload: ComputerSetControlEnabledInput,
  success: ComputerControlEnabledResult,
  error: WsRpcError,
});

export const WsComputerGetThreadStateRpc = Rpc.make(COMPUTER_WS_METHODS.getThreadState, {
  payload: ComputerThreadInput,
  success: ThreadComputerState,
  error: WsRpcError,
});

export const WsComputerInputClickRpc = Rpc.make(COMPUTER_WS_METHODS.inputClick, {
  payload: ComputerInputClickInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerInputScrollRpc = Rpc.make(COMPUTER_WS_METHODS.inputScroll, {
  payload: ComputerInputScrollInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsComputerInputKeyRpc = Rpc.make(COMPUTER_WS_METHODS.inputKey, {
  payload: ComputerInputKeyInput,
  success: ComputerActionResult,
  error: WsRpcError,
});

export const WsSubscribeComputerEventsRpc = Rpc.make(COMPUTER_WS_METHODS.subscribeEvents, {
  payload: Schema.Struct({}),
  success: ComputerEvent,
  error: WsRpcError,
  stream: true,
});

/** Platform-neutral computer control and perception surface. */
export const WsComputerRpcGroup = RpcGroup.make(
  WsComputerGetStatusRpc,
  WsComputerGetAuditHistoryRpc,
  WsComputerProvisionRpc,
  WsComputerListWindowsRpc,
  WsComputerGetStateRpc,
  WsComputerGetScreenSizeRpc,
  WsComputerLaunchAppRpc,
  WsComputerClickRpc,
  WsComputerDoubleClickRpc,
  WsComputerRightClickRpc,
  WsComputerMoveCursorRpc,
  WsComputerDragRpc,
  WsComputerScrollRpc,
  WsComputerTypeTextRpc,
  WsComputerPressKeyRpc,
  WsComputerHotkeyRpc,
  WsComputerSetValueRpc,
  WsComputerPerformActionRpc,
  WsComputerSelectTextRpc,
  WsComputerGetThreadStateRpc,
  WsComputerSetControlEnabledRpc,
  WsComputerInputClickRpc,
  WsComputerInputScrollRpc,
  WsComputerInputKeyRpc,
  WsSubscribeComputerEventsRpc,
);
const WsCoreRpcGroup = RpcGroup.make(
  WsComputerGetStatusRpc,
  WsComputerGetAuditHistoryRpc,
  WsComputerProvisionRpc,
  WsComputerListWindowsRpc,
  WsComputerGetStateRpc,
  WsComputerGetScreenSizeRpc,
  WsComputerLaunchAppRpc,
  WsComputerClickRpc,
  WsComputerDoubleClickRpc,
  WsComputerRightClickRpc,
  WsComputerMoveCursorRpc,
  WsComputerDragRpc,
  WsComputerScrollRpc,
  WsComputerTypeTextRpc,
  WsComputerPressKeyRpc,
  WsComputerHotkeyRpc,
  WsComputerSetValueRpc,
  WsComputerPerformActionRpc,
  WsComputerSelectTextRpc,
  WsComputerSetControlEnabledRpc,
  WsComputerGetThreadStateRpc,
  WsComputerInputClickRpc,
  WsComputerInputScrollRpc,
  WsComputerInputKeyRpc,
  WsSubscribeComputerEventsRpc,
  WsOrchestrationDispatchCommandRpc,
  WsOrchestrationImportThreadRpc,
  WsOrchestrationGetSnapshotRpc,
  WsOrchestrationGetShellSnapshotRpc,
  WsOrchestrationRepairStateRpc,
  WsOrchestrationGetTurnDiffRpc,
  WsOrchestrationGetMessagePageRpc,
  WsOrchestrationGetFullThreadDiffRpc,
  WsOrchestrationReplayEventsRpc,
  WsOrchestrationSubscribeShellRpc,
  WsOrchestrationUnsubscribeShellRpc,
  WsOrchestrationSubscribeThreadRpc,
  WsOrchestrationUnsubscribeThreadRpc,
  WsOrchestrationSubscribeDomainEventsRpc,
  WsProjectsDiscoverScriptsRpc,
  WsProjectsListDirectoriesRpc,
  WsProjectsSearchEntriesRpc,
  WsProjectsSearchLocalEntriesRpc,
  WsProjectsReadFileRpc,
  WsProjectsCreateLocalFilePreviewGrantRpc,
  WsProjectsWriteFileRpc,
  WsProjectsRunDevServerRpc,
  WsProjectsStopDevServerRpc,
  WsProjectsListDevServersRpc,
  WsSubscribeProjectDevServerEventsRpc,
  WsStudioListThreadOutputsRpc,
  WsWorkDocumentIntelligenceStatusRpc,
  WsWorkDocumentIntelligenceInstallRpc,
  WsWorkDocumentIntelligenceRepairRpc,
  WsWorkDocumentIntelligenceUninstallRpc,
  WsWorkListPreparedDocumentsRpc,
  WsWorkPreviewDocumentRpc,
  WsWorkResolveArtifactPathRpc,
  WsWorkDocumentRendererStatusRpc,
  WsWorkDocumentRendererInstallRpc,
  WsWorkDocumentRendererRepairRpc,
  WsWorkDocumentRendererUninstallRpc,
  WsWorkRequestDocumentRenderRpc,
  WsWorkGetDocumentRenderRpc,
  WsWorkCancelDocumentRenderRpc,
  WsSubscribeWorkDocumentRenderEventsRpc,
  WsSubscribeLocalModelEventsRpc,
  WsProjectMemoryListRpc,
  WsProjectMemorySaveRpc,
  WsProjectMemoryRenameRpc,
  WsProjectMemoryDeleteRpc,
  WsAiDetectorGetStateRpc,
  WsAiDetectorInstallModelRpc,
  WsAiDetectorCancelInstallRpc,
  WsAiDetectorRemoveModelRpc,
  WsAiDetectorClearCacheRpc,
  WsSubscribeAiDetectorEventsRpc,
  WsDictationGetStatusRpc,
  WsDictationTranscribeRpc,
  WsDictationInstallRpc,
  WsDictationCancelInstallRpc,
  WsDictationRemoveModelRpc,
  WsSubscribeDictationEventsRpc,
  WsFilesystemBrowseRpc,
  WsShellOpenInEditorRpc,
  WsGitGithubRepositoryRpc,
  WsGitStatusRpc,
  WsGitReadWorkingTreeDiffRpc,
  WsGitSummarizeDiffRpc,
  WsGitPullRpc,
  WsGitRunStackedActionRpc,
  WsGitResolvePullRequestRpc,
  WsGitPullRequestSnapshotRpc,
  WsGitMergePullRequestRpc,
  WsGitDeletePullRequestBranchRpc,
  WsGitPreparePullRequestThreadRpc,
  WsGitListBranchesRpc,
  WsGitCreateWorktreeRpc,
  WsGitCreateDetachedWorktreeRpc,
  WsGitRemoveWorktreeRpc,
  WsGitCreateBranchRpc,
  WsGitCheckoutRpc,
  WsGitStashAndCheckoutRpc,
  WsGitStashDropRpc,
  WsGitStashInfoRpc,
  WsGitRemoveIndexLockRpc,
  WsGitInitRpc,
  WsGitStageFilesRpc,
  WsGitUnstageFilesRpc,
  WsGitHandoffThreadRpc,
  WsTerminalListRpc,
  WsTerminalOpenRpc,
  WsTerminalWriteRpc,
  WsTerminalAckOutputRpc,
  WsTerminalResizeRpc,
  WsTerminalClearRpc,
  WsTerminalRestartRpc,
  WsTerminalCloseRpc,
  WsSubscribeTerminalEventsRpc,
  WsSubscribeGitActionProgressRpc,
  WsServerGetConfigRpc,
  WsServerGetEnvironmentRpc,
  WsServerGetSettingsRpc,
  WsServerUpdateSettingsRpc,
  WsServerRefreshProvidersRpc,
  WsServerUpdateProviderRpc,
  WsServerListWorktreesRpc,
  WsServerListLocalServersRpc,
  WsServerStopLocalServerRpc,
  WsServerGetProviderUsageSnapshotRpc,
  WsServerListProviderUsageRpc,
  WsStatsGetProfileStatsRpc,
  WsStatsGetProfileTokenStatsRpc,
  WsStatsGetRecentStartupsRpc,
  WsServerGetDiagnosticsRpc,
  WsServerTranscribeVoiceRpc,
  WsServerGenerateThreadRecapRpc,
  WsServerGenerateNextMessageSuggestionRpc,
  WsServerGenerateAutomationIntentRpc,
  WsServerUpsertKeybindingRpc,
  WsSubscribeServerLifecycleRpc,
  WsSubscribeServerConfigRpc,
  WsSubscribeServerProviderStatusesRpc,
  WsSubscribeServerSettingsRpc,
  WsProviderGetComposerCapabilitiesRpc,
  WsProviderCompactThreadRpc,
  WsProviderListCommandsRpc,
  WsProviderPrewarmSessionRpc,
  WsProviderListSkillsRpc,
  WsProviderListSkillsCatalogRpc,
  WsProviderListPluginsRpc,
  WsProviderReadPluginRpc,
  WsProviderListModelsRpc,
  WsOpenCodeListModelProvidersRpc,

  WsProviderListAgentsRpc,
);

// The core group's inferred type is at the size tsc can still write into a declaration
// (TS7056), so the plugin, local-model, and coding-plan calls go in their own groups and the export is
// annotated by group.
const WsPluginSourcesRpcGroup = RpcGroup.make(
  WsPluginsGetSnapshotRpc,
  WsPluginsInstallRpc,
  WsPluginsUninstallRpc,
  WsPluginsSetEnabledRpc,
  WsPluginsConnectAppRpc,
  WsPluginsDisconnectAppRpc,
  WsPluginsAddCustomServerRpc,
  WsPluginsCreateSkillRpc,
  WsPluginsSaveAppTokenRpc,
  WsPluginsImportManifestRpc,
  WsPluginsAddMarketplaceRpc,
  WsPluginsRefreshMarketplaceRpc,
  WsPluginsRemoveMarketplaceRpc,
);
const WsModelAccessRpcGroup = RpcGroup.make(
  WsLocalModelsGetSnapshotRpc,
  WsLocalModelsRefreshRpc,
  WsLocalModelsStartRuntimeRpc,
  WsLocalModelsInstallModelRpc,
  WsLocalModelsCancelInstallRpc,
  WsLocalModelsStartSetupRpc,
  WsLocalModelsRetrySetupRpc,
  WsLocalModelsCancelSetupRpc,
  WsLocalModelsRerunCapabilityCheckRpc,
  WsLocalModelsRemoveModelRpc,
  WsLocalModelsRemoveLegacyRuntimeRpc,
  WsCodingPlansListRpc,
  WsCodingPlansConnectRpc,
  WsCodingPlansDisconnectRpc,
  WsCodingPlansImportFromOpenCodeRpc,
);
// Bots calls have their own group for the same reason.
const WsBotsRpcGroup = RpcGroup.make(
  WsBotsListRpc,
  WsBotsCreateRpc,
  WsBotsUpdateRpc,
  WsBotsDeleteRpc,
  WsBotsReadHomeRpc,
  WsBotsWriteMemoryRpc,
  WsBotsMemoryHistoryRpc,
  WsBotsRestoreMemoryRpc,
  WsBotsListOutputsRpc,
  WsBotsExportRpc,
  WsBotsPreviewImportRpc,
  WsBotsFetchCatalogRpc,
  WsBotsApprovalsListRpc,
  WsHistorySyncPastChatsRpc,
  WsBotsApprovalsResolveRpc,
  WsBotsProfileGetRpc,
  WsBotsProfileSetRpc,
  WsBotsListPresetsRpc,
  WsBotsCreateFromPresetRpc,
);
// Multi agents calls have their own group for the same reason.
const WsGroupsRpcGroup = RpcGroup.make(
  WsGroupsListRpc,
  WsGroupsCreateRpc,
  WsGroupsUpdateRpc,
  WsGroupsDeleteRpc,
  WsGroupsAddMemberRpc,
  WsGroupsUpdateMemberRpc,
  WsGroupsRemoveMemberRpc,
  WsGroupsStopMemberRpc,
  WsGroupsResolvePauseRpc,
  WsGroupsResetMemberRpc,
  WsGroupsUndoRoundRpc,
  WsGroupsReactRpc,
  WsGroupsMissionPlanRpc,
  WsGroupsMissionStartRpc,
  WsGroupsMissionStopRpc,
  WsGroupsMissionRemoveStepRpc,
  WsGroupsInviteGuestRpc,
  WsGroupsUpdateGuestRpc,
  WsGroupsRemoveGuestRpc,
  WsGroupsGuestAgentJoinRpc,
  WsGroupsGuestAgentReplyRpc,
  WsGroupsGuestAgentDraftRpc,
  WsSubscribeGuestAgentTurnsRpc,
  WsGroupsLentAgentOpenRpc,
  WsGroupsLentAgentCloseRpc,
  WsSubscribeLentAgentAskRpc,
  WsSubscribeGroupEventsRpc,
);
export const WsAgentComputerSubscribeRpc = Rpc.make(AGENT_COMPUTER_WS_METHODS.subscribe, {
  payload: AgentComputerSubscribeInput,
  success: AgentComputerEvent,
  error: WsRpcError,
  stream: true,
});
export const WsAgentComputerGetStatusRpc = Rpc.make(AGENT_COMPUTER_WS_METHODS.getStatus, {
  payload: Schema.Struct({}),
  success: AgentComputerStatus,
  error: WsRpcError,
});
export const WsAgentComputerStopRpc = Rpc.make(AGENT_COMPUTER_WS_METHODS.stop, {
  payload: AgentComputerStopInput,
  success: AgentComputerStopResult,
  error: WsRpcError,
});
export const WsAgentComputerThumbnailRpc = Rpc.make(AGENT_COMPUTER_WS_METHODS.thumbnail, {
  payload: AgentComputerThumbnailInput,
  success: AgentComputerThumbnail,
  error: WsRpcError,
});
// The agent-desktop engine's activity feed, status, Stop and preview thumbnail.
const WsAgentComputerRpcGroup = RpcGroup.make(
  WsAgentComputerSubscribeRpc,
  WsAgentComputerGetStatusRpc,
  WsAgentComputerStopRpc,
  WsAgentComputerThumbnailRpc,
);
// Website publishing calls have their own group for the same reason.
const WsSitesRpcGroup = RpcGroup.make(
  WsSitesListRpc,
  WsSitesProjectStatusRpc,
  WsSitesNameAvailableRpc,
  WsSitesPublishRpc,
  WsSitesUnpublishRpc,
);
// Accounts, sign-in and harness tools: split out when new providers pushed the core group
// past TS7056 again.
const WsAccountsRpcGroup = RpcGroup.make(
  WsHarnessListToolsRpc,
  WsHarnessMaintainToolRpc,
  WsHarnessProfileAccountRpc,
  WsHarnessListAccountsRpc,
  WsCloudGetStatusRpc,
  WsCloudStartSignInRpc,
  WsCloudPollSignInRpc,
  WsCloudSignOutRpc,
  WsCloudStartBrowserSignInRpc,
  WsCloudCompleteBrowserSignInRpc,
  WsHarnessStartLoginRpc,
  WsHarnessEndLoginRpc,
  WsHarnessListClaudeCompatibleKeysRpc,
  WsHarnessSetClaudeCompatibleKeyRpc,
);
// Extra Claude Code / Codex subscription accounts (Settings → AI accounts).
const WsCliAccountsRpcGroup = RpcGroup.make(
  WsCliAccountsListRpc,
  WsCliAccountsAddRpc,
  WsCliAccountsRemoveRpc,
  WsCliAccountsSetActiveRpc,
  WsCliAccountsUsageRpc,
);
// The Skills store on the Plugins page.
const WsSkillsStoreRpcGroup = RpcGroup.make(
  WsSkillsStoreSnapshotRpc,
  WsSkillsStoreSearchRpc,
  WsSkillsStorePreviewRpc,
  WsSkillsStoreInstallRpc,
  WsSkillsStoreRemoveRpc,
);
// Servers and automations, split out for the same TS7056 reason.
const WsWorkspaceRpcGroup = RpcGroup.make(
  WsServersListRpc,
  WsServersCreateRpc,
  WsServersUpdateRpc,
  WsServersDeleteRpc,
  WsServersTestConnectionRpc,
  WsServersTrustHostKeyRpc,
  WsServersRefreshStatsRpc,
  WsServersImportPreviewRpc,
  WsServersImportApplyRpc,
  WsServersCheckCapabilitiesRpc,
  WsServersListLocalKeysRpc,
  WsServersResolveCommandRpc,
  WsServersListCommandsRpc,
  WsSubscribeServerEventsRpc,
  WsAutomationListRpc,
  WsAutomationCreateRpc,
  WsAutomationUpdateRpc,
  WsAutomationDeleteRpc,
  WsAutomationRunNowRpc,
  WsAutomationCancelRunRpc,
  WsAutomationMarkRunReadRpc,
  WsAutomationArchiveRunRpc,
  WsAutomationWebhookEnableRpc,
  WsAutomationWebhookDisableRpc,
  WsAutomationWebhookStatusRpc,
  WsSubscribeAutomationEventsRpc,
);

// Remote DJL machines: capabilities, phone pairing, access links, SSH install (machines.ts).
export const WsMachineCapabilitiesRpc = Rpc.make(MACHINE_WS_METHODS.hostCapabilities, {
  payload: MachineEmptyInput,
  success: MachineHostCapabilities,
  error: WsRpcError,
});
export const WsMachinePhonePairingRpc = Rpc.make(MACHINE_WS_METHODS.phonePairing, {
  payload: MachineEmptyInput,
  success: MachinePhonePairing,
  error: WsRpcError,
});
export const WsMachinePhonePairingRefreshRpc = Rpc.make(MACHINE_WS_METHODS.phonePairingRefresh, {
  payload: MachineEmptyInput,
  success: MachinePhonePairing,
  error: WsRpcError,
});
export const WsMachineAccessAddressesRpc = Rpc.make(MACHINE_WS_METHODS.accessAddresses, {
  payload: MachineEmptyInput,
  success: MachineAccessAddressesResult,
  error: WsRpcError,
});
export const WsMachineAccessCreateLinkRpc = Rpc.make(MACHINE_WS_METHODS.accessCreateLink, {
  payload: MachineAccessCreateLinkInput,
  success: MachineAccessLinkCreated,
  error: WsRpcError,
});
export const WsMachineAccessListRpc = Rpc.make(MACHINE_WS_METHODS.accessList, {
  payload: MachineEmptyInput,
  success: MachineAccessListResult,
  error: WsRpcError,
});
export const WsMachineAccessRevokeLinkRpc = Rpc.make(MACHINE_WS_METHODS.accessRevokeLink, {
  payload: MachineAccessByIdInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineAccessRevokeDeviceRpc = Rpc.make(MACHINE_WS_METHODS.accessRevokeDevice, {
  payload: MachineAccessByIdInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshInspectRpc = Rpc.make(MACHINE_WS_METHODS.sshInspect, {
  payload: MachineSshByServerInput,
  success: MachineSshInspectResult,
  error: WsRpcError,
});
export const WsMachineSshInstallRpc = Rpc.make(MACHINE_WS_METHODS.sshInstall, {
  payload: MachineSshByServerInput,
  success: MachineSshInstallResult,
  error: WsRpcError,
});
export const WsMachineSshConnectRpc = Rpc.make(MACHINE_WS_METHODS.sshConnect, {
  payload: MachineSshByServerInput,
  success: MachineSshConnectResult,
  error: WsRpcError,
});
export const WsMachineSshDisconnectRpc = Rpc.make(MACHINE_WS_METHODS.sshDisconnect, {
  payload: MachineSshByServerInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshStopRpc = Rpc.make(MACHINE_WS_METHODS.sshStop, {
  payload: MachineSshByServerInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshLogsRpc = Rpc.make(MACHINE_WS_METHODS.sshLogs, {
  payload: MachineSshByServerInput,
  success: MachineSshLogsResult,
  error: WsRpcError,
});
export const WsMachineSshUninstallRpc = Rpc.make(MACHINE_WS_METHODS.sshUninstall, {
  payload: MachineSshByServerInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshToolsRpc = Rpc.make(MACHINE_WS_METHODS.sshTools, {
  payload: MachineSshByServerInput,
  success: MachineSshToolsResult,
  error: WsRpcError,
});
export const WsMachineSshToolsInstallRpc = Rpc.make(MACHINE_WS_METHODS.sshToolsInstall, {
  payload: MachineSshToolsInstallInput,
  success: MachineSshToolsResult,
  error: WsRpcError,
});
export const WsMachineSshDesktopInspectRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopInspect, {
  payload: MachineSshByServerInput,
  success: MachineSshDesktopInspectResult,
  error: WsRpcError,
});
export const WsMachineSshDesktopInstallRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopInstall, {
  payload: MachineSshDesktopSudoInput,
  success: MachineSshDesktopInspectResult,
  error: WsRpcError,
});
export const WsMachineSshDesktopStartRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopStart, {
  payload: MachineSshByServerInput,
  success: MachineSshDesktopStartResult,
  error: WsRpcError,
});
export const WsMachineSshDesktopLockRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopLock, {
  payload: MachineSshByServerInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshDesktopStopRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopStop, {
  payload: MachineSshByServerInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshDesktopRemoveRpc = Rpc.make(MACHINE_WS_METHODS.sshDesktopRemove, {
  payload: MachineSshDesktopSudoInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshJobsRpc = Rpc.make(MACHINE_WS_METHODS.sshJobs, {
  payload: Schema.Struct({}),
  success: MachineSshJobsResult,
  error: WsRpcError,
});
export const WsMachineSshJobAckRpc = Rpc.make(MACHINE_WS_METHODS.sshJobAck, {
  payload: MachineSshJobAckInput,
  success: Schema.Void,
  error: WsRpcError,
});
export const WsMachineSshPhonePairingsRpc = Rpc.make(MACHINE_WS_METHODS.sshPhonePairings, {
  payload: Schema.Struct({}),
  success: MachineSshPhonePairingsResult,
  error: WsRpcError,
});
export const WsVoiceGetStatusRpc = Rpc.make(WS_METHODS.voiceGetStatus, {
  payload: Schema.Struct({}),
  success: VoiceStatus,
  error: WsRpcError,
});
export const WsVoiceConnectKeyRpc = Rpc.make(WS_METHODS.voiceConnectKey, {
  payload: VoiceConnectKeyInput,
  success: VoiceKeyStatus,
  error: WsRpcError,
});
export const WsVoiceRemoveKeyRpc = Rpc.make(WS_METHODS.voiceRemoveKey, {
  payload: VoiceKeyInput,
  success: VoiceKeyStatus,
  error: WsRpcError,
});
export const WsVoiceListVoicesRpc = Rpc.make(WS_METHODS.voiceListVoices, {
  payload: VoiceProviderInput,
  success: VoiceListResult,
  error: WsRpcError,
});
export const WsVoicePreviewRpc = Rpc.make(WS_METHODS.voicePreview, {
  payload: VoicePreviewInput,
  success: VoicePreviewResult,
  error: WsRpcError,
});
export const WsVoiceTryItRpc = Rpc.make(WS_METHODS.voiceTryIt, {
  payload: Schema.Struct({}),
  success: VoiceTryItResult,
  error: WsRpcError,
});
export const WsVoiceBrainModelsRpc = Rpc.make(WS_METHODS.voiceBrainModels, {
  payload: VoiceBrainModelsInput,
  success: VoiceBrainModelsResult,
  error: WsRpcError,
});
export const WsVoiceTurnRpc = Rpc.make(WS_METHODS.voiceTurn, {
  payload: VoiceTurnInput,
  success: VoiceTurnResult,
  error: WsRpcError,
});
export const WsVoiceTurnStreamRpc = Rpc.make(WS_METHODS.voiceTurnStream, {
  payload: VoiceTurnInput,
  success: VoiceTurnEvent,
  error: WsRpcError,
  stream: true,
});
export const WsVoiceHearRpc = Rpc.make(WS_METHODS.voiceHear, {
  payload: VoiceHearInput,
  success: Schema.Struct({}),
  error: WsRpcError,
});
export const WsVoiceEndCallRpc = Rpc.make(WS_METHODS.voiceEndCall, {
  payload: VoiceEndCallInput,
  success: Schema.Struct({}),
  error: WsRpcError,
});
export const WsVoiceClaudeCallRpc = Rpc.make(WS_METHODS.voiceClaudeCall, {
  payload: ClaudeCallInput,
  success: ClaudeCallEvent,
  error: WsRpcError,
  stream: true,
});
export const WsVoiceClaudeCallControlRpc = Rpc.make(WS_METHODS.voiceClaudeCallControl, {
  payload: ClaudeCallControlInput,
  success: Schema.Struct({}),
  error: WsRpcError,
});
// Own group for the same TS7056 reason as the others.
const WsVoiceRpcGroup = RpcGroup.make(
  WsVoiceGetStatusRpc,
  WsVoiceConnectKeyRpc,
  WsVoiceRemoveKeyRpc,
  WsVoiceListVoicesRpc,
  WsVoicePreviewRpc,
  WsVoiceTryItRpc,
  WsVoiceBrainModelsRpc,
  WsVoiceTurnRpc,
  WsVoiceTurnStreamRpc,
  WsVoiceHearRpc,
  WsVoiceEndCallRpc,
  WsVoiceClaudeCallRpc,
  WsVoiceClaudeCallControlRpc,
);
// Own group for the same TS7056 reason as the others.
const WsMachinesRpcGroup = RpcGroup.make(
  WsMachineCapabilitiesRpc,
  WsMachinePhonePairingRpc,
  WsMachinePhonePairingRefreshRpc,
  WsMachineAccessAddressesRpc,
  WsMachineAccessCreateLinkRpc,
  WsMachineAccessListRpc,
  WsMachineAccessRevokeLinkRpc,
  WsMachineAccessRevokeDeviceRpc,
  WsMachineSshInspectRpc,
  WsMachineSshInstallRpc,
  WsMachineSshConnectRpc,
  WsMachineSshDisconnectRpc,
  WsMachineSshStopRpc,
  WsMachineSshLogsRpc,
  WsMachineSshToolsRpc,
  WsMachineSshToolsInstallRpc,
  WsMachineSshDesktopInspectRpc,
  WsMachineSshDesktopInstallRpc,
  WsMachineSshDesktopStartRpc,
  WsMachineSshDesktopLockRpc,
  WsMachineSshDesktopStopRpc,
  WsMachineSshDesktopRemoveRpc,
  WsMachineSshUninstallRpc,
  WsMachineSshJobsRpc,
  WsMachineSshJobAckRpc,
  WsMachineSshPhonePairingsRpc,
);
export const WsRpcGroup: RpcGroup.RpcGroup<
  | RpcGroup.Rpcs<typeof WsCoreRpcGroup>
  | RpcGroup.Rpcs<typeof WsPluginSourcesRpcGroup>
  | RpcGroup.Rpcs<typeof WsModelAccessRpcGroup>
  | RpcGroup.Rpcs<typeof WsGroupsRpcGroup>
  | RpcGroup.Rpcs<typeof WsBotsRpcGroup>
  | RpcGroup.Rpcs<typeof WsSitesRpcGroup>
  | RpcGroup.Rpcs<typeof WsAccountsRpcGroup>
  | RpcGroup.Rpcs<typeof WsCliAccountsRpcGroup>
  | RpcGroup.Rpcs<typeof WsSkillsStoreRpcGroup>
  | RpcGroup.Rpcs<typeof WsWorkspaceRpcGroup>
  | RpcGroup.Rpcs<typeof WsAgentComputerRpcGroup>
  | RpcGroup.Rpcs<typeof WsMachinesRpcGroup>
  | RpcGroup.Rpcs<typeof WsVoiceRpcGroup>
> = WsCoreRpcGroup.merge(
  WsPluginSourcesRpcGroup,
  WsModelAccessRpcGroup,
  WsGroupsRpcGroup,
  WsBotsRpcGroup,
  WsSitesRpcGroup,
  WsAccountsRpcGroup,
  WsCliAccountsRpcGroup,
  WsSkillsStoreRpcGroup,
  WsWorkspaceRpcGroup,
  WsAgentComputerRpcGroup,
  WsMachinesRpcGroup,
  WsVoiceRpcGroup,
);
