import { COMPUTER_WS_CHANNELS, ComputerEvent } from "./computer";
import { Schema, Struct } from "effect";
import {
  HarnessProfileAccountInput,
  HarnessLoginInput,
  HarnessEndLoginInput,
  ClaudeCompatibleSetKeyInput,
  HarnessMaintainToolInput,
} from "./harnessAccounts";
import { CloudBrowserSignInCompleteInput, CloudEmptyInput, CloudSignInPollInput } from "./cloud";
import { CodingPlanConnectInput, CodingPlanIdInput } from "./codingPlans";
import {
  VoiceBrainModelsInput,
  VoiceConnectKeyInput,
  VoiceEndCallInput,
  VoiceKeyInput,
  VoicePreviewInput,
  VoiceProviderInput,
  VoiceHearInput,
  VoiceTurnInput,
} from "./voice";
import { SitesNameInput, SitesPublishInput, SitesThreadInput, SitesUnpublishInput } from "./sites";
import {
  CliAccountAddInput,
  CliAccountRemoveInput,
  CliAccountSetActiveInput,
  CliAccountsUsageInput,
} from "./cliAccounts";
import {
  SkillsStorePreviewInput,
  SkillsStoreSearchInput,
  SkillsStoreSkillInput,
} from "./skillsStore";
import { NonNegativeInt, ProjectId, ThreadId, TrimmedNonEmptyString } from "./baseSchemas";

import {
  AutomationCancelRunInput,
  AutomationArchiveRunInput,
  AutomationCreateInput,
  AutomationDeleteInput,
  AutomationListInput,
  AutomationMarkRunReadInput,
  AutomationRunNowInput,
  AutomationStreamEvent,
  AutomationUpdateInput,
  AutomationWebhookDisableInput,
  AutomationWebhookEnableInput,
  AutomationWebhookStatusInput,
} from "./automation";
import {
  EmptyServersInput,
  ServerByIdInput,
  ServerCreateInput,
  ServerDeleteInput,
  ServerImportApplyInput,
  ServerListCommandsInput,
  ServerResolveCommandInput,
  ServerCommandStreamEvent,
  ServerTrustHostKeyInput,
  ServerUpdateInput,
} from "./servers";
import {
  GroupAddMemberInput,
  GroupCreateInput,
  GroupEvent,
  GroupMemberRef,
  GroupRef,
  GroupResolvePauseInput,
  GroupUndoRoundInput,
  GroupMissionPlanInput,
  GroupMissionRef,
  GroupGuestRef,
  GroupGuestAgentDraftInput,
  GroupGuestAgentJoinInput,
  GroupGuestAgentReplyInput,
  GroupInviteGuestInput,
  LentAgentAskInput,
  LentAgentRef,
  GroupMissionRemoveStepInput,
  GroupUpdateGuestInput,
  GroupMissionStartInput,
  GroupReactInput,
  GroupUpdateInput,
  GroupUpdateMemberInput,
} from "./groups";
import {
  BotApprovalResolveInput,
  BotCreateFromPresetInput,
  BotCreateInput,
  BusinessProfile,
  BotPreviewImportInput,
  BotRef,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BotWriteMemoryInput,
} from "./bots";
import {
  ClientOrchestrationCommand,
  OrchestrationEvent,
  OrchestrationImportThreadInput,
  OrchestrationShellStreamItem,
  OrchestrationSubscribeShellInput,
  OrchestrationSubscribeThreadInput,
  OrchestrationThreadStreamItem,
  OrchestrationUnsubscribeShellInput,
  OrchestrationUnsubscribeThreadInput,
  ORCHESTRATION_WS_CHANNELS,
  OrchestrationGetMessagePageInput,
  OrchestrationGetFullThreadDiffInput,
  OrchestrationGetShellSnapshotInput,
  OrchestrationRepairStateInput,
  ORCHESTRATION_WS_METHODS,
  OrchestrationGetSnapshotInput,
  OrchestrationGetTurnDiffInput,
  OrchestrationReplayEventsInput,
  ProjectMemoryDeleteInput,
  ProjectMemoryListInput,
  ProjectMemoryRenameInput,
  ProjectMemorySaveInput,
} from "./orchestration";
import {
  GitActionProgressEvent,
  GitCheckoutInput,
  GitCreateBranchInput,
  GitCreateDetachedWorktreeInput,
  GitHubRepositoryInput,
  GitHandoffThreadInput,
  GitPreparePullRequestThreadInput,
  GitCreateWorktreeInput,
  GitInitInput,
  GitListBranchesInput,
  GitPullInput,
  GitPullRequestRefInput,
  GitPullRequestSnapshotInput,
  GitMergePullRequestInput,
  GitDeletePullRequestBranchInput,
  GitReadWorkingTreeDiffInput,
  GitRemoveWorktreeInput,
  GitRemoveIndexLockInput,
  GitRunStackedActionInput,
  GitStageFilesInput,
  GitStashAndCheckoutInput,
  GitStashDropInput,
  GitStashInfoInput,
  GitStatusInput,
  GitSummarizeDiffInput,
  GitUnstageFilesInput,
} from "./git";
import {
  TerminalAckOutputInput,
  TerminalClearInput,
  TerminalCloseInput,
  TerminalEvent,
  TerminalOpenInput,
  TerminalResizeInput,
  TerminalRestartInput,
  TerminalWriteInput,
} from "./terminal";
import { KeybindingRule } from "./keybindings";
import {
  ProjectCreateLocalFilePreviewGrantInput,
  ProjectDevServerEvent,
  ProjectDiscoverScriptsInput,
  ProjectListDirectoriesInput,
  ProjectReadFileInput,
  ProjectRunDevServerInput,
  ProjectSearchEntriesInput,
  ProjectSearchLocalEntriesInput,
  ProjectStopDevServerInput,
  ProjectWriteFileInput,
} from "./project";
import { StudioListThreadOutputsInput } from "./studio";
import { FilesystemBrowseInput } from "./filesystem";
import { OpenInEditorInput } from "./editor";
import {
  ServerConfigUpdatedPayload,
  ServerGenerateAutomationIntentInput,
  ServerGenerateNextMessageSuggestionInput,
  ServerGenerateThreadRecapInput,
  ServerLifecycleStreamEvent,
  ServerProviderUpdateInput,
  ServerUpdateSettingsInput,
  ServerGetProviderUsageSnapshotInput,
  ServerListProviderUsageInput,
  ServerProviderStatusesUpdatedPayload,
  ServerSettingsUpdatedPayload,
  ServerStopLocalServerInput,
  ServerVoiceTranscriptionInput,
} from "./server";
import {
  StatsGetProfileStatsInput,
  StatsGetProfileTokenStatsInput,
  StatsGetRecentStartupsInput,
} from "./stats";
import {
  ProviderListCommandsInput,
  ProviderGetComposerCapabilitiesInput,
  ProviderListPluginsInput,
  ProviderListModelsInput,
  ProviderListAgentsInput,
  ProviderReadPluginInput,
  ProviderListSkillsInput,
  ProviderSkillsCatalogInput,
  OpenCodeListModelProvidersInput,
} from "./providerDiscovery";
import { ProviderCompactThreadInput, ProviderSessionStartInput } from "./provider";
import {
  DocumentRenderEvent,
  WorkCancelDocumentRenderInput,
  WorkGetDocumentRenderInput,
  WorkListPreparedDocumentsInput,
  WorkPreviewDocumentInput,
  WorkRequestDocumentRenderInput,
  WorkResolveArtifactPathInput,
} from "./document";
import {
  LmStudioLocalModelInstallInput,
  LmStudioLocalModelRemoveInput,
  LocalModelCancelInstallInput,
  LocalModelCapabilityCheckInput,
  LocalModelEvent,
  LocalModelRuntimeInput,
  LocalModelSetupInput,
  LocalModelSetupJobInput,
  OllamaLocalModelInstallInput,
  OllamaLocalModelRemoveInput,
} from "./localModels";
import {
  PluginAppInput,
  PluginAppTokenInput,
  PluginCreateSkillInput,
  PluginCustomServerInput,
  PluginIdInput,
  PluginImportInput,
  PluginMarketplaceInput,
  PluginSetEnabledInput,
  PluginSourceInput,
} from "./plugins";
import {
  AiDetectorCancelInstallInput,
  AiDetectorEvent,
  AiDetectorInstallModelInput,
  AiDetectorRemoveModelInput,
} from "./aiDetector";
import {
  DictationEvent,
  DictationInstallInput,
  DictationRemoveModelInput,
  DictationTranscribeInput,
} from "./dictation";

