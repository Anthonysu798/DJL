import type { PastChatsSyncResult } from "./historyImport";
import type {
  DesktopAppSnapCapture,
  DesktopAppSnapPermissionKind,
  DesktopAppSnapState,
  DesktopAppSnapShortcut,
  DesktopAppSnapShortcutAvailability,
  DesktopAppSnapShortcutUpdateResult,
  DesktopAppSnapWindowEntry,
  DesktopAppSnapSettingsPane,
  DesktopAppSnapPermissionGuideState,
  DesktopAppSnapErrorEvent,
} from "./desktopComputerSetup";
import type { ComputerUseRequest, ComputerUseResponse } from "./computerUse";
import type {
  DesktopComputerOverlayPreferences,
  DesktopComputerPermissions,
} from "./agentComputer";
import type {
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
import type {
  CodingPlanConnectInput,
  CodingPlanConnectResult,
  CodingPlanIdInput,
  CodingPlansListResult,
} from "./codingPlans";
import type {
  CliAccountAddInput,
  CliAccountRemoveInput,
  CliAccountSetActiveInput,
  CliAccountSummary,
  CliAccountsListResult,
  CliAccountsUsageInput,
  CliAccountsUsageResult,
} from "./cliAccounts";
import type {
  SkillsStoreChangeResult,
  SkillsStorePreview,
  SkillsStorePreviewInput,
  SkillsStoreSearchInput,
  SkillsStoreSearchResultList,
  SkillsStoreSkillInput,
  SkillsStoreSnapshot,
} from "./skillsStore";
import type {
  CloudAccountStatus,
  CloudBrowserSignInCompleteInput,
  CloudBrowserSignInStartResult,
  CloudSignInPollInput,
  CloudSignInPollResult,
  CloudSignInStartResult,
} from "./cloud";
import type {
  AuthBearerBootstrapResult,
  AuthBootstrapInput,
  AuthBootstrapResult,
  AuthClientSession,
  AuthCreatePairingCredentialInput,
  AuthPairingCredentialResult,
  AuthPairingLink,
  AuthRevokeClientSessionInput,
  AuthRevokePairingLinkInput,
  AuthSessionState,
  AuthWebSocketTokenResult,
} from "./auth";
import type {
  BrowserAnnotationCaptureMetadata,
  BrowserAnnotationCaptureInput,
  BrowserAnnotationCommandInput,
  BrowserAnnotationEvent,
} from "./browserAnnotations";
import type {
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
import type { AppLocale, AppLocalePreference } from "./locale";
import type {
  DesktopMachinesState,
  DesktopMachineSshServer,
  MachineAccessAddressesResult,
  MachineAccessCreateLinkInput,
  MachineAccessLinkCreated,
  MachineAccessListResult,
  MachineHostCapabilities,
  MachineSshDesktopInspectResult,
  MachineSshJobsResult,
  MachineSshToolId,
  MachineSshToolsResult,
  MachinePhonePairing,
} from "./machines";
import type {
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
  ServerRecord,
  ServerResolveCommandInput,
  ServerRefreshStatsResult,
  ServerTrustHostKeyInput,
  ServerUpdateInput,
} from "./servers";
import type {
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
  GroupInviteGuestInput,
  GroupMissionRemoveStepInput,
  GroupUpdateGuestInput,
  GroupMissionStartInput,
  GroupReactInput,
  GroupUpdateInput,
  GroupUpdateMemberInput,
} from "./groups";
import {
  Bot,
  BotApproval,
  BotApprovalResolveInput,
  BotApprovalsListResult,
  BusinessProfile,
  BotCreateInput,
  BotDeleteResult,
  BotCatalog,
  BotExportResult,
  BotHome,
  BotImportPreviewResult,
  BotImportSource,
  BotListResult,
  BotMemoryHistoryResult,
  BotOutputsResult,
  BotRef,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BotWriteMemoryInput,
} from "./bots";
import type {
  GitCheckoutInput,
  GitActionProgressEvent,
  GitCreateBranchInput,
  GitCreateDetachedWorktreeInput,
  GitCreateDetachedWorktreeResult,
  GitHubRepositoryInput,
  GitHubRepositoryResult,
  GitHandoffThreadInput,
  GitHandoffThreadResult,
  GitPreparePullRequestThreadInput,
  GitPreparePullRequestThreadResult,
  GitPullRequestRefInput,
  GitPullRequestSnapshotInput,
  GitPullRequestSnapshotResult,
  GitMergePullRequestInput,
  GitMergePullRequestResult,
  GitDeletePullRequestBranchInput,
  GitDeletePullRequestBranchResult,
  GitCreateWorktreeInput,
  GitCreateWorktreeResult,
  GitInitInput,
  GitListBranchesInput,
  GitListBranchesResult,
  GitPullInput,
  GitPullResult,
  GitReadWorkingTreeDiffInput,
  GitReadWorkingTreeDiffResult,
  GitRemoveIndexLockInput,
  GitRemoveWorktreeInput,
  GitResolvePullRequestResult,
  GitRunStackedActionInput,
  GitRunStackedActionResult,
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
import type {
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
import type { FilesystemBrowseInput, FilesystemBrowseResult } from "./filesystem";
import type { StudioListThreadOutputsInput, StudioListThreadOutputsResult } from "./studio";
import type {
  SitesListResult,
  SitesNameInput,
  SitesNameResult,
  SitesProjectStatus,
  SitesPublishInput,
  SitesPublishResult,
  SitesThreadInput,
  SitesUnpublishInput,
} from "./sites";
import type {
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
import type {
  ServerConfig,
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
  ServerGetSettingsResult,
  ServerListLocalServersResult,
  ServerListWorktreesResult,
  ServerProviderUpdateInput,
  ServerProviderUpdateResult,
  ServerRefreshProvidersResult,
  ServerStopLocalServerInput,
  ServerStopLocalServerResult,
  ServerUpdateSettingsInput,
  ServerUpdateSettingsResult,
  ServerUpsertKeybindingInput,
  ServerUpsertKeybindingResult,
  ServerVoiceTranscriptionInput,
  ServerVoiceTranscriptionResult,
} from "./server";
import type {
  TerminalAckOutputInput,
  TerminalClearInput,
  TerminalCloseInput,
  TerminalEvent,
  TerminalOpenInput,
  TerminalResizeInput,
  TerminalRestartInput,
  TerminalSessionSnapshot,
  TerminalWriteInput,
} from "./terminal";
import type {
  ClientOrchestrationCommand,
  OrchestrationGetMessagePageInput,
  OrchestrationMessagePage,
  OrchestrationGetFullThreadDiffInput,
  OrchestrationGetFullThreadDiffResult,
  OrchestrationImportThreadInput,
  OrchestrationImportThreadResult,
  OrchestrationGetTurnDiffInput,
  OrchestrationGetTurnDiffResult,
  OrchestrationEvent,
  OrchestrationReadModel,
  OrchestrationShellSnapshot,
  OrchestrationShellStreamItem,
  OrchestrationSubscribeThreadInput,
  OrchestrationThreadStreamItem,
  ProjectMemoryDeleteInput,
  ProjectMemoryItem,
  ProjectMemoryListInput,
  ProjectMemoryListResult,
  ProjectMemoryRenameInput,
  ProjectMemorySaveInput,
} from "./orchestration";
import { EditorId } from "./editor";
import type { ThreadId } from "./baseSchemas";
import type {
  ProviderComposerCapabilities,
  ProviderGetComposerCapabilitiesInput,
  ProviderListAgentsInput,
  ProviderListAgentsResult,
  ProviderListCommandsInput,
  ProviderListCommandsResult,
  ProviderListModelsInput,
  ProviderListModelsResult,
  OpenCodeListModelProvidersInput,
  OpenCodeListModelProvidersResult,
  ProviderListPluginsInput,
  ProviderListPluginsResult,
  ProviderListSkillsInput,
  ProviderListSkillsResult,
  ProviderSkillsCatalogInput,
  ProviderSkillsCatalogResult,
  ProviderReadPluginInput,
  ProviderReadPluginResult,
} from "./providerDiscovery";
import type { ProviderCompactThreadInput, ProviderSessionStartInput } from "./provider";
import type {
  StatsGetProfileStatsInput,
  StatsGetProfileStatsResult,
  StatsGetProfileTokenStatsInput,
  StatsGetProfileTokenStatsResult,
  StatsGetRecentStartupsInput,
  StatsGetRecentStartupsResult,
} from "./stats";
import type {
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
import type {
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
import type {
  AiDetectorCancelInstallInput,
  AiDetectorEvent,
  AiDetectorInstallModelInput,
  AiDetectorRemoveModelInput,
  AiDetectorState,
} from "./aiDetector";
import type {
  DictationEvent,
  DictationInstallInput,
  DictationRemoveModelInput,
  DictationStatus,
  DictationTranscribeInput,
  DictationTranscribeResult,
} from "./dictation";
import type {
  VoiceBrainModelsInput,
  VoiceBrainModelsResult,
  VoiceConnectKeyInput,
  VoiceEndCallInput,
  ClaudeCallControlInput,
  ClaudeCallEvent,
  ClaudeCallInput,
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

export interface ContextMenuItem<T extends string = string> {
  id: T;
  label: string;
  /** Starts a new visual group before this actionable row. */
  separatorBefore?: boolean;
  destructive?: boolean;
}

export type DesktopUpdateStatus =
  | "disabled"
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "downloaded"
  | "error";

export type DesktopRuntimeArch = "arm64" | "x64" | "other";
export type DesktopTheme = "light" | "dark" | "system";

/** Largest desktop blur radius the translucent window shell accepts, in points. */
export const DESKTOP_WINDOW_BLUR_RADIUS_MAX = 64;
/** Smallest one: an unblurred desktop behind a clear window reads as a hole, not as glass. */
export const DESKTOP_WINDOW_BLUR_RADIUS_MIN = 1;

/**
 * Window backing the renderer asks for. `translucent` removes macOS vibrancy and sets the
 * desktop blur to `blurRadius`; `opaque` restores vibrancy and ignores `blurRadius`.
 */
export interface DesktopWindowMaterial {
  material: "opaque" | "translucent";
  blurRadius: number;
}

/**
 * How the desktop window backs the translucent shell. `native`: macOS vibrancy with the
 * adjustable desktop blur (`setWindowMaterial`).
 */
export type DesktopWindowTranslucency = "native";

export interface DesktopRuntimeInfo {
  hostArch: DesktopRuntimeArch;
  appArch: DesktopRuntimeArch;
  runningUnderArm64Translation: boolean;
}

export interface DesktopUpdateState {
  enabled: boolean;
  status: DesktopUpdateStatus;
  currentVersion: string;
  hostArch: DesktopRuntimeArch;
  appArch: DesktopRuntimeArch;
  runningUnderArm64Translation: boolean;
  availableVersion: string | null;
  downloadedVersion: string | null;
  downloadPercent: number | null;
  checkedAt: string | null;
  message: string | null;
  errorContext: "check" | "download" | "install" | null;
  canRetry: boolean;
  installFailureCount: number;
  // Public URL where the user can manually download the release when the
  // in-app updater cannot apply it (silent installer failure, unsigned build,
  // read-only install location, unsupported platform). Null when no GitHub
  // update source is configured.
  releaseUrl: string | null;
}

export interface DesktopUpdateActionResult {
  accepted: boolean;
  completed: boolean;
  state: DesktopUpdateState;
}

export interface BrowserTabState {
  id: string;
  url: string;
  title: string;
  status: "live" | "suspended";
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  faviconUrl: string | null;
  lastCommittedUrl: string | null;
  lastError: string | null;
}

export interface ThreadBrowserState {
  threadId: ThreadId;
  version: number;
  open: boolean;
  activeTabId: string | null;
  tabs: BrowserTabState[];
  lastError: string | null;
}

export interface BrowserOpenInput {
  threadId: ThreadId;
  initialUrl?: string;
}

export interface BrowserThreadInput {
  threadId: ThreadId;
}

export interface BrowserTabInput {
  threadId: ThreadId;
  tabId: string;
}

export interface BrowserNavigateInput {
  threadId: ThreadId;
  tabId?: string;
  url: string;
}

export interface BrowserNewTabInput {
  threadId: ThreadId;
  url?: string;
  activate?: boolean;
}

export interface BrowserPanelBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BrowserSetPanelBoundsInput {
  threadId: ThreadId;
  bounds: BrowserPanelBounds | null;
  surface?: "native" | "renderer";
}

export interface BrowserAttachWebviewInput extends BrowserTabInput {
  webContentsId: number;
}

export interface BrowserDetachWebviewInput extends BrowserTabInput {
  webContentsId: number;
}

export interface BrowserCaptureScreenshotResult {
  name: string;
  mimeType: "image/png";
  sizeBytes: number;
  bytes: Uint8Array;
}

export interface BrowserAnnotationCaptureResult
  extends BrowserCaptureScreenshotResult, BrowserAnnotationCaptureMetadata {}

export interface BrowserExecuteCdpInput extends BrowserTabInput {
  method: string;
  params?: Record<string, unknown>;
}

// Pushed from the desktop main process when the in-app browser copy-link chord fires
// while the native page (not the React chrome) holds keyboard focus.
export interface BrowserCopyLinkEvent {
  threadId: ThreadId;
  url: string;
}

export interface DesktopNotificationInput {
  title: string;
  body?: string;
  silent?: boolean;
  threadId?: ThreadId;
}

export type DesktopRemoteGatewayStatus =
  | "disabled"
  | "unavailable"
  | "starting"
  | "ready"
  | "connected"
  | "offline"
  | "error";

/** Sanitized desktop-to-renderer state. Secrets and private keys never cross IPC. */
export interface DesktopRemoteGatewayState {
  enabled: boolean;
  configured: boolean;
  status: DesktopRemoteGatewayStatus;
  pairingPayloadJson: string | null;
  pairingCode: string | null;
  pairingExpiresAt: number | null;
  computerName: string | null;
  phoneFingerprint: string | null;
  phoneDeviceKind: string | null;
  message: string | null;
  /** "relay": through DJL's relay server. "lan": the phone connects straight to this computer. */
  mode?: DesktopRemoteMode;
  /** LAN mode: the address the QR points the phone at. */
  lanAddress?: string | null;
  /** LAN mode: the ws:// URL the phone connects to. */
  lanEndpoint?: string | null;
}

export type DesktopRemoteMode = "relay" | "lan";

/** An address of this computer, offered for LAN mode. */
export interface DesktopRemoteNetworkInterface {
  address: string;
  /** The OS interface name, such as en0 or utun4. */
  name: string;
  /** "tailscale" works from anywhere; "lan" only on the same Wi-Fi; "bridge" is a VM network. */
  kind: "tailscale" | "lan" | "bridge";
}

/** Tailscale on this computer, for LAN mode's "use DJL anywhere" setup. */
export interface DesktopTailscaleStatus {
  installed: boolean;
  /** This computer's Tailscale address once it is signed in and connected; otherwise null. */
  address: string | null;
}

/** When DJL may stop this computer from idle-sleeping so a paired phone can reach it. */
export type DesktopRemoteKeepAwakeMode = "never" | "pluggedIn" | "always";

export interface DesktopRemoteReachabilityState {
  keepAwake: DesktopRemoteKeepAwakeMode;
  openAtLogin: boolean;
  /** Start at login needs an installed app on macOS or Windows. */
  openAtLoginSupported: boolean;
  /** DJL is holding the computer awake right now. */
  stayingAwake: boolean;
  onBattery: boolean;
}

/** One invited guest the desktop should hold a relay connection open for. */
export interface DesktopGroupGuestInvite {
  guestId: string;
  groupId: string;
  /** The group's thread, which the guest's connection is limited to. */
  threadId: string;
  groupName: string;
  name: string;
  role: "viewer" | "chat" | "agent";
}

export type DesktopGroupGuestLinkStatus =
  | "starting"
  | "waiting"
  | "connected"
  | "offline"
  | "error";

/** The live state of one guest's connection. Keys and secrets never cross IPC. */
export interface DesktopGroupGuestLink {
  guestId: string;
  groupId: string;
  status: DesktopGroupGuestLinkStatus;
  /** The code the guest types into the DJL phone app, while it is valid. */
  pairingCode: string | null;
  /** The same invite as a QR payload. */
  pairingPayloadJson: string | null;
  pairingExpiresAt: number | null;
  message: string | null;
}

export type DesktopAgentLinkStatus = "connecting" | "connected" | "offline" | "refused";

/** One of this computer's agents, lent to someone else's Multi agents group. */
export interface DesktopAgentLink {
  id: string;
  /** Which agent is lent (a group member provider) and the model it answers with. */
  provider: string;
  model: string | null;
  status: DesktopAgentLinkStatus;
  /** The other person's group, as their computer names it; null until first connected. */
  hostName: string | null;
  groupName: string | null;
  /** The name the agent has in that group. */
  handle: string | null;
  /** The agent is answering a message right now. */
  busy: boolean;
  message: string | null;
  createdAt: number;
}

export interface DesktopWindowState {
  isMaximized: boolean;
  isFullscreen: boolean;
}

export interface DjlStorageSnapshot {
  readonly version: 1;
  readonly exportedAt: string;
  readonly entries: Readonly<Record<string, string>>;
}

export interface DesktopBuildInfo {
  readonly kind: "packaged" | "development";
  readonly version: string | null;
  readonly commit: string | null;
}

export interface DesktopComputerPreviewFrame {
  readonly windowId: number;
  readonly seq: number;
  readonly jpeg: Uint8Array;
}
export interface DesktopAgentCursorStyle {
  readonly fill?: string;
  readonly rim?: string;
  readonly shadow?: string;
}

/** The floating call bar's content while a voice call runs. */
export interface VoiceWidgetCallBar {
  readonly status: string;
  readonly muted: boolean;
  /** Whether the wave moves (DJL is listening or talking). */
  readonly live: boolean;
  readonly labels: {
    readonly open: string;
    readonly mute: string;
    readonly unmute: string;
    readonly end: string;
  };
}

export interface DesktopBridge {
  computerPreview?: {
    onFrame: (listener: (frame: DesktopComputerPreviewFrame) => void) => () => void;
  };
  appSnap?: {
    captureCurrentApp: (requestId: string) => Promise<DesktopAppSnapCapture>;
    cancelCapture: (requestId: string) => Promise<void>;
    getState: (
      permissions?: readonly DesktopAppSnapPermissionKind[],
    ) => Promise<DesktopAppSnapState>;
    setEnabled: (enabled: boolean) => Promise<DesktopAppSnapState>;
    checkShortcut: (
      shortcut: DesktopAppSnapShortcut,
    ) => Promise<DesktopAppSnapShortcutAvailability>;
    setShortcut: (shortcut: DesktopAppSnapShortcut) => Promise<DesktopAppSnapShortcutUpdateResult>;
    requestPermissions: (
      permissions?: readonly DesktopAppSnapPermissionKind[],
    ) => Promise<DesktopAppSnapState>;
    /**
     * Reads current grants without prompting, then walks the floating permission
     * coach through each pane still missing a grant — opening its System
     * Settings page and raising that pane's prompt as each step begins, so macOS
     * never shows several permission dialogs at once.
     */
    startPermissionSetup: (
      permissions: readonly DesktopAppSnapPermissionKind[],
    ) => Promise<DesktopAppSnapState>;
    listPendingCaptures: () => Promise<DesktopAppSnapCapture[]>;
    acknowledgeCapture: (captureId: string) => Promise<void>;
    listWindows: () => Promise<DesktopAppSnapWindowEntry[]>;
    captureWindow: (input: { windowId: number }) => Promise<DesktopAppSnapCapture>;
    openPermissionSettings: (pane: DesktopAppSnapSettingsPane) => Promise<boolean>;
    restartApp: () => Promise<void>;
    showPermissionGuide: (pane: DesktopAppSnapSettingsPane) => Promise<void>;
    hidePermissionGuide: () => Promise<void>;
    onPermissionGuideState: (
      listener: (state: DesktopAppSnapPermissionGuideState) => void,
    ) => () => void;
    onCaptured: (listener: (capture: DesktopAppSnapCapture) => void) => () => void;
    onError: (listener: (error: DesktopAppSnapErrorEvent) => void) => () => void;
    onState: (listener: (state: DesktopAppSnapState) => void) => () => void;
  };
  notifyReady?: () => void;
  /** Reports a startup stage for the desktop startup timeline. */
  markStartup?: (name: string) => void;
  getWsUrl: () => string | null;
  /** Opaque backend-profile identity for small local startup drafts and snapshots. */
  getStartupScope?: () => string;
  getBuildInfo: () => DesktopBuildInfo;
  locale: {
    getPreferredSystemLanguages: () => readonly string[];
    applyPreference: (preference: AppLocalePreference) => Promise<AppLocale>;
  };
  pickFolder: () => Promise<string | null>;
  saveFile?: (input: {
    defaultFilename: string;
    contents: string;
    filters?: ReadonlyArray<{ name: string; extensions: ReadonlyArray<string> }>;
  }) => Promise<string | null>;
  confirm: (message: string) => Promise<boolean>;
  setTheme: (theme: DesktopTheme) => Promise<void>;
  /** macOS only; resolves false when the adjustable blur is unavailable. */
  setWindowMaterial?: (input: DesktopWindowMaterial) => Promise<boolean>;
  /**
   * PNG of a region of this window, exactly as shown (canvases, iframes and scroll included),
   * in device-independent pixels. Used to send an annotated file view to the chat.
   */
  captureWindowRegion?: (rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => Promise<Uint8Array | null>;
  /** Set when the desktop window was created see-through (macOS). Absent elsewhere. */
  windowTranslucency?: DesktopWindowTranslucency;
  showContextMenu: <T extends string>(
    items: readonly ContextMenuItem<T>[],
    position?: { x: number; y: number },
  ) => Promise<T | null>;
  openExternal: (url: string) => Promise<boolean>;
  /** Opens the OS privacy page where the user can allow DJL to use the microphone. */
  openMicrophoneSettings?: () => Promise<boolean>;
  printPdf?: (url: string) => Promise<boolean>;
  openPath?: (path: string) => Promise<void>;
  showInFolder: (path: string) => Promise<void>;
  shell?: {
    openPath?: (path: string) => Promise<void>;
    showInFolder: (path: string) => Promise<void>;
  };
  clipboard?: {
    writeImagePngDataUrl: (dataUrl: string) => Promise<boolean>;
  };
  /** The floating widget shown while DJL is minimised, and a call's need to stay awake. */
  voiceWidget?: {
    update: (wishes: {
      readonly enabled: boolean;
      readonly inCall: boolean;
      /** During a call: what the floating call bar shows, already in the person's language. */
      readonly bar?: VoiceWidgetCallBar;
    }) => Promise<void>;
  };
  windowControls?: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<DesktopWindowState>;
    close: () => Promise<void>;
    getState: () => Promise<DesktopWindowState>;
    onState: (listener: (state: DesktopWindowState) => void) => () => void;
  };
  /** Global shell owners declare their actions to receive commands that arrived before mount.
   * Live events remain broadcasts; terminal/browser/notification actions are never buffered.
   */
  onMenuAction: (listener: (action: string) => void, actions?: readonly string[]) => () => void;
  /**
   * `djl://auth/callback` deep links (browser sign-in). Delivers a callback that
   * arrived before the listener was attached, and each callback only once.
   */
  onCloudAuthCallback?: (
    listener: (callback: CloudBrowserSignInCompleteInput) => void,
  ) => () => void;
  /** Current `webContents` page zoom (1 = 100%). Used to keep macOS traffic-light gutter aligned. */
  getZoomFactor: () => number;
  onZoomFactorChange: (listener: (zoomFactor: number) => void) => () => void;
  getUpdateState: () => Promise<DesktopUpdateState>;
  checkForUpdates: () => Promise<DesktopUpdateState>;
  downloadUpdate: () => Promise<DesktopUpdateActionResult>;
  installUpdate: () => Promise<DesktopUpdateActionResult>;
  onUpdateState: (listener: (state: DesktopUpdateState) => void) => () => void;
  notifications: {
    isSupported: () => Promise<boolean>;
    show: (input: DesktopNotificationInput) => Promise<boolean>;
  };
  /**
   * Remote DJL machines. Electron main owns the list and which machine the windows show;
   * switching reloads every DJL window onto that machine's backend.
   */
  machines: {
    getState: () => Promise<DesktopMachinesState>;
    /** Saved SSH servers from this computer's own backend (Settings › Servers). */
    listSshServers: () => Promise<ReadonlyArray<DesktopMachineSshServer>>;
    /** Installs DJL on the server over SSH, starts it, and saves it as a machine. */
    addSsh: (input: { serverId: string; name?: string }) => Promise<DesktopMachinesState>;
    /** Pairs with a `djl://machine?…` access link and saves the machine. */
    addLink: (input: { link: string; name?: string }) => Promise<DesktopMachinesState>;
    rename: (input: { id: string; name: string }) => Promise<DesktopMachinesState>;
    remove: (id: string) => Promise<DesktopMachinesState>;
    /** Shows the machine in every DJL window ("local" is this computer). */
    switchTo: (id: string) => Promise<DesktopMachinesState>;
    connect: (id: string) => Promise<DesktopMachinesState>;
    /** SSH machines: install this desktop's version on the host and restart it. */
    update: (id: string) => Promise<DesktopMachinesState>;
    restart: (id: string) => Promise<DesktopMachinesState>;
    stop: (id: string) => Promise<DesktopMachinesState>;
    logs: (id: string) => Promise<string>;
    /** SSH machines: Node.js, npm, git and the agent CLIs on the host. */
    tools: (id: string) => Promise<MachineSshToolsResult>;
    /** SSH machines: installs agent tools on the host without sudo (git needs it). */
    installTools: (input: {
      id: string;
      tools: ReadonlyArray<MachineSshToolId>;
    }) => Promise<MachineSshToolsResult>;
    /** SSH machines: Take control. What the host is and whether its desktop is set up. */
    desktop: (id: string) => Promise<MachineSshDesktopInspectResult>;
    /** Installs KasmVNC + XFCE; `sudoPassword` only when sudo asks for one (never stored). */
    installDesktop: (input: {
      id: string;
      sudoPassword?: string;
    }) => Promise<MachineSshDesktopInspectResult>;
    /** Opens (or focuses) the Take control window. */
    openDesktop: (input: { id: string; title: string }) => Promise<void>;
    /** Closes the window and ends the desktop session on the host. */
    stopDesktop: (id: string) => Promise<void>;
    removeDesktop: (input: { id: string; sudoPassword?: string }) => Promise<void>;
    /** Setup jobs on SSH servers; they keep running while DJL is closed. */
    jobs: () => Promise<MachineSshJobsResult>;
    /** The app told the user how a job ended. */
    ackJob: (id: string) => Promise<void>;
    onState: (listener: (state: DesktopMachinesState) => void) => () => void;
    /**
     * Fires when the window must reconnect to another backend URL: a switch to `activeId`
     * (`newBackend`), or the active machine back on a new tunnel port. The page swaps in place;
     * main does not reload it.
     */
    onEndpointChanged?: (
      listener: (event: { activeId: string; newBackend: boolean }) => void,
    ) => () => void;
  };
  remote: {
    getState: () => Promise<DesktopRemoteGatewayState>;
    setEnabled: (enabled: boolean) => Promise<DesktopRemoteGatewayState>;
    refreshPairing: () => Promise<DesktopRemoteGatewayState>;
    resetPairing: () => Promise<DesktopRemoteGatewayState>;
    onState: (listener: (state: DesktopRemoteGatewayState) => void) => () => void;
    /** Switches between the DJL relay and a direct Wi-Fi/Tailscale connection. */
    setMode?: (mode: DesktopRemoteMode) => Promise<DesktopRemoteGatewayState>;
    /** This computer's addresses a phone could reach in LAN mode, best first. */
    listNetworkInterfaces?: () => Promise<DesktopRemoteNetworkInterface[]>;
    /** Which address the LAN-mode QR code points the phone at. */
    setLanAddress?: (address: string) => Promise<DesktopRemoteGatewayState>;
    /** Whether Tailscale is installed and connected on this computer. */
    getTailscaleStatus?: () => Promise<DesktopTailscaleStatus>;
    /** Opens Tailscale to sign in, or its official download page when it is not installed. */
    openTailscale?: () => Promise<DesktopTailscaleStatus>;
    /**
     * Tells the desktop which guests exist; it opens a connection for each new one and closes
     * the connections of guests no longer listed.
     */
    syncGroupGuests?: (guests: DesktopGroupGuestInvite[]) => Promise<DesktopGroupGuestLink[]>;
    /** A fresh invite code for a guest whose code expired or leaked. */
    renewGroupGuestInvite?: (guestId: string) => Promise<DesktopGroupGuestLink[]>;
    onGroupGuests?: (listener: (links: DesktopGroupGuestLink[]) => void) => () => void;
    /** The agents this computer lends to other people's groups. */
    listAgentLinks?: () => Promise<DesktopAgentLink[]>;
    /** Lends an agent to the group an invite code belongs to. Rejects with a readable reason. */
    joinGroupAsAgent?: (input: {
      code: string;
      provider: string;
      model: string | null;
    }) => Promise<DesktopAgentLink[]>;
    /** Takes a lent agent back and forgets the other person's group. */
    leaveAgentLink?: (id: string) => Promise<DesktopAgentLink[]>;
    onAgentLinks?: (listener: (links: DesktopAgentLink[]) => void) => () => void;
    getReachability?: () => Promise<DesktopRemoteReachabilityState>;
    setReachability?: (change: {
      keepAwake?: DesktopRemoteKeepAwakeMode;
      openAtLogin?: boolean;
    }) => Promise<DesktopRemoteReachabilityState>;
  };
  storageMigration: {
    readSnapshot: () => DjlStorageSnapshot | null;
    acknowledgeSnapshot: () => Promise<void>;
  };
  computer?:
    | {
        readonly engine?: "legacy" | "cua" | "agent-desktop";
        /** Accessibility and Screen Recording for DJL. Reading them never prompts. */
        getPermissions?: () => Promise<DesktopComputerPermissions>;
        /** Opens a System Settings privacy pane; DJL never changes a setting itself. */
        openPrivacyPane?: (pane: "accessibility" | "screen-recording") => Promise<void>;
        setOverlayPreferences?: (preferences: DesktopComputerOverlayPreferences) => Promise<void>;
        request: (input: {
          threadId: string;
          request: ComputerUseRequest;
        }) => Promise<ComputerUseResponse>;
        onEvent: (listener: () => void) => () => void;
        onThreadStopped?: (listener: (threadId: string) => void) => () => void;
        stopAll: () => Promise<void>;
        setCursorStyle?: (style: DesktopAgentCursorStyle | null) => Promise<void>;
      }
    | undefined;
  browser: {
    open: (input: BrowserOpenInput) => Promise<ThreadBrowserState>;
    close: (input: BrowserThreadInput) => Promise<ThreadBrowserState>;
    hide: (input: BrowserThreadInput) => Promise<void>;
    getState: (input: BrowserThreadInput) => Promise<ThreadBrowserState>;
    setPanelBounds: (input: BrowserSetPanelBoundsInput) => Promise<void>;
    attachWebview: (input: BrowserAttachWebviewInput) => Promise<ThreadBrowserState>;
    detachWebview: (input: BrowserDetachWebviewInput) => Promise<void>;
    copyLink: (input: BrowserTabInput) => Promise<void>;
    copyScreenshotToClipboard: (input: BrowserTabInput) => Promise<void>;
    captureScreenshot: (input: BrowserTabInput) => Promise<BrowserCaptureScreenshotResult>;
    annotationCommand: (input: BrowserAnnotationCommandInput) => Promise<void>;
    captureAnnotation: (
      input: BrowserAnnotationCaptureInput,
    ) => Promise<BrowserAnnotationCaptureResult>;
    executeCdp: (input: BrowserExecuteCdpInput) => Promise<unknown>;
    navigate: (input: BrowserNavigateInput) => Promise<ThreadBrowserState>;
    reload: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    goBack: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    goForward: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    newTab: (input: BrowserNewTabInput) => Promise<ThreadBrowserState>;
    closeTab: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    selectTab: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    openDevTools: (input: BrowserTabInput) => Promise<void>;
    onState: (listener: (state: ThreadBrowserState) => void) => () => void;
    onBrowserUseOpenPanelRequest: (listener: () => void) => () => void;
    onBrowserCopyLink: (listener: (event: BrowserCopyLinkEvent) => void) => () => void;
    onAnnotationEvent: (listener: (event: BrowserAnnotationEvent) => void) => () => void;
  };
}

export interface NativeApi {
  computer: import("./computerApi").ComputerApi &
    Omit<NonNullable<DesktopBridge["computer"]>, "onEvent">;
  dialogs: {
    pickFolder: () => Promise<string | null>;
    saveFile?: (input: {
      defaultFilename: string;
      contents: string;
      filters?: ReadonlyArray<{ name: string; extensions: ReadonlyArray<string> }>;
    }) => Promise<string | null>;
    confirm: (message: string) => Promise<boolean>;
  };
  terminal: {
    open: (input: TerminalOpenInput) => Promise<TerminalSessionSnapshot>;
    write: (input: TerminalWriteInput) => Promise<void>;
    ackOutput: (input: TerminalAckOutputInput) => Promise<void>;
    resize: (input: TerminalResizeInput) => Promise<void>;
    clear: (input: TerminalClearInput) => Promise<void>;
    restart: (input: TerminalRestartInput) => Promise<TerminalSessionSnapshot>;
    close: (input: TerminalCloseInput) => Promise<void>;
    onEvent: (callback: (event: TerminalEvent) => void) => () => void;
  };
  projects: {
    discoverScripts: (input: ProjectDiscoverScriptsInput) => Promise<ProjectDiscoverScriptsResult>;
    listDirectories: (input: ProjectListDirectoriesInput) => Promise<ProjectListDirectoriesResult>;
    searchEntries: (input: ProjectSearchEntriesInput) => Promise<ProjectSearchEntriesResult>;
    searchLocalEntries: (
      input: ProjectSearchLocalEntriesInput,
    ) => Promise<ProjectSearchLocalEntriesResult>;
    readFile: (input: ProjectReadFileInput) => Promise<ProjectReadFileResult>;
    createLocalFilePreviewGrant: (
      input: ProjectCreateLocalFilePreviewGrantInput,
    ) => Promise<ProjectCreateLocalFilePreviewGrantResult>;
    writeFile: (input: ProjectWriteFileInput) => Promise<ProjectWriteFileResult>;
    runDevServer: (input: ProjectRunDevServerInput) => Promise<ProjectRunDevServerResult>;
    stopDevServer: (input: ProjectStopDevServerInput) => Promise<ProjectStopDevServerResult>;
    listDevServers: () => Promise<ProjectListDevServersResult>;
    onDevServerEvent: (callback: (event: ProjectDevServerEvent) => void) => () => void;
  };
  filesystem: {
    browse: (input: FilesystemBrowseInput) => Promise<FilesystemBrowseResult>;
  };
  studio: {
    listThreadOutputs: (
      input: StudioListThreadOutputsInput,
    ) => Promise<StudioListThreadOutputsResult>;
  };
  localModels: {
    getSnapshot: () => Promise<LocalModelsSnapshot>;
    refresh: () => Promise<LocalModelsSnapshot>;
    startRuntime: (input: LocalModelRuntimeInput) => Promise<LocalModelsSnapshot>;
    installModel: (input: LocalModelInstallInput) => Promise<LocalModelInstallJob>;
    cancelInstall: (input: LocalModelCancelInstallInput) => Promise<LocalModelInstallJob>;
    startSetup: (input: LocalModelSetupInput) => Promise<LocalModelSetupJob>;
    retrySetup: (input: LocalModelSetupJobInput) => Promise<LocalModelSetupJob>;
    cancelSetup: (input: LocalModelSetupJobInput) => Promise<LocalModelSetupJob>;
    rerunCapabilityCheck: (input: LocalModelCapabilityCheckInput) => Promise<LocalModelsSnapshot>;
    removeModel: (input: LocalModelRemoveInput) => Promise<LocalModelsSnapshot>;
    /** Stops DJL's old runtime and deletes its folders (Settings › Local Models › Remove). */
    removeLegacyRuntime: () => Promise<LocalModelsSnapshot>;
    onEvent: (callback: (event: LocalModelEvent) => void) => () => void;
  };
  plugins: {
    getSnapshot: () => Promise<PluginsSnapshot>;
    install: (input: PluginIdInput) => Promise<PluginsSnapshot>;
    uninstall: (input: PluginIdInput) => Promise<PluginsSnapshot>;
    setEnabled: (input: PluginSetEnabledInput) => Promise<PluginsSnapshot>;
    connectApp: (input: PluginAppInput) => Promise<PluginConnectResult>;
    disconnectApp: (input: PluginAppInput) => Promise<PluginsSnapshot>;
    addCustomServer: (input: PluginCustomServerInput) => Promise<PluginsSnapshot>;
    createSkill: (input: PluginCreateSkillInput) => Promise<PluginCreateSkillResult>;
    saveAppToken: (input: PluginAppTokenInput) => Promise<PluginsSnapshot>;
    importManifest: (input: PluginImportInput) => Promise<PluginImportResult>;
    addMarketplace: (input: PluginMarketplaceInput) => Promise<PluginMarketplaceResult>;
    refreshMarketplace: (input: PluginSourceInput) => Promise<PluginMarketplaceResult>;
    removeMarketplace: (input: PluginSourceInput) => Promise<PluginsSnapshot>;
  };
  projectMemory: {
    list: (input: ProjectMemoryListInput) => Promise<ProjectMemoryListResult>;
    save: (input: ProjectMemorySaveInput) => Promise<ProjectMemoryItem>;
    rename: (input: ProjectMemoryRenameInput) => Promise<ProjectMemoryItem>;
    delete: (input: ProjectMemoryDeleteInput) => Promise<void>;
  };
  dictation: {
    getStatus: () => Promise<DictationStatus>;
    transcribe: (input: DictationTranscribeInput) => Promise<DictationTranscribeResult>;
    install: (input: DictationInstallInput) => Promise<DictationStatus>;
    cancelInstall: (input: DictationInstallInput) => Promise<DictationStatus>;
    removeModel: (input: DictationRemoveModelInput) => Promise<DictationStatus>;
    onEvent: (callback: (event: DictationEvent) => void) => () => void;
  };
  /** Settings › Voice agent. Keys go in; only their last four characters come back. */
  voice: {
    getStatus: () => Promise<VoiceStatus>;
    connectKey: (input: VoiceConnectKeyInput) => Promise<VoiceKeyStatus>;
    removeKey: (input: VoiceKeyInput) => Promise<VoiceKeyStatus>;
    listVoices: (input: VoiceProviderInput) => Promise<VoiceListResult>;
    preview: (input: VoicePreviewInput) => Promise<VoicePreviewResult>;
    tryIt: () => Promise<VoiceTryItResult>;
    brainModels: (input: VoiceBrainModelsInput) => Promise<VoiceBrainModelsResult>;
    turn: (input: VoiceTurnInput) => Promise<VoiceTurnResult>;
    /** Starts hearing a sentence at a pause; a turn with the same draft id uses the words. */
    hear: (input: VoiceHearInput) => Promise<void>;
    /** The same turn, with each sentence delivered as soon as it can be heard. */
    turnStream: (
      input: VoiceTurnInput,
      onEvent: (event: VoiceTurnEvent) => void,
    ) => Promise<VoiceTurnResult>;
    endCall: (input: VoiceEndCallInput) => Promise<void>;
    /** Calls Claude in a chat; resolves once the call is over and Claude Code is put away. */
    claudeCall: (
      input: ClaudeCallInput,
      onEvent: (event: ClaudeCallEvent) => void,
    ) => Promise<void>;
    claudeCallControl: (input: ClaudeCallControlInput) => Promise<void>;
  };
  aiDetector: {
    getState: () => Promise<AiDetectorState>;
    installModel: (input: AiDetectorInstallModelInput) => Promise<AiDetectorState>;
    cancelInstall: (input: AiDetectorCancelInstallInput) => Promise<AiDetectorState>;
    removeModel: (input: AiDetectorRemoveModelInput) => Promise<AiDetectorState>;
    clearCache: () => Promise<AiDetectorState>;
    onEvent: (callback: (event: AiDetectorEvent) => void) => () => void;
  };
  work: {
    listPreparedDocuments: (
      input: WorkListPreparedDocumentsInput,
    ) => Promise<WorkListPreparedDocumentsResult>;
    previewDocument: (input: WorkPreviewDocumentInput) => Promise<WorkPreviewDocumentResult>;
    resolveArtifactPath: (
      input: WorkResolveArtifactPathInput,
    ) => Promise<WorkResolveArtifactPathResult>;
    documentIntelligence: {
      status: () => Promise<DocumentIntelligenceStatus>;
      install: () => Promise<DocumentIntelligenceStatus>;
      repair: () => Promise<DocumentIntelligenceStatus>;
      uninstall: () => Promise<void>;
    };
    documentRenderer: {
      status: () => Promise<DocumentRendererStatus>;
      install: () => Promise<DocumentRendererStatus>;
      repair: () => Promise<DocumentRendererStatus>;
      uninstall: () => Promise<void>;
      onEvent: (callback: (event: DocumentRenderEvent) => void) => () => void;
    };
    requestDocumentRender: (
      input: WorkRequestDocumentRenderInput,
    ) => Promise<WorkRequestDocumentRenderResult>;
    getDocumentRender: (input: WorkGetDocumentRenderInput) => Promise<WorkGetDocumentRenderResult>;
    cancelDocumentRender: (
      input: WorkCancelDocumentRenderInput,
    ) => Promise<WorkCancelDocumentRenderResult>;
  };
  shell: {
    openInEditor: (cwd: string, editor: EditorId) => Promise<void>;
    openExternal: (url: string) => Promise<void>;
    openPath?: (path: string) => Promise<void>;
    showInFolder: (path: string) => Promise<void>;
  };
  git: {
    // Existing branch/worktree API
    githubRepository: (input: GitHubRepositoryInput) => Promise<GitHubRepositoryResult>;
    listBranches: (input: GitListBranchesInput) => Promise<GitListBranchesResult>;
    createWorktree: (input: GitCreateWorktreeInput) => Promise<GitCreateWorktreeResult>;
    createDetachedWorktree: (
      input: GitCreateDetachedWorktreeInput,
    ) => Promise<GitCreateDetachedWorktreeResult>;
    removeWorktree: (input: GitRemoveWorktreeInput) => Promise<void>;
    createBranch: (input: GitCreateBranchInput) => Promise<void>;
    checkout: (input: GitCheckoutInput) => Promise<void>;
    stashAndCheckout: (input: GitStashAndCheckoutInput) => Promise<void>;
    stashDrop: (input: GitStashDropInput) => Promise<void>;
    stashInfo: (input: GitStashInfoInput) => Promise<GitStashInfoResult>;
    removeIndexLock: (input: GitRemoveIndexLockInput) => Promise<void>;
    init: (input: GitInitInput) => Promise<void>;
    stageFiles: (input: GitStageFilesInput) => Promise<GitStageFilesResult>;
    unstageFiles: (input: GitUnstageFilesInput) => Promise<GitUnstageFilesResult>;
    handoffThread: (input: GitHandoffThreadInput) => Promise<GitHandoffThreadResult>;
    resolvePullRequest: (input: GitPullRequestRefInput) => Promise<GitResolvePullRequestResult>;
    pullRequestSnapshot: (
      input: GitPullRequestSnapshotInput,
    ) => Promise<GitPullRequestSnapshotResult>;
    mergePullRequest: (input: GitMergePullRequestInput) => Promise<GitMergePullRequestResult>;
    deletePullRequestBranch: (
      input: GitDeletePullRequestBranchInput,
    ) => Promise<GitDeletePullRequestBranchResult>;
    preparePullRequestThread: (
      input: GitPreparePullRequestThreadInput,
    ) => Promise<GitPreparePullRequestThreadResult>;
    // Stacked action API
    pull: (input: GitPullInput) => Promise<GitPullResult>;
    status: (input: GitStatusInput) => Promise<GitStatusResult>;
    readWorkingTreeDiff: (
      input: GitReadWorkingTreeDiffInput,
    ) => Promise<GitReadWorkingTreeDiffResult>;
    summarizeDiff: (input: GitSummarizeDiffInput) => Promise<GitSummarizeDiffResult>;
    runStackedAction: (input: GitRunStackedActionInput) => Promise<GitRunStackedActionResult>;
    onActionProgress: (callback: (event: GitActionProgressEvent) => void) => () => void;
  };
  contextMenu: {
    show: <T extends string>(
      items: readonly ContextMenuItem<T>[],
      position?: { x: number; y: number },
    ) => Promise<T | null>;
  };
  server: {
    getConfig: () => Promise<ServerConfig>;
    getEnvironment: () => Promise<ServerGetEnvironmentResult>;
    getSettings: () => Promise<ServerGetSettingsResult>;
    updateSettings: (input: ServerUpdateSettingsInput) => Promise<ServerUpdateSettingsResult>;
    getAuthSession: () => Promise<AuthSessionState>;
    bootstrapAuth: (input: AuthBootstrapInput) => Promise<AuthBootstrapResult>;
    bootstrapBearerAuth: (input: AuthBootstrapInput) => Promise<AuthBearerBootstrapResult>;
    issueAuthWebSocketToken: () => Promise<AuthWebSocketTokenResult>;
    createAuthPairingToken: (
      input?: AuthCreatePairingCredentialInput,
    ) => Promise<AuthPairingCredentialResult>;
    listAuthPairingLinks: () => Promise<ReadonlyArray<AuthPairingLink>>;
    revokeAuthPairingLink: (input: AuthRevokePairingLinkInput) => Promise<{ revoked: boolean }>;
    listAuthClients: () => Promise<ReadonlyArray<AuthClientSession>>;
    revokeAuthClient: (input: AuthRevokeClientSessionInput) => Promise<{ revoked: boolean }>;
    revokeOtherAuthClients: () => Promise<{ revokedCount: number }>;
    refreshProviders: () => Promise<ServerRefreshProvidersResult>;
    updateProvider: (input: ServerProviderUpdateInput) => Promise<ServerProviderUpdateResult>;
    listWorktrees: () => Promise<ServerListWorktreesResult>;
    listLocalServers: () => Promise<ServerListLocalServersResult>;
    stopLocalServer: (input: ServerStopLocalServerInput) => Promise<ServerStopLocalServerResult>;
    getProviderUsageSnapshot: (
      input: ServerGetProviderUsageSnapshotInput,
    ) => Promise<ServerGetProviderUsageSnapshotResult>;
    listProviderUsage: (
      input: ServerListProviderUsageInput,
    ) => Promise<ServerListProviderUsageResult>;
    getDiagnostics: () => Promise<ServerDiagnosticsResult>;
    generateThreadRecap: (
      input: ServerGenerateThreadRecapInput,
    ) => Promise<ServerGenerateThreadRecapResult>;
    generateNextMessageSuggestion: (
      input: ServerGenerateNextMessageSuggestionInput,
    ) => Promise<ServerGenerateNextMessageSuggestionResult>;
    generateAutomationIntent: (
      input: ServerGenerateAutomationIntentInput,
    ) => Promise<ServerGenerateAutomationIntentResult>;
    transcribeVoice: (
      input: ServerVoiceTranscriptionInput,
    ) => Promise<ServerVoiceTranscriptionResult>;
    upsertKeybinding: (input: ServerUpsertKeybindingInput) => Promise<ServerUpsertKeybindingResult>;
  };
  stats: {
    getProfileStats: (input: StatsGetProfileStatsInput) => Promise<StatsGetProfileStatsResult>;
    getProfileTokenStats: (
      input: StatsGetProfileTokenStatsInput,
    ) => Promise<StatsGetProfileTokenStatsResult>;
    getRecentStartups: (
      input: StatsGetRecentStartupsInput,
    ) => Promise<StatsGetRecentStartupsResult>;
  };
  harnesses: {
    getProfileAccount: (input: HarnessProfileAccountInput) => Promise<HarnessProfileAccount>;
    listTools: () => Promise<HarnessToolsResult>;
    maintainTool: (input: HarnessMaintainToolInput) => Promise<HarnessTool>;
    listAccounts: () => Promise<HarnessAccountsResult>;
    startLogin: (input: HarnessLoginInput) => Promise<HarnessLoginResult>;
    endLogin: (input: HarnessEndLoginInput) => Promise<void>;
    listClaudeCompatibleKeys: () => Promise<ClaudeCompatibleKeysResult>;
    setClaudeCompatibleKey: (
      input: ClaudeCompatibleSetKeyInput,
    ) => Promise<ClaudeCompatibleKeysResult>;
  };
  /** Extra Claude Code / Codex subscription accounts. */
  cliAccounts: {
    list: () => Promise<CliAccountsListResult>;
    add: (input: CliAccountAddInput) => Promise<CliAccountSummary>;
    remove: (input: CliAccountRemoveInput) => Promise<CliAccountsListResult>;
    setActive: (input: CliAccountSetActiveInput) => Promise<CliAccountsListResult>;
    usage: (input: CliAccountsUsageInput) => Promise<CliAccountsUsageResult>;
  };
  /** The Skills store on the Plugins page. */
  skillsStore: {
    snapshot: () => Promise<SkillsStoreSnapshot>;
    search: (input: SkillsStoreSearchInput) => Promise<SkillsStoreSearchResultList>;
    preview: (input: SkillsStorePreviewInput) => Promise<SkillsStorePreview>;
    /** Installs a skill, or updates it when it is already installed. */
    install: (input: SkillsStoreSkillInput) => Promise<SkillsStoreChangeResult>;
    remove: (input: SkillsStoreSkillInput) => Promise<SkillsStoreSnapshot>;
  };
  codingPlans: {
    list: () => Promise<CodingPlansListResult>;
    connect: (input: CodingPlanConnectInput) => Promise<CodingPlanConnectResult>;
    disconnect: (input: CodingPlanIdInput) => Promise<CodingPlanConnectResult>;
    importFromOpenCode: (input: CodingPlanIdInput) => Promise<CodingPlanConnectResult>;
  };
  cloud: {
    getStatus: () => Promise<CloudAccountStatus>;
    startSignIn: () => Promise<CloudSignInStartResult>;
    pollSignIn: (input: CloudSignInPollInput) => Promise<CloudSignInPollResult>;
    signOut: () => Promise<CloudAccountStatus>;
    startBrowserSignIn: () => Promise<CloudBrowserSignInStartResult>;
    completeBrowserSignIn: (input: CloudBrowserSignInCompleteInput) => Promise<CloudAccountStatus>;
  };
  /** Publishing a chat's project to slcor.site through the signed-in DJL Cloud account. */
  sites: {
    list: () => Promise<SitesListResult>;
    projectStatus: (input: SitesThreadInput) => Promise<SitesProjectStatus>;
    nameAvailable: (input: SitesNameInput) => Promise<SitesNameResult>;
    publish: (input: SitesPublishInput) => Promise<SitesPublishResult>;
    unpublish: (input: SitesUnpublishInput) => Promise<SitesPublishResult>;
  };
  provider: {
    getComposerCapabilities: (
      input: ProviderGetComposerCapabilitiesInput,
    ) => Promise<ProviderComposerCapabilities>;
    compactThread: (input: ProviderCompactThreadInput) => Promise<void>;
    /** Starts a new chat's runtime while its first message is still being written. */
    prewarmSession: (input: ProviderSessionStartInput) => Promise<void>;
    listCommands: (input: ProviderListCommandsInput) => Promise<ProviderListCommandsResult>;
    listSkills: (input: ProviderListSkillsInput) => Promise<ProviderListSkillsResult>;
    listSkillsCatalog: (input: ProviderSkillsCatalogInput) => Promise<ProviderSkillsCatalogResult>;
    listPlugins: (input: ProviderListPluginsInput) => Promise<ProviderListPluginsResult>;
    readPlugin: (input: ProviderReadPluginInput) => Promise<ProviderReadPluginResult>;
    listModels: (input: ProviderListModelsInput) => Promise<ProviderListModelsResult>;
    listAgents: (input: ProviderListAgentsInput) => Promise<ProviderListAgentsResult>;
    listModelProviders: (
      input: OpenCodeListModelProvidersInput,
    ) => Promise<OpenCodeListModelProvidersResult>;
  };
  orchestration: {
    getSnapshot: () => Promise<OrchestrationReadModel>;
    getShellSnapshot: () => Promise<OrchestrationShellSnapshot>;
    dispatchCommand: (command: ClientOrchestrationCommand) => Promise<{ sequence: number }>;
    importThread: (
      input: OrchestrationImportThreadInput,
    ) => Promise<OrchestrationImportThreadResult>;
    repairState: () => Promise<OrchestrationReadModel>;
    getTurnDiff: (input: OrchestrationGetTurnDiffInput) => Promise<OrchestrationGetTurnDiffResult>;
    getMessagePage: (input: OrchestrationGetMessagePageInput) => Promise<OrchestrationMessagePage>;
    getFullThreadDiff: (
      input: OrchestrationGetFullThreadDiffInput,
    ) => Promise<OrchestrationGetFullThreadDiffResult>;
    replayEvents: (
      fromSequenceExclusive: number,
      threadId?: ThreadId,
    ) => Promise<OrchestrationEvent[]>;
    subscribeShell: () => Promise<void>;
    unsubscribeShell: () => Promise<void>;
    subscribeThread: (input: OrchestrationSubscribeThreadInput) => Promise<void>;
    unsubscribeThread: (input: OrchestrationSubscribeThreadInput) => Promise<void>;
    onDomainEvent: (callback: (event: OrchestrationEvent) => void) => () => void;
    onShellEvent: (callback: (event: OrchestrationShellStreamItem) => void) => () => void;
    onThreadEvent: (callback: (event: OrchestrationThreadStreamItem) => void) => () => void;
  };
  /** The connected machine (this computer or a remote DJL machine). */
  machine: {
    capabilities: () => Promise<MachineHostCapabilities>;
    phonePairing: () => Promise<MachinePhonePairing>;
    refreshPhonePairing: () => Promise<MachinePhonePairing>;
    accessAddresses: () => Promise<MachineAccessAddressesResult>;
    createAccessLink: (input: MachineAccessCreateLinkInput) => Promise<MachineAccessLinkCreated>;
    listAccess: () => Promise<MachineAccessListResult>;
    revokeAccessLink: (id: string) => Promise<void>;
    revokeAccessDevice: (id: string) => Promise<void>;
  };
  servers: {
    list: () => Promise<ServerListResult>;
    create: (input: ServerCreateInput) => Promise<ServerRecord>;
    update: (input: ServerUpdateInput) => Promise<ServerRecord>;
    delete: (input: ServerDeleteInput) => Promise<void>;
    testConnection: (input: ServerByIdInput) => Promise<ServerConnectionTest>;
    trustHostKey: (input: ServerTrustHostKeyInput) => Promise<ServerConnectionTest>;
    refreshStats: (input: ServerByIdInput) => Promise<ServerRefreshStatsResult>;
    importPreview: () => Promise<ServerImportPreviewResult>;
    importApply: (input: ServerImportApplyInput) => Promise<ServerImportApplyResult>;
    checkCapabilities: () => Promise<ServerCapabilities>;
    listLocalKeys: () => Promise<ServerListLocalKeysResult>;
    resolveCommand: (input: ServerResolveCommandInput) => Promise<ServerCommandRecord>;
    listCommands: (input: ServerListCommandsInput) => Promise<ServerListCommandsResult>;
    onEvent: (callback: (event: ServerCommandStreamEvent) => void) => () => void;
  };
  history: {
    /** Brings chats made in Codex, Claude Code and Cursor into their DJL projects now. */
    syncPastChats: () => Promise<PastChatsSyncResult>;
  };
  bots: {
    list: () => Promise<BotListResult>;
    create: (input: BotCreateInput) => Promise<Bot>;
    update: (input: BotUpdateInput) => Promise<Bot>;
    delete: (input: BotRef) => Promise<BotDeleteResult>;
    readHome: (input: BotRef) => Promise<BotHome>;
    writeMemory: (input: BotWriteMemoryInput) => Promise<BotHome>;
    memoryHistory: (input: BotRef) => Promise<BotMemoryHistoryResult>;
    restoreMemory: (input: BotRestoreMemoryInput) => Promise<BotHome>;
    listOutputs: (input: BotRef) => Promise<BotOutputsResult>;
    exportBot: (input: BotRef) => Promise<BotExportResult>;
    previewImport: (input: BotImportSource) => Promise<BotImportPreviewResult>;
    fetchCatalog: () => Promise<BotCatalog>;
    /** Drafts bots asked to send, pending first. */
    listApprovals: () => Promise<BotApprovalsListResult>;
    /** Approve (maybe with edited text) or skip; only the person can. */
    resolveApproval: (input: BotApprovalResolveInput) => Promise<BotApproval>;
    /** The owner's business profile, shared by every bot. */
    getProfile: () => Promise<BusinessProfile>;
    /** Saves the profile and rewrites every bot's instructions with it. */
    setProfile: (profile: BusinessProfile) => Promise<BusinessProfile>;
  };
  groups: {
    list: () => Promise<GroupListResult>;
    create: (input: GroupCreateInput) => Promise<Group>;
    update: (input: GroupUpdateInput) => Promise<Group>;
    delete: (input: GroupRef) => Promise<GroupDeleteResult>;
    addMember: (input: GroupAddMemberInput) => Promise<Group>;
    updateMember: (input: GroupUpdateMemberInput) => Promise<Group>;
    removeMember: (input: GroupMemberRef) => Promise<Group>;
    stopMember: (input: GroupMemberRef) => Promise<void>;
    resolvePause: (input: GroupResolvePauseInput) => Promise<void>;
    resetMember: (input: GroupMemberRef) => Promise<Group>;
    undoRound: (input: GroupUndoRoundInput) => Promise<void>;
    react: (input: GroupReactInput) => Promise<void>;
    missionPlan: (input: GroupMissionPlanInput) => Promise<GroupMission>;
    missionStart: (input: GroupMissionStartInput) => Promise<GroupMission>;
    missionStop: (input: GroupMissionRef) => Promise<GroupMission>;
    missionRemoveStep: (input: GroupMissionRemoveStepInput) => Promise<GroupMission>;
    inviteGuest: (input: GroupInviteGuestInput) => Promise<Group>;
    updateGuest: (input: GroupUpdateGuestInput) => Promise<Group>;
    removeGuest: (input: GroupGuestRef) => Promise<Group>;
    onEvent: (callback: (event: GroupEvent) => void) => () => void;
  };
  automation: {
    list: (input?: AutomationListInput) => Promise<AutomationListResult>;
    create: (input: AutomationCreateInput) => Promise<AutomationDefinition>;
    update: (input: AutomationUpdateInput) => Promise<AutomationDefinition>;
    delete: (input: AutomationDeleteInput) => Promise<void>;
    runNow: (input: AutomationRunNowInput) => Promise<AutomationRunNowResult>;
    cancelRun: (input: AutomationCancelRunInput) => Promise<AutomationCancelRunResult>;
    markRunRead: (input: AutomationMarkRunReadInput) => Promise<AutomationRunActionResult>;
    archiveRun: (input: AutomationArchiveRunInput) => Promise<AutomationRunActionResult>;
    webhookEnable: (input: AutomationWebhookEnableInput) => Promise<AutomationWebhookEnableResult>;
    webhookDisable: (input: AutomationWebhookDisableInput) => Promise<void>;
    webhookStatus: (input: AutomationWebhookStatusInput) => Promise<AutomationWebhookStatus>;
    onEvent: (callback: (event: AutomationStreamEvent) => void) => () => void;
  };
  browser: {
    open: (input: BrowserOpenInput) => Promise<ThreadBrowserState>;
    close: (input: BrowserThreadInput) => Promise<ThreadBrowserState>;
    hide: (input: BrowserThreadInput) => Promise<void>;
    getState: (input: BrowserThreadInput) => Promise<ThreadBrowserState>;
    setPanelBounds: (input: BrowserSetPanelBoundsInput) => Promise<void>;
    attachWebview: (input: BrowserAttachWebviewInput) => Promise<ThreadBrowserState>;
    detachWebview: (input: BrowserDetachWebviewInput) => Promise<void>;
    copyLink: (input: BrowserTabInput) => Promise<void>;
    copyScreenshotToClipboard: (input: BrowserTabInput) => Promise<void>;
    captureScreenshot: (input: BrowserTabInput) => Promise<BrowserCaptureScreenshotResult>;
    annotationCommand: (input: BrowserAnnotationCommandInput) => Promise<void>;
    captureAnnotation: (
      input: BrowserAnnotationCaptureInput,
    ) => Promise<BrowserAnnotationCaptureResult>;
    executeCdp: (input: BrowserExecuteCdpInput) => Promise<unknown>;
    navigate: (input: BrowserNavigateInput) => Promise<ThreadBrowserState>;
    reload: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    goBack: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    goForward: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    newTab: (input: BrowserNewTabInput) => Promise<ThreadBrowserState>;
    closeTab: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    selectTab: (input: BrowserTabInput) => Promise<ThreadBrowserState>;
    openDevTools: (input: BrowserTabInput) => Promise<void>;
    onState: (callback: (state: ThreadBrowserState) => void) => () => void;
    onCopyLink: (callback: (event: BrowserCopyLinkEvent) => void) => () => void;
    onAnnotationEvent: (callback: (event: BrowserAnnotationEvent) => void) => () => void;
  };
}