// ── WebSocket RPC Method Names ───────────────────────────────────────

export const WS_METHODS = {
  // Project registry methods
  projectsList: "projects.list",
  projectsAdd: "projects.add",
  projectsRemove: "projects.remove",
  projectsDiscoverScripts: "projects.discoverScripts",
  projectsListDirectories: "projects.listDirectories",
  projectsSearchEntries: "projects.searchEntries",
  projectsSearchLocalEntries: "projects.searchLocalEntries",
  projectsReadFile: "projects.readFile",
  projectsCreateLocalFilePreviewGrant: "projects.createLocalFilePreviewGrant",
  projectsWriteFile: "projects.writeFile",
  projectsRunDevServer: "projects.runDevServer",
  projectsStopDevServer: "projects.stopDevServer",
  projectsListDevServers: "projects.listDevServers",
  subscribeProjectDevServerEvents: "projects.subscribeDevServerEvents",

  // Studio methods
  studioListThreadOutputs: "studio.listThreadOutputs",

  // DJL Work document intelligence (server-owned configuration only)
  workDocumentIntelligenceStatus: "work.documentIntelligence.status",
  workDocumentIntelligenceInstall: "work.documentIntelligence.install",
  workDocumentIntelligenceRepair: "work.documentIntelligence.repair",
  workDocumentIntelligenceUninstall: "work.documentIntelligence.uninstall",
  workListPreparedDocuments: "work.documents.listPrepared",
  workPreviewDocument: "work.documents.preview",
  workResolveArtifactPath: "work.artifacts.resolvePath",
  workDocumentRendererStatus: "work.documentRenderer.status",
  workDocumentRendererInstall: "work.documentRenderer.install",
  workDocumentRendererRepair: "work.documentRenderer.repair",
  workDocumentRendererUninstall: "work.documentRenderer.uninstall",
  workRequestDocumentRender: "work.documents.requestRender",
  workGetDocumentRender: "work.documents.getRender",
  workCancelDocumentRender: "work.documents.cancelRender",
  subscribeWorkDocumentRenderEvents: "work.documentRenderEvent",

  // Filesystem browse methods
  filesystemBrowse: "filesystem.browse",

  // Shell methods
  shellOpenInEditor: "shell.openInEditor",

  // Git methods
  gitPull: "git.pull",
  gitGithubRepository: "git.githubRepository",
  gitStatus: "git.status",
  gitReadWorkingTreeDiff: "git.readWorkingTreeDiff",
  gitSummarizeDiff: "git.summarizeDiff",
  gitRunStackedAction: "git.runStackedAction",
  gitListBranches: "git.listBranches",
  gitCreateWorktree: "git.createWorktree",
  gitCreateDetachedWorktree: "git.createDetachedWorktree",
  gitRemoveWorktree: "git.removeWorktree",
  gitCreateBranch: "git.createBranch",
  gitCheckout: "git.checkout",
  gitStashAndCheckout: "git.stashAndCheckout",
  gitStashDrop: "git.stashDrop",
  gitStashInfo: "git.stashInfo",
  gitRemoveIndexLock: "git.removeIndexLock",
  gitInit: "git.init",
  gitStageFiles: "git.stageFiles",
  gitUnstageFiles: "git.unstageFiles",
  gitHandoffThread: "git.handoffThread",
  gitResolvePullRequest: "git.resolvePullRequest",
  gitPullRequestSnapshot: "git.pullRequestSnapshot",
  gitMergePullRequest: "git.mergePullRequest",
  gitDeletePullRequestBranch: "git.deletePullRequestBranch",
  gitPreparePullRequestThread: "git.preparePullRequestThread",

  // Terminal methods
  terminalList: "terminal.list",
  terminalOpen: "terminal.open",
  terminalWrite: "terminal.write",
  terminalAckOutput: "terminal.ackOutput",
  terminalResize: "terminal.resize",
  terminalClear: "terminal.clear",
  terminalRestart: "terminal.restart",
  terminalClose: "terminal.close",

  // Server meta
  serverGetConfig: "server.getConfig",
  serverGetEnvironment: "server.getEnvironment",
  serverGetSettings: "server.getSettings",
  serverUpdateSettings: "server.updateSettings",
  serverRefreshProviders: "server.refreshProviders",
  serverUpdateProvider: "server.updateProvider",
  serverListWorktrees: "server.listWorktrees",
  serverListLocalServers: "server.listLocalServers",
  serverStopLocalServer: "server.stopLocalServer",
  serverGetProviderUsageSnapshot: "server.getProviderUsageSnapshot",
  serverListProviderUsage: "server.listProviderUsage",
  statsGetProfileStats: "stats.getProfileStats",
  statsGetProfileTokenStats: "stats.getProfileTokenStats",
  statsGetRecentStartups: "stats.getRecentStartups",
  serverGetDiagnostics: "server.getDiagnostics",
  serverTranscribeVoice: "server.transcribeVoice",
  serverGenerateThreadRecap: "server.generateThreadRecap",
  serverGenerateNextMessageSuggestion: "server.generateNextMessageSuggestion",
  serverGenerateAutomationIntent: "server.generateAutomationIntent",
  serverUpsertKeybinding: "server.upsertKeybinding",
  subscribeServerLifecycle: "server.subscribeLifecycle",
  subscribeServerConfig: "server.subscribeConfig",
  subscribeServerProviderStatuses: "server.subscribeProviderStatuses",
  subscribeServerSettings: "server.subscribeSettings",

  // Streaming subscriptions
  subscribeTerminalEvents: "terminal.subscribeEvents",
  subscribeOrchestrationDomainEvents: "orchestration.subscribeDomainEvents",
  subscribeGitActionProgress: "git.subscribeActionProgress",

  // Provider discovery
  harnessListTools: "harnesses.listTools",
  harnessMaintainTool: "harnesses.maintainTool",
  harnessProfileAccount: "harnesses.getProfileAccount",
  harnessListAccounts: "harnesses.listAccounts",
  harnessStartLogin: "harnesses.startLogin",
  harnessEndLogin: "harnesses.endLogin",
  codingPlansList: "codingPlans.list",
  codingPlansConnect: "codingPlans.connect",
  codingPlansDisconnect: "codingPlans.disconnect",
  codingPlansImportFromOpenCode: "codingPlans.importFromOpenCode",
  harnessListClaudeCompatibleKeys: "harnesses.listClaudeCompatibleKeys",
  harnessSetClaudeCompatibleKey: "harnesses.setClaudeCompatibleKey",
  cliAccountsList: "cliAccounts.list",
  cliAccountsAdd: "cliAccounts.add",
  cliAccountsRemove: "cliAccounts.remove",
  cliAccountsSetActive: "cliAccounts.setActive",
  cliAccountsUsage: "cliAccounts.usage",
  skillsStoreSnapshot: "skillsStore.snapshot",
  skillsStoreSearch: "skillsStore.search",
  skillsStorePreview: "skillsStore.preview",
  skillsStoreInstall: "skillsStore.install",
  skillsStoreRemove: "skillsStore.remove",
  cloudGetStatus: "cloud.getStatus",
  cloudStartSignIn: "cloud.startSignIn",
  cloudPollSignIn: "cloud.pollSignIn",
  cloudSignOut: "cloud.signOut",
  cloudStartBrowserSignIn: "cloud.startBrowserSignIn",
  cloudCompleteBrowserSignIn: "cloud.completeBrowserSignIn",
  sitesList: "sites.list",
  sitesProjectStatus: "sites.projectStatus",
  sitesNameAvailable: "sites.nameAvailable",
  sitesPublish: "sites.publish",
  sitesUnpublish: "sites.unpublish",
  providerGetComposerCapabilities: "provider.getComposerCapabilities",
  providerCompactThread: "provider.compactThread",
  providerListCommands: "provider.listCommands",
  providerPrewarmSession: "provider.prewarmSession",
  providerListSkills: "provider.listSkills",
  providerListSkillsCatalog: "provider.listSkillsCatalog",
  providerListPlugins: "provider.listPlugins",
  providerReadPlugin: "provider.readPlugin",
  providerListModels: "provider.listModels",
  providerListAgents: "provider.listAgents",
  openCodeListModelProviders: "opencode.listModelProviders",

  // Desktop local-model runtimes
  localModelsGetSnapshot: "localModels.getSnapshot",
  localModelsRefresh: "localModels.refresh",
  localModelsStartRuntime: "localModels.startRuntime",
  localModelsInstallModel: "localModels.installModel",
  localModelsCancelInstall: "localModels.cancelInstall",
  localModelsStartSetup: "localModels.startSetup",
  localModelsRetrySetup: "localModels.retrySetup",
  localModelsCancelSetup: "localModels.cancelSetup",
  localModelsRerunCapabilityCheck: "localModels.rerunCapabilityCheck",
  localModelsRemoveModel: "localModels.removeModel",
  localModelsRemoveLegacyRuntime: "localModels.removeLegacyRuntime",
  subscribeLocalModelEvents: "localModels.subscribe",
  pluginsGetSnapshot: "plugins.getSnapshot",
  pluginsInstall: "plugins.install",
  pluginsUninstall: "plugins.uninstall",
  pluginsSetEnabled: "plugins.setEnabled",
  pluginsConnectApp: "plugins.connectApp",
  pluginsDisconnectApp: "plugins.disconnectApp",
  pluginsAddCustomServer: "plugins.addCustomServer",
  pluginsCreateSkill: "plugins.createSkill",
  pluginsSaveAppToken: "plugins.saveAppToken",
  pluginsImportManifest: "plugins.importManifest",
  pluginsAddMarketplace: "plugins.addMarketplace",
  pluginsRefreshMarketplace: "plugins.refreshMarketplace",
  pluginsRemoveMarketplace: "plugins.removeMarketplace",

  // Explicit-use project memory
  projectMemoryList: "projectMemory.list",
  projectMemorySave: "projectMemory.save",
  projectMemoryRename: "projectMemory.rename",
  projectMemoryDelete: "projectMemory.delete",

  // DJL AI Writing Check
  aiDetectorGetState: "aiDetector.getState",
  aiDetectorInstallModel: "aiDetector.installModel",
  aiDetectorCancelInstall: "aiDetector.cancelInstall",
  aiDetectorRemoveModel: "aiDetector.removeModel",
  aiDetectorClearCache: "aiDetector.clearCache",
  subscribeAiDetectorEvents: "aiDetector.subscribe",

  // Composer voice dictation (Codex / Apple on-device / Whisper)
  dictationGetStatus: "dictation.getStatus",
  dictationTranscribe: "dictation.transcribe",
  dictationInstall: "dictation.install",
  dictationCancelInstall: "dictation.cancelInstall",
  dictationRemoveModel: "dictation.removeModel",
  subscribeDictationEvents: "dictation.subscribe",
  // Voice agent settings: keys, voices, samples, "Try it"
  voiceGetStatus: "voice.getStatus",
  voiceConnectKey: "voice.connectKey",
  voiceRemoveKey: "voice.removeKey",
  voiceListVoices: "voice.listVoices",
  voicePreview: "voice.preview",
  voiceTryIt: "voice.tryIt",
  voiceBrainModels: "voice.brainModels",
  voiceTurn: "voice.turn",
  voiceTurnStream: "voice.turnStream",
  voiceHear: "voice.hear",
  voiceEndCall: "voice.endCall",
  voiceClaudeCall: "voice.claudeCall",
  voiceClaudeCallControl: "voice.claudeCallControl",

  // Server registry methods
  serversList: "servers.list",
  serversCreate: "servers.create",
  serversUpdate: "servers.update",
  serversDelete: "servers.delete",
  serversTestConnection: "servers.testConnection",
  serversTrustHostKey: "servers.trustHostKey",
  serversRefreshStats: "servers.refreshStats",
  serversImportPreview: "servers.importSshConfig.preview",
  serversImportApply: "servers.importSshConfig.apply",
  serversCheckCapabilities: "servers.checkCapabilities",
  serversListLocalKeys: "servers.listLocalKeys",
  serversResolveCommand: "servers.commands.resolve",
  serversListCommands: "servers.commands.list",
  subscribeServerEvents: "servers.subscribe",
  botsList: "bots.list",
  botsCreate: "bots.create",
  botsUpdate: "bots.update",
  botsDelete: "bots.delete",
  botsReadHome: "bots.readHome",
  botsWriteMemory: "bots.writeMemory",
  botsMemoryHistory: "bots.memoryHistory",
  botsRestoreMemory: "bots.restoreMemory",
  botsListOutputs: "bots.listOutputs",
  botsExport: "bots.export",
  botsPreviewImport: "bots.previewImport",
  botsFetchCatalog: "bots.fetchCatalog",
  botsApprovalsList: "bots.approvals.list",
  historySyncPastChats: "history.syncPastChats",
  botsApprovalsResolve: "bots.approvals.resolve",
  botsProfileGet: "bots.profile.get",
  botsProfileSet: "bots.profile.set",
  botsListPresets: "bots.listPresets",
  botsCreateFromPreset: "bots.createFromPreset",
  groupsList: "groups.list",
  groupsCreate: "groups.create",
  groupsUpdate: "groups.update",
  groupsDelete: "groups.delete",
  groupsAddMember: "groups.addMember",
  groupsUpdateMember: "groups.updateMember",
  groupsRemoveMember: "groups.removeMember",
  groupsStopMember: "groups.stopMember",
  groupsResolvePause: "groups.resolvePause",
  groupsResetMember: "groups.resetMember",
  groupsUndoRound: "groups.undoRound",
  groupsReact: "groups.react",
  groupsMissionPlan: "groups.missionPlan",
  groupsMissionStart: "groups.missionStart",
  groupsMissionStop: "groups.missionStop",
  groupsMissionRemoveStep: "groups.missionRemoveStep",
  groupsInviteGuest: "groups.inviteGuest",
  groupsUpdateGuest: "groups.updateGuest",
  groupsRemoveGuest: "groups.removeGuest",
  groupsGuestAgentJoin: "groups.guestAgentJoin",
  groupsGuestAgentReply: "groups.guestAgentReply",
  groupsGuestAgentDraft: "groups.guestAgentDraft",
  subscribeGuestAgentTurns: "groups.guestAgentTurns",
  groupsLentAgentOpen: "groups.lentAgentOpen",
  groupsLentAgentClose: "groups.lentAgentClose",
  subscribeLentAgentAsk: "groups.lentAgentAsk",
  subscribeGroupEvents: "groups.subscribe",

  // Automation methods
  automationList: "automation.list",
  automationCreate: "automation.create",
  automationUpdate: "automation.update",
  automationDelete: "automation.delete",
  automationRunNow: "automation.runNow",
  automationCancelRun: "automation.cancelRun",
  automationMarkRunRead: "automation.markRunRead",
  automationArchiveRun: "automation.archiveRun",
  automationWebhookEnable: "automation.webhook.enable",
  automationWebhookDisable: "automation.webhook.disable",
  automationWebhookStatus: "automation.webhook.status",
  subscribeAutomationEvents: "automation.subscribe",
} as const;

// ── Push Event Channels ──────────────────────────────────────────────

export const WS_CHANNELS = {
  automationEvent: "automation.event",
  serverEvent: "servers.event",
  groupEvent: "groups.event",
  gitActionProgress: "git.actionProgress",
  terminalEvent: "terminal.event",
  projectDevServerEvent: "project.devServerEvent",
  workDocumentRenderEvent: "work.documentRenderEvent",
  localModelEvent: "localModels.event",
  aiDetectorEvent: "aiDetector.event",
  dictationEvent: "dictation.event",
  serverWelcome: "server.welcome",
  serverMaintenanceUpdated: "server.maintenanceUpdated",
  serverConfigUpdated: "server.configUpdated",
  serverProviderStatusesUpdated: "server.providerStatusesUpdated",
  serverSettingsUpdated: "server.settingsUpdated",
} as const;

// -- Tagged Union of all request body schemas ─────────────────────────

const tagRequestBody = <const Tag extends string, const Fields extends Schema.Struct.Fields>(
  tag: Tag,
  schema: Schema.Struct<Fields>,
) =>
  schema.mapFields(
    Struct.assign({ _tag: Schema.tag(tag) }),
    // PreserveChecks is safe here. No existing schema should have checks depending on the tag
    { unsafePreserveChecks: true },
  );

const WebSocketRequestBody = Schema.Union([
  // Orchestration methods
  tagRequestBody(
    ORCHESTRATION_WS_METHODS.dispatchCommand,
    Schema.Struct({ command: ClientOrchestrationCommand }),
  ),
  tagRequestBody(ORCHESTRATION_WS_METHODS.importThread, OrchestrationImportThreadInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.getSnapshot, OrchestrationGetSnapshotInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.getShellSnapshot, OrchestrationGetShellSnapshotInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.repairState, OrchestrationRepairStateInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.getTurnDiff, OrchestrationGetTurnDiffInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.getMessagePage, OrchestrationGetMessagePageInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.getFullThreadDiff, OrchestrationGetFullThreadDiffInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.replayEvents, OrchestrationReplayEventsInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.subscribeShell, OrchestrationSubscribeShellInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.unsubscribeShell, OrchestrationUnsubscribeShellInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.subscribeThread, OrchestrationSubscribeThreadInput),
  tagRequestBody(ORCHESTRATION_WS_METHODS.unsubscribeThread, OrchestrationUnsubscribeThreadInput),

  // Project Search
  tagRequestBody(WS_METHODS.projectsDiscoverScripts, ProjectDiscoverScriptsInput),
  tagRequestBody(WS_METHODS.projectsListDirectories, ProjectListDirectoriesInput),
  tagRequestBody(WS_METHODS.projectsSearchEntries, ProjectSearchEntriesInput),
  tagRequestBody(WS_METHODS.projectsSearchLocalEntries, ProjectSearchLocalEntriesInput),
  tagRequestBody(WS_METHODS.projectsReadFile, ProjectReadFileInput),
  tagRequestBody(
    WS_METHODS.projectsCreateLocalFilePreviewGrant,
    ProjectCreateLocalFilePreviewGrantInput,
  ),
  tagRequestBody(WS_METHODS.projectsWriteFile, ProjectWriteFileInput),
  tagRequestBody(WS_METHODS.projectsRunDevServer, ProjectRunDevServerInput),
  tagRequestBody(WS_METHODS.projectsStopDevServer, ProjectStopDevServerInput),
  tagRequestBody(WS_METHODS.projectsListDevServers, Schema.Struct({})),
  tagRequestBody(WS_METHODS.subscribeProjectDevServerEvents, Schema.Struct({})),

  // Filesystem browse
  // Studio
  tagRequestBody(WS_METHODS.studioListThreadOutputs, StudioListThreadOutputsInput),

  // DJL Work
  tagRequestBody(WS_METHODS.workDocumentIntelligenceStatus, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentIntelligenceInstall, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentIntelligenceRepair, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentIntelligenceUninstall, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workListPreparedDocuments, WorkListPreparedDocumentsInput),
  tagRequestBody(WS_METHODS.workPreviewDocument, WorkPreviewDocumentInput),
  tagRequestBody(WS_METHODS.workResolveArtifactPath, WorkResolveArtifactPathInput),
  tagRequestBody(WS_METHODS.workDocumentRendererStatus, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentRendererInstall, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentRendererRepair, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workDocumentRendererUninstall, Schema.Struct({})),
  tagRequestBody(WS_METHODS.workRequestDocumentRender, WorkRequestDocumentRenderInput),
  tagRequestBody(WS_METHODS.workGetDocumentRender, WorkGetDocumentRenderInput),
  tagRequestBody(WS_METHODS.workCancelDocumentRender, WorkCancelDocumentRenderInput),
  tagRequestBody(WS_METHODS.subscribeWorkDocumentRenderEvents, Schema.Struct({})),

  tagRequestBody(WS_METHODS.filesystemBrowse, FilesystemBrowseInput),

  // Shell methods
  tagRequestBody(WS_METHODS.shellOpenInEditor, OpenInEditorInput),

  // Git methods
  tagRequestBody(WS_METHODS.gitPull, GitPullInput),
  tagRequestBody(WS_METHODS.gitGithubRepository, GitHubRepositoryInput),
  tagRequestBody(WS_METHODS.gitStatus, GitStatusInput),
  tagRequestBody(WS_METHODS.gitReadWorkingTreeDiff, GitReadWorkingTreeDiffInput),
  tagRequestBody(WS_METHODS.gitSummarizeDiff, GitSummarizeDiffInput),
  tagRequestBody(WS_METHODS.gitRunStackedAction, GitRunStackedActionInput),
  tagRequestBody(WS_METHODS.gitListBranches, GitListBranchesInput),
  tagRequestBody(WS_METHODS.gitCreateWorktree, GitCreateWorktreeInput),
  tagRequestBody(WS_METHODS.gitCreateDetachedWorktree, GitCreateDetachedWorktreeInput),
  tagRequestBody(WS_METHODS.gitRemoveWorktree, GitRemoveWorktreeInput),
  tagRequestBody(WS_METHODS.gitCreateBranch, GitCreateBranchInput),
  tagRequestBody(WS_METHODS.gitCheckout, GitCheckoutInput),
  tagRequestBody(WS_METHODS.gitStashAndCheckout, GitStashAndCheckoutInput),
  tagRequestBody(WS_METHODS.gitStashDrop, GitStashDropInput),
  tagRequestBody(WS_METHODS.gitStashInfo, GitStashInfoInput),
  tagRequestBody(WS_METHODS.gitRemoveIndexLock, GitRemoveIndexLockInput),
  tagRequestBody(WS_METHODS.gitInit, GitInitInput),
  tagRequestBody(WS_METHODS.gitStageFiles, GitStageFilesInput),
  tagRequestBody(WS_METHODS.gitUnstageFiles, GitUnstageFilesInput),
  tagRequestBody(WS_METHODS.gitHandoffThread, GitHandoffThreadInput),
  tagRequestBody(WS_METHODS.gitResolvePullRequest, GitPullRequestRefInput),
  tagRequestBody(WS_METHODS.gitPullRequestSnapshot, GitPullRequestSnapshotInput),
  tagRequestBody(WS_METHODS.gitMergePullRequest, GitMergePullRequestInput),
  tagRequestBody(WS_METHODS.gitDeletePullRequestBranch, GitDeletePullRequestBranchInput),
  tagRequestBody(WS_METHODS.gitPreparePullRequestThread, GitPreparePullRequestThreadInput),

  // Terminal methods
  tagRequestBody(WS_METHODS.terminalList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.terminalOpen, TerminalOpenInput),
  tagRequestBody(WS_METHODS.terminalWrite, TerminalWriteInput),
  tagRequestBody(WS_METHODS.terminalAckOutput, TerminalAckOutputInput),
  tagRequestBody(WS_METHODS.terminalResize, TerminalResizeInput),
  tagRequestBody(WS_METHODS.terminalClear, TerminalClearInput),
  tagRequestBody(WS_METHODS.terminalRestart, TerminalRestartInput),
  tagRequestBody(WS_METHODS.terminalClose, TerminalCloseInput),

  // Server meta
  tagRequestBody(WS_METHODS.serverGetConfig, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverGetEnvironment, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverGetSettings, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverUpdateSettings, ServerUpdateSettingsInput),
  tagRequestBody(WS_METHODS.serverRefreshProviders, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverUpdateProvider, ServerProviderUpdateInput),
  tagRequestBody(WS_METHODS.serverListWorktrees, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverListLocalServers, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverStopLocalServer, ServerStopLocalServerInput),
  tagRequestBody(WS_METHODS.serverGetProviderUsageSnapshot, ServerGetProviderUsageSnapshotInput),
  tagRequestBody(WS_METHODS.serverListProviderUsage, ServerListProviderUsageInput),
  tagRequestBody(WS_METHODS.statsGetProfileStats, StatsGetProfileStatsInput),
  tagRequestBody(WS_METHODS.statsGetProfileTokenStats, StatsGetProfileTokenStatsInput),
  tagRequestBody(WS_METHODS.statsGetRecentStartups, StatsGetRecentStartupsInput),
  tagRequestBody(WS_METHODS.serverGetDiagnostics, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serverTranscribeVoice, ServerVoiceTranscriptionInput),
  tagRequestBody(WS_METHODS.serverGenerateThreadRecap, ServerGenerateThreadRecapInput),
  tagRequestBody(
    WS_METHODS.serverGenerateNextMessageSuggestion,
    ServerGenerateNextMessageSuggestionInput,
  ),
  tagRequestBody(WS_METHODS.serverGenerateAutomationIntent, ServerGenerateAutomationIntentInput),
  tagRequestBody(WS_METHODS.serverUpsertKeybinding, KeybindingRule),

  // Provider discovery
  tagRequestBody(WS_METHODS.providerGetComposerCapabilities, ProviderGetComposerCapabilitiesInput),
  tagRequestBody(WS_METHODS.providerCompactThread, ProviderCompactThreadInput),
  tagRequestBody(WS_METHODS.providerListCommands, ProviderListCommandsInput),
  tagRequestBody(WS_METHODS.providerPrewarmSession, ProviderSessionStartInput),
  tagRequestBody(WS_METHODS.providerListSkills, ProviderListSkillsInput),
  tagRequestBody(WS_METHODS.providerListSkillsCatalog, ProviderSkillsCatalogInput),
  tagRequestBody(WS_METHODS.providerListPlugins, ProviderListPluginsInput),
  tagRequestBody(WS_METHODS.providerReadPlugin, ProviderReadPluginInput),
  tagRequestBody(WS_METHODS.providerListModels, ProviderListModelsInput),
  tagRequestBody(WS_METHODS.providerListAgents, ProviderListAgentsInput),
  tagRequestBody(WS_METHODS.openCodeListModelProviders, OpenCodeListModelProvidersInput),

  tagRequestBody(WS_METHODS.harnessProfileAccount, HarnessProfileAccountInput),
  tagRequestBody(WS_METHODS.harnessListAccounts, Schema.Struct({})),
  tagRequestBody(WS_METHODS.harnessListTools, Schema.Struct({})),
  tagRequestBody(WS_METHODS.harnessMaintainTool, HarnessMaintainToolInput),
  tagRequestBody(WS_METHODS.harnessStartLogin, HarnessLoginInput),
  tagRequestBody(WS_METHODS.harnessEndLogin, HarnessEndLoginInput),
  tagRequestBody(WS_METHODS.codingPlansList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.codingPlansConnect, CodingPlanConnectInput),
  tagRequestBody(WS_METHODS.codingPlansDisconnect, CodingPlanIdInput),
  tagRequestBody(WS_METHODS.codingPlansImportFromOpenCode, CodingPlanIdInput),
  tagRequestBody(WS_METHODS.harnessListClaudeCompatibleKeys, Schema.Struct({})),
  tagRequestBody(WS_METHODS.harnessSetClaudeCompatibleKey, ClaudeCompatibleSetKeyInput),
  tagRequestBody(WS_METHODS.cliAccountsList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.cliAccountsAdd, CliAccountAddInput),
  tagRequestBody(WS_METHODS.cliAccountsRemove, CliAccountRemoveInput),
  tagRequestBody(WS_METHODS.cliAccountsSetActive, CliAccountSetActiveInput),
  tagRequestBody(WS_METHODS.cliAccountsUsage, CliAccountsUsageInput),
  tagRequestBody(WS_METHODS.skillsStoreSnapshot, Schema.Struct({})),
  tagRequestBody(WS_METHODS.skillsStoreSearch, SkillsStoreSearchInput),
  tagRequestBody(WS_METHODS.skillsStorePreview, SkillsStorePreviewInput),
  tagRequestBody(WS_METHODS.skillsStoreInstall, SkillsStoreSkillInput),
  tagRequestBody(WS_METHODS.skillsStoreRemove, SkillsStoreSkillInput),
  tagRequestBody(WS_METHODS.cloudGetStatus, CloudEmptyInput),
  tagRequestBody(WS_METHODS.cloudStartSignIn, CloudEmptyInput),
  tagRequestBody(WS_METHODS.cloudPollSignIn, CloudSignInPollInput),
  tagRequestBody(WS_METHODS.cloudSignOut, CloudEmptyInput),
  tagRequestBody(WS_METHODS.cloudStartBrowserSignIn, CloudEmptyInput),
  tagRequestBody(WS_METHODS.cloudCompleteBrowserSignIn, CloudBrowserSignInCompleteInput),
  tagRequestBody(WS_METHODS.sitesList, CloudEmptyInput),
  tagRequestBody(WS_METHODS.sitesProjectStatus, SitesThreadInput),
  tagRequestBody(WS_METHODS.sitesNameAvailable, SitesNameInput),
  tagRequestBody(WS_METHODS.sitesPublish, SitesPublishInput),
  tagRequestBody(WS_METHODS.sitesUnpublish, SitesUnpublishInput),

  // Desktop local-model runtimes
  tagRequestBody(WS_METHODS.localModelsGetSnapshot, Schema.Struct({})),
  tagRequestBody(WS_METHODS.localModelsRefresh, Schema.Struct({})),
  tagRequestBody(WS_METHODS.localModelsStartRuntime, LocalModelRuntimeInput),
  tagRequestBody(WS_METHODS.localModelsInstallModel, OllamaLocalModelInstallInput),
  tagRequestBody(WS_METHODS.localModelsInstallModel, LmStudioLocalModelInstallInput),
  tagRequestBody(WS_METHODS.localModelsCancelInstall, LocalModelCancelInstallInput),
  tagRequestBody(WS_METHODS.localModelsStartSetup, LocalModelSetupInput),
  tagRequestBody(WS_METHODS.localModelsRetrySetup, LocalModelSetupJobInput),
  tagRequestBody(WS_METHODS.localModelsCancelSetup, LocalModelSetupJobInput),
  tagRequestBody(WS_METHODS.localModelsRerunCapabilityCheck, LocalModelCapabilityCheckInput),
  tagRequestBody(WS_METHODS.localModelsRemoveModel, OllamaLocalModelRemoveInput),
  tagRequestBody(WS_METHODS.localModelsRemoveModel, LmStudioLocalModelRemoveInput),
  tagRequestBody(WS_METHODS.localModelsRemoveLegacyRuntime, Schema.Struct({})),
  tagRequestBody(WS_METHODS.subscribeLocalModelEvents, Schema.Struct({})),
  tagRequestBody(WS_METHODS.pluginsGetSnapshot, Schema.Struct({})),
  tagRequestBody(WS_METHODS.pluginsInstall, PluginIdInput),
  tagRequestBody(WS_METHODS.pluginsUninstall, PluginIdInput),
  tagRequestBody(WS_METHODS.pluginsSetEnabled, PluginSetEnabledInput),
  tagRequestBody(WS_METHODS.pluginsConnectApp, PluginAppInput),
  tagRequestBody(WS_METHODS.pluginsDisconnectApp, PluginAppInput),
  tagRequestBody(WS_METHODS.pluginsAddCustomServer, PluginCustomServerInput),
  tagRequestBody(WS_METHODS.pluginsCreateSkill, PluginCreateSkillInput),
  tagRequestBody(WS_METHODS.pluginsSaveAppToken, PluginAppTokenInput),
  tagRequestBody(WS_METHODS.pluginsImportManifest, PluginImportInput),
  tagRequestBody(WS_METHODS.pluginsAddMarketplace, PluginMarketplaceInput),
  tagRequestBody(WS_METHODS.pluginsRefreshMarketplace, PluginSourceInput),
  tagRequestBody(WS_METHODS.pluginsRemoveMarketplace, PluginSourceInput),
  tagRequestBody(WS_METHODS.projectMemoryList, ProjectMemoryListInput),
  tagRequestBody(WS_METHODS.projectMemorySave, ProjectMemorySaveInput),
  tagRequestBody(WS_METHODS.projectMemoryRename, ProjectMemoryRenameInput),
  tagRequestBody(WS_METHODS.projectMemoryDelete, ProjectMemoryDeleteInput),

  // DJL AI Writing Check
  tagRequestBody(WS_METHODS.aiDetectorGetState, Schema.Struct({})),
  tagRequestBody(WS_METHODS.aiDetectorInstallModel, AiDetectorInstallModelInput),
  tagRequestBody(WS_METHODS.aiDetectorCancelInstall, AiDetectorCancelInstallInput),
  tagRequestBody(WS_METHODS.aiDetectorRemoveModel, AiDetectorRemoveModelInput),
  tagRequestBody(WS_METHODS.aiDetectorClearCache, Schema.Struct({})),
  tagRequestBody(WS_METHODS.subscribeAiDetectorEvents, Schema.Struct({})),

  // Composer voice dictation
  tagRequestBody(WS_METHODS.dictationGetStatus, Schema.Struct({})),
  tagRequestBody(WS_METHODS.dictationTranscribe, DictationTranscribeInput),
  tagRequestBody(WS_METHODS.dictationInstall, DictationInstallInput),
  tagRequestBody(WS_METHODS.dictationCancelInstall, DictationInstallInput),
  tagRequestBody(WS_METHODS.dictationRemoveModel, DictationRemoveModelInput),
  tagRequestBody(WS_METHODS.subscribeDictationEvents, Schema.Struct({})),

  // Voice agent
  tagRequestBody(WS_METHODS.voiceGetStatus, Schema.Struct({})),
  tagRequestBody(WS_METHODS.voiceConnectKey, VoiceConnectKeyInput),
  tagRequestBody(WS_METHODS.voiceRemoveKey, VoiceKeyInput),
  tagRequestBody(WS_METHODS.voiceListVoices, VoiceProviderInput),
  tagRequestBody(WS_METHODS.voicePreview, VoicePreviewInput),
  tagRequestBody(WS_METHODS.voiceTryIt, Schema.Struct({})),
  tagRequestBody(WS_METHODS.voiceBrainModels, VoiceBrainModelsInput),
  tagRequestBody(WS_METHODS.voiceTurn, VoiceTurnInput),
  tagRequestBody(WS_METHODS.voiceTurnStream, VoiceTurnInput),
  tagRequestBody(WS_METHODS.voiceHear, VoiceHearInput),
  tagRequestBody(WS_METHODS.voiceEndCall, VoiceEndCallInput),

  // Server registry methods
  tagRequestBody(WS_METHODS.serversList, EmptyServersInput),
  tagRequestBody(WS_METHODS.botsList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.botsCreate, BotCreateInput),
  tagRequestBody(WS_METHODS.botsUpdate, BotUpdateInput),
  tagRequestBody(WS_METHODS.botsDelete, BotRef),
  tagRequestBody(WS_METHODS.botsReadHome, BotRef),
  tagRequestBody(WS_METHODS.botsWriteMemory, BotWriteMemoryInput),
  tagRequestBody(WS_METHODS.botsMemoryHistory, BotRef),
  tagRequestBody(WS_METHODS.botsRestoreMemory, BotRestoreMemoryInput),
  tagRequestBody(WS_METHODS.botsListOutputs, BotRef),
  tagRequestBody(WS_METHODS.botsExport, BotRef),
  tagRequestBody(WS_METHODS.botsPreviewImport, BotPreviewImportInput),
  tagRequestBody(WS_METHODS.botsFetchCatalog, Schema.Struct({})),
  tagRequestBody(WS_METHODS.botsApprovalsList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.historySyncPastChats, Schema.Struct({})),
  tagRequestBody(WS_METHODS.botsApprovalsResolve, BotApprovalResolveInput),
  tagRequestBody(WS_METHODS.botsProfileGet, Schema.Struct({})),
  tagRequestBody(WS_METHODS.botsProfileSet, BusinessProfile),
  tagRequestBody(WS_METHODS.botsListPresets, Schema.Struct({})),
  tagRequestBody(WS_METHODS.botsCreateFromPreset, BotCreateFromPresetInput),
  tagRequestBody(WS_METHODS.groupsList, Schema.Struct({})),
  tagRequestBody(WS_METHODS.groupsCreate, GroupCreateInput),
  tagRequestBody(WS_METHODS.groupsUpdate, GroupUpdateInput),
  tagRequestBody(WS_METHODS.groupsDelete, GroupRef),
  tagRequestBody(WS_METHODS.groupsAddMember, GroupAddMemberInput),
  tagRequestBody(WS_METHODS.groupsUpdateMember, GroupUpdateMemberInput),
  tagRequestBody(WS_METHODS.groupsRemoveMember, GroupMemberRef),
  tagRequestBody(WS_METHODS.groupsStopMember, GroupMemberRef),
  tagRequestBody(WS_METHODS.groupsResolvePause, GroupResolvePauseInput),
  tagRequestBody(WS_METHODS.groupsResetMember, GroupMemberRef),
  tagRequestBody(WS_METHODS.groupsUndoRound, GroupUndoRoundInput),
  tagRequestBody(WS_METHODS.groupsReact, GroupReactInput),
  tagRequestBody(WS_METHODS.groupsMissionPlan, GroupMissionPlanInput),
  tagRequestBody(WS_METHODS.groupsMissionStart, GroupMissionStartInput),
  tagRequestBody(WS_METHODS.groupsMissionStop, GroupMissionRef),
  tagRequestBody(WS_METHODS.groupsMissionRemoveStep, GroupMissionRemoveStepInput),
  tagRequestBody(WS_METHODS.groupsInviteGuest, GroupInviteGuestInput),
  tagRequestBody(WS_METHODS.groupsUpdateGuest, GroupUpdateGuestInput),
  tagRequestBody(WS_METHODS.groupsRemoveGuest, GroupGuestRef),
  tagRequestBody(WS_METHODS.groupsGuestAgentJoin, GroupGuestAgentJoinInput),
  tagRequestBody(WS_METHODS.groupsGuestAgentReply, GroupGuestAgentReplyInput),
  tagRequestBody(WS_METHODS.groupsGuestAgentDraft, GroupGuestAgentDraftInput),
  tagRequestBody(WS_METHODS.subscribeGuestAgentTurns, GroupGuestRef),
  tagRequestBody(WS_METHODS.groupsLentAgentOpen, LentAgentRef),
  tagRequestBody(WS_METHODS.groupsLentAgentClose, LentAgentRef),
  tagRequestBody(WS_METHODS.subscribeLentAgentAsk, LentAgentAskInput),
  tagRequestBody(WS_METHODS.subscribeGroupEvents, Schema.Struct({})),
  tagRequestBody(WS_METHODS.serversCreate, ServerCreateInput),
  tagRequestBody(WS_METHODS.serversUpdate, ServerUpdateInput),
  tagRequestBody(WS_METHODS.serversDelete, ServerDeleteInput),
  tagRequestBody(WS_METHODS.serversTestConnection, ServerByIdInput),
  tagRequestBody(WS_METHODS.serversTrustHostKey, ServerTrustHostKeyInput),
  tagRequestBody(WS_METHODS.serversRefreshStats, ServerByIdInput),
  tagRequestBody(WS_METHODS.serversImportPreview, EmptyServersInput),
  tagRequestBody(WS_METHODS.serversImportApply, ServerImportApplyInput),
  tagRequestBody(WS_METHODS.serversCheckCapabilities, EmptyServersInput),
  tagRequestBody(WS_METHODS.serversListLocalKeys, EmptyServersInput),
  tagRequestBody(WS_METHODS.serversResolveCommand, ServerResolveCommandInput),
  tagRequestBody(WS_METHODS.serversListCommands, ServerListCommandsInput),
  tagRequestBody(WS_METHODS.subscribeServerEvents, EmptyServersInput),

  // Automation methods
  tagRequestBody(WS_METHODS.automationList, AutomationListInput),
  tagRequestBody(WS_METHODS.automationCreate, AutomationCreateInput),
  tagRequestBody(WS_METHODS.automationUpdate, AutomationUpdateInput),
  tagRequestBody(WS_METHODS.automationDelete, AutomationDeleteInput),
  tagRequestBody(WS_METHODS.automationRunNow, AutomationRunNowInput),
  tagRequestBody(WS_METHODS.automationCancelRun, AutomationCancelRunInput),
  tagRequestBody(WS_METHODS.automationMarkRunRead, AutomationMarkRunReadInput),
  tagRequestBody(WS_METHODS.automationArchiveRun, AutomationArchiveRunInput),
  tagRequestBody(WS_METHODS.automationWebhookEnable, AutomationWebhookEnableInput),
  tagRequestBody(WS_METHODS.automationWebhookDisable, AutomationWebhookDisableInput),
  tagRequestBody(WS_METHODS.automationWebhookStatus, AutomationWebhookStatusInput),
  tagRequestBody(WS_METHODS.subscribeAutomationEvents, Schema.Struct({})),
]);

export const WebSocketRequest = Schema.Struct({
  id: TrimmedNonEmptyString,
  body: WebSocketRequestBody,
});
export type WebSocketRequest = typeof WebSocketRequest.Type;

export const WebSocketResponse = Schema.Struct({
  id: TrimmedNonEmptyString,
  result: Schema.optional(Schema.Unknown),
  error: Schema.optional(
    Schema.Struct({
      message: Schema.String,
    }),
  ),
});
export type WebSocketResponse = typeof WebSocketResponse.Type;

export const WsPushSequence = NonNegativeInt;
export type WsPushSequence = typeof WsPushSequence.Type;

export const WsWelcomePayload = Schema.Struct({
  cwd: TrimmedNonEmptyString,
  homeDir: Schema.optional(TrimmedNonEmptyString),
  chatWorkspaceRoot: Schema.optional(TrimmedNonEmptyString),
  studioWorkspaceRoot: Schema.optional(TrimmedNonEmptyString),
  projectName: TrimmedNonEmptyString,
  bootstrapProjectId: Schema.optional(ProjectId),
  bootstrapThreadId: Schema.optional(ThreadId),
});
export type WsWelcomePayload = typeof WsWelcomePayload.Type;

export interface WsPushPayloadByChannel {
  readonly [COMPUTER_WS_CHANNELS.event]: typeof ComputerEvent.Type;
  readonly [WS_CHANNELS.serverWelcome]: WsWelcomePayload;
  readonly [WS_CHANNELS.serverMaintenanceUpdated]: ServerLifecycleStreamEvent;
  readonly [WS_CHANNELS.serverConfigUpdated]: typeof ServerConfigUpdatedPayload.Type;
  readonly [WS_CHANNELS.serverProviderStatusesUpdated]: typeof ServerProviderStatusesUpdatedPayload.Type;
  readonly [WS_CHANNELS.serverSettingsUpdated]: typeof ServerSettingsUpdatedPayload.Type;
  readonly [WS_CHANNELS.automationEvent]: typeof AutomationStreamEvent.Type;
  readonly [WS_CHANNELS.serverEvent]: typeof ServerCommandStreamEvent.Type;
  readonly [WS_CHANNELS.groupEvent]: typeof GroupEvent.Type;
  readonly [WS_CHANNELS.gitActionProgress]: typeof GitActionProgressEvent.Type;
  readonly [WS_CHANNELS.terminalEvent]: typeof TerminalEvent.Type;
  readonly [WS_CHANNELS.projectDevServerEvent]: typeof ProjectDevServerEvent.Type;
  readonly [WS_CHANNELS.workDocumentRenderEvent]: typeof DocumentRenderEvent.Type;
  readonly [WS_CHANNELS.localModelEvent]: typeof LocalModelEvent.Type;
  readonly [WS_CHANNELS.aiDetectorEvent]: typeof AiDetectorEvent.Type;
  readonly [WS_CHANNELS.dictationEvent]: typeof DictationEvent.Type;
  readonly [ORCHESTRATION_WS_CHANNELS.domainEvent]: OrchestrationEvent;
  readonly [ORCHESTRATION_WS_CHANNELS.shellEvent]: OrchestrationShellStreamItem;
  readonly [ORCHESTRATION_WS_CHANNELS.threadEvent]: OrchestrationThreadStreamItem;
}

export type WsPushChannel = keyof WsPushPayloadByChannel;
export type WsPushData<C extends WsPushChannel> = WsPushPayloadByChannel[C];

const makeWsPushSchema = <const Channel extends string, Payload extends Schema.Schema<any>>(
  channel: Channel,
  payload: Payload,
) =>
  Schema.Struct({
    type: Schema.Literal("push"),
    sequence: WsPushSequence,
    channel: Schema.Literal(channel),
    data: payload,
  });

export const WsPushServerWelcome = makeWsPushSchema(WS_CHANNELS.serverWelcome, WsWelcomePayload);
export const WsPushServerMaintenanceUpdated = makeWsPushSchema(
  WS_CHANNELS.serverMaintenanceUpdated,
  ServerLifecycleStreamEvent,
);
export const WsPushServerConfigUpdated = makeWsPushSchema(
  WS_CHANNELS.serverConfigUpdated,
  ServerConfigUpdatedPayload,
);
export const WsPushServerProviderStatusesUpdated = makeWsPushSchema(
  WS_CHANNELS.serverProviderStatusesUpdated,
  ServerProviderStatusesUpdatedPayload,
);
export const WsPushServerSettingsUpdated = makeWsPushSchema(
  WS_CHANNELS.serverSettingsUpdated,
  ServerSettingsUpdatedPayload,
);
export const WsPushAutomationEvent = makeWsPushSchema(
  WS_CHANNELS.automationEvent,
  AutomationStreamEvent,
);
export const WsPushServerEvent = makeWsPushSchema(
  WS_CHANNELS.serverEvent,
  ServerCommandStreamEvent,
);
export const WsPushGroupEvent = makeWsPushSchema(WS_CHANNELS.groupEvent, GroupEvent);
export const WsPushGitActionProgress = makeWsPushSchema(
  WS_CHANNELS.gitActionProgress,
  GitActionProgressEvent,
);
export const WsPushTerminalEvent = makeWsPushSchema(WS_CHANNELS.terminalEvent, TerminalEvent);
export const WsPushProjectDevServerEvent = makeWsPushSchema(
  WS_CHANNELS.projectDevServerEvent,
  ProjectDevServerEvent,
);
export const WsPushWorkDocumentRenderEvent = makeWsPushSchema(
  WS_CHANNELS.workDocumentRenderEvent,
  DocumentRenderEvent,
);
export const WsPushLocalModelEvent = makeWsPushSchema(WS_CHANNELS.localModelEvent, LocalModelEvent);
export const WsPushAiDetectorEvent = makeWsPushSchema(WS_CHANNELS.aiDetectorEvent, AiDetectorEvent);
export const WsPushDictationEvent = makeWsPushSchema(WS_CHANNELS.dictationEvent, DictationEvent);
export const WsPushOrchestrationDomainEvent = makeWsPushSchema(
  ORCHESTRATION_WS_CHANNELS.domainEvent,
  OrchestrationEvent,
);
export const WsPushOrchestrationShellEvent = makeWsPushSchema(
  ORCHESTRATION_WS_CHANNELS.shellEvent,
  OrchestrationShellStreamItem,
);
export const WsPushOrchestrationThreadEvent = makeWsPushSchema(
  ORCHESTRATION_WS_CHANNELS.threadEvent,
  OrchestrationThreadStreamItem,
);

export const WsPushComputerEvent = makeWsPushSchema(COMPUTER_WS_CHANNELS.event, ComputerEvent);
export const WsPushChannelSchema = Schema.Literals([
  COMPUTER_WS_CHANNELS.event,
  WS_CHANNELS.gitActionProgress,
  WS_CHANNELS.serverWelcome,
  WS_CHANNELS.serverMaintenanceUpdated,
  WS_CHANNELS.serverConfigUpdated,
  WS_CHANNELS.serverProviderStatusesUpdated,
  WS_CHANNELS.serverSettingsUpdated,
  WS_CHANNELS.automationEvent,
  WS_CHANNELS.serverEvent,
  WS_CHANNELS.groupEvent,
  WS_CHANNELS.terminalEvent,
  WS_CHANNELS.projectDevServerEvent,
  WS_CHANNELS.workDocumentRenderEvent,
  WS_CHANNELS.localModelEvent,
  WS_CHANNELS.aiDetectorEvent,
  WS_CHANNELS.dictationEvent,
  ORCHESTRATION_WS_CHANNELS.domainEvent,
  ORCHESTRATION_WS_CHANNELS.shellEvent,
  ORCHESTRATION_WS_CHANNELS.threadEvent,
]);
export type WsPushChannelSchema = typeof WsPushChannelSchema.Type;

export const WsPush = Schema.Union([
  WsPushComputerEvent,
  WsPushServerWelcome,
  WsPushServerMaintenanceUpdated,
  WsPushServerConfigUpdated,
  WsPushServerProviderStatusesUpdated,
  WsPushServerSettingsUpdated,
  WsPushAutomationEvent,
  WsPushServerEvent,
  WsPushGroupEvent,
  WsPushGitActionProgress,
  WsPushTerminalEvent,
  WsPushProjectDevServerEvent,
  WsPushWorkDocumentRenderEvent,
  WsPushLocalModelEvent,
  WsPushAiDetectorEvent,
  WsPushDictationEvent,
  WsPushOrchestrationDomainEvent,
  WsPushOrchestrationShellEvent,
  WsPushOrchestrationThreadEvent,
]);
export type WsPush = typeof WsPush.Type;

export type WsPushMessage<C extends WsPushChannel> = Extract<WsPush, { channel: C }>;

export const WsPushEnvelopeBase = Schema.Struct({
  type: Schema.Literal("push"),
  sequence: WsPushSequence,
  channel: WsPushChannelSchema,
  data: Schema.Unknown,
});
export type WsPushEnvelopeBase = typeof WsPushEnvelopeBase.Type;

// ── Union of all server → client messages ─────────────────────────────

export const WsResponse = Schema.Union([WebSocketResponse, WsPush]);
export type WsResponse = typeof WsResponse.Type;
