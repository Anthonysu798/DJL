import {
  AGENT_COMPUTER_WS_METHODS,
  COMPUTER_WS_METHODS,
  MACHINE_WS_METHODS,
  COMPUTER_WS_CHANNELS,
  type ComputerEvent,
} from "@djl/contracts";
// FILE: wsNativeApi.ts
// Purpose: NativeApi implementation backed by the browser WebSocket RPC transport.
// Layer: Web transport adapter
// Exports: createWsNativeApi and event subscription helpers for server push channels.

import {
  type AuthBearerBootstrapResult,
  type AuthBootstrapInput,
  type AuthBootstrapResult,
  type AuthClientSession,
  type AuthCreatePairingCredentialInput,
  type AuthPairingCredentialResult,
  type AuthPairingLink,
  type AuthRevokeClientSessionInput,
  type AuthRevokePairingLinkInput,
  type AuthSessionState,
  type AuthWebSocketTokenResult,
  type ThreadId,
  type ThreadBrowserState,
  type GitActionProgressEvent,
  type OrchestrationEvent,
  type OrchestrationShellStreamItem,
  type OrchestrationThreadStreamItem,
  type ProjectDevServerEvent,
  type ServerProviderStatusesUpdatedPayload,
  type ServerLifecycleStreamEvent,
  type ServerSettingsUpdatedPayload,
  type TerminalEvent,
  ORCHESTRATION_WS_CHANNELS,
  ORCHESTRATION_WS_METHODS,
  type ContextMenuItem,
  type NativeApi,
  ServerConfigUpdatedPayload,
  WS_CHANNELS,
  WS_METHODS,
  type WsWelcomePayload,
  type AutomationStreamEvent,
  type ServerCommandStreamEvent,
  type GroupEvent,
  type DocumentRenderEvent,
  type LocalModelEvent,
  type AiDetectorEvent,
  type DictationEvent,
  type VoiceTurnEvent,
  type ClaudeCallEvent,
  type VoiceTurnResult,
} from "@djl/contracts";

import { showConfirmDialogFallback } from "./confirmDialogFallback";
import { showContextMenuFallback } from "./contextMenuFallback";
import { activeRemoteMachineName, showRemoteFolderPrompt } from "./machines/remoteFolderPrompt";
import { WsTransport } from "./wsTransport";
import { emitWsTransportState } from "./wsTransportEvents";

let instance: { api: NativeApi; transport: WsTransport } | null = null;
const computerEventListeners = new Set<(event: ComputerEvent) => void>();
const welcomeListeners = new Set<(payload: WsWelcomePayload) => void>();
const serverConfigUpdatedListeners = new Set<(payload: ServerConfigUpdatedPayload) => void>();
const serverProviderStatusesUpdatedListeners = new Set<
  (payload: ServerProviderStatusesUpdatedPayload) => void
>();
const serverMaintenanceUpdatedListeners = new Set<(payload: ServerLifecycleStreamEvent) => void>();
const serverSettingsUpdatedListeners = new Set<(payload: ServerSettingsUpdatedPayload) => void>();
const gitActionProgressListeners = new Set<(payload: GitActionProgressEvent) => void>();

function omitNullUserInputAnswers(
  command: Parameters<NativeApi["orchestration"]["dispatchCommand"]>[0],
) {
  if (command.type !== "thread.user-input.respond") {
    return command;
  }

  return {
    ...command,
    answers: Object.fromEntries(
      Object.entries(command.answers).filter(
        ([, answer]) => answer !== null && answer !== undefined,
      ),
    ),
  };
}
const terminalEventListeners = new Set<(payload: TerminalEvent) => void>();
const projectDevServerEventListeners = new Set<(payload: ProjectDevServerEvent) => void>();
const workDocumentRenderEventListeners = new Set<(payload: DocumentRenderEvent) => void>();
const localModelEventListeners = new Set<(payload: LocalModelEvent) => void>();
const aiDetectorEventListeners = new Set<(payload: AiDetectorEvent) => void>();
const dictationEventListeners = new Set<(payload: DictationEvent) => void>();
const automationEventListeners = new Set<(payload: AutomationStreamEvent) => void>();
const serverEventListeners = new Set<(payload: ServerCommandStreamEvent) => void>();
const groupEventListeners = new Set<(payload: GroupEvent) => void>();
const orchestrationDomainEventListeners = new Set<(payload: OrchestrationEvent) => void>();
const orchestrationShellEventListeners = new Set<(payload: OrchestrationShellStreamItem) => void>();
const orchestrationThreadEventListeners = new Set<
  (payload: OrchestrationThreadStreamItem) => void
>();
const fallbackBrowserStateListeners = new Set<(state: ThreadBrowserState) => void>();
const fallbackBrowserStates = new Map<ThreadId, ThreadBrowserState>();

function defaultBrowserState(threadId: ThreadId): ThreadBrowserState {
  return {
    threadId,
    version: 0,
    open: false,
    activeTabId: null,
    tabs: [],
    lastError: null,
  };
}

function defaultBrowserTitle(url: string): string {
  if (url === "about:blank") {
    return "New tab";
  }
  try {
    return new URL(url).hostname || url;
  } catch {
    return url;
  }
}

async function requestAuthJson<T>(
  path: string,
  options: {
    readonly method?: "GET" | "POST";
    readonly body?: unknown;
  } = {},
): Promise<T> {
  const hasBody = options.body !== undefined;
  const response = await fetch(path, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    ...(hasBody
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options.body),
        }
      : {}),
  });
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const diagnostic =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : `Auth request failed with status ${response.status}`;
    throw new Error(diagnostic);
  }
  return payload as T;
}

function createFallbackTab(url = "about:blank") {
  return {
    id: crypto.randomUUID(),
    url,
    title: defaultBrowserTitle(url),
    status: "live" as const,
    isLoading: false,
    canGoBack: false,
    canGoForward: false,
    faviconUrl: null,
    lastCommittedUrl: url,
    lastError: null,
  };
}

function cloneBrowserState(state: ThreadBrowserState): ThreadBrowserState {
  return {
    ...state,
    tabs: state.tabs.map((tab) => ({ ...tab })),
  };
}

function getFallbackBrowserState(threadId: ThreadId): ThreadBrowserState {
  const existing = fallbackBrowserStates.get(threadId);
  if (existing) {
    return existing;
  }
  const initial = defaultBrowserState(threadId);
  fallbackBrowserStates.set(threadId, initial);
  return initial;
}

function emitFallbackBrowserState(threadId: ThreadId): ThreadBrowserState {
  const state = cloneBrowserState(getFallbackBrowserState(threadId));
  for (const listener of fallbackBrowserStateListeners) {
    listener(state);
  }
  return state;
}

function markFallbackBrowserStateChanged(state: ThreadBrowserState): void {
  state.version += 1;
}

function ensureFallbackBrowserWorkspace(threadId: ThreadId): ThreadBrowserState {
  const state = getFallbackBrowserState(threadId);
  if (state.tabs.length === 0) {
    const tab = createFallbackTab();
    state.tabs = [tab];
    state.activeTabId = tab.id;
  }
  state.open = true;
  return state;
}

function resolveFallbackBrowserTab(state: ThreadBrowserState, tabId?: string) {
  const existing =
    (tabId ? state.tabs.find((tab) => tab.id === tabId) : undefined) ??
    (state.activeTabId ? state.tabs.find((tab) => tab.id === state.activeTabId) : undefined) ??
    state.tabs[0];
  if (existing) {
    return existing;
  }
  const tab = createFallbackTab();
  state.tabs = [tab];
  state.activeTabId = tab.id;
  state.open = true;
  return tab;
}

/**
 * Subscribe to the server welcome message. If a welcome was already received
 * before this call, the listener fires synchronously with the cached payload.
 * This avoids the race between WebSocket connect and React effect registration.
 */
export function onServerWelcome(listener: (payload: WsWelcomePayload) => void): () => void {
  welcomeListeners.add(listener);

  const latestWelcome = instance?.transport.getLatestPush(WS_CHANNELS.serverWelcome)?.data ?? null;
  if (latestWelcome) {
    try {
      listener(latestWelcome);
    } catch {
      // Swallow listener errors
    }
  }

  return () => {
    welcomeListeners.delete(listener);
  };
}

/**
 * Subscribe to server config update events. Replays the latest update for
 * late subscribers to avoid missing config validation feedback.
 */
export function onServerConfigUpdated(
  listener: (payload: ServerConfigUpdatedPayload) => void,
): () => void {
  serverConfigUpdatedListeners.add(listener);

  const latestConfig =
    instance?.transport.getLatestPush(WS_CHANNELS.serverConfigUpdated)?.data ?? null;
  if (latestConfig) {
    try {
      listener(latestConfig);
    } catch {
      // Swallow listener errors
    }
  }

  return () => {
    serverConfigUpdatedListeners.delete(listener);
  };
}

/**
 * Subscribe to provider status updates without forcing a full config reload.
 */
export function onServerProviderStatusesUpdated(
  listener: (payload: ServerProviderStatusesUpdatedPayload) => void,
): () => void {
  serverProviderStatusesUpdatedListeners.add(listener);

  const latestProviderStatuses =
    instance?.transport.getLatestPush(WS_CHANNELS.serverProviderStatusesUpdated)?.data ?? null;
  if (latestProviderStatuses) {
    try {
      listener(latestProviderStatuses);
    } catch {
      // Swallow listener errors
    }
  }

  return () => {
    serverProviderStatusesUpdatedListeners.delete(listener);
  };
}

export function onServerMaintenanceUpdated(
  listener: (payload: ServerLifecycleStreamEvent) => void,
): () => void {
  serverMaintenanceUpdatedListeners.add(listener);

  const latestMaintenance =
    instance?.transport.getLatestPush(WS_CHANNELS.serverMaintenanceUpdated)?.data ?? null;
  if (latestMaintenance) {
    try {
      listener(latestMaintenance);
    } catch {
      // Swallow listener errors
    }
  }

  return () => {
    serverMaintenanceUpdatedListeners.delete(listener);
  };
}

export function onServerSettingsUpdated(
  listener: (payload: ServerSettingsUpdatedPayload) => void,
): () => void {
  serverSettingsUpdatedListeners.add(listener);

  const latestSettings =
    instance?.transport.getLatestPush(WS_CHANNELS.serverSettingsUpdated)?.data ?? null;
  if (latestSettings) {
    try {
      listener(latestSettings);
    } catch {
      // Swallow listener errors
    }
  }

  return () => {
    serverSettingsUpdatedListeners.delete(listener);
  };
}

export function createWsNativeApi(): NativeApi {
  if (instance) {
    if (instance.transport.getState() !== "disposed") {
      return instance.api;
    }
    instance = null;
  }

  const transport = new WsTransport();
  transport.subscribe(COMPUTER_WS_CHANNELS.event, (event) => {
    for (const listener of computerEventListeners) listener(event.data);
  });
  transport.onStateChange((state) => emitWsTransportState(state));

  transport.subscribe(WS_CHANNELS.serverWelcome, (message) => {
    const payload = message.data;
    for (const listener of welcomeListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.serverConfigUpdated, (message) => {
    const payload = message.data;
    for (const listener of serverConfigUpdatedListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.serverProviderStatusesUpdated, (message) => {
    const payload = message.data;
    for (const listener of serverProviderStatusesUpdatedListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.serverMaintenanceUpdated, (message) => {
    const payload = message.data;
    for (const listener of serverMaintenanceUpdatedListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.serverSettingsUpdated, (message) => {
    const payload = message.data;
    for (const listener of serverSettingsUpdatedListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.gitActionProgress, (message) => {
    const payload = message.data;
    for (const listener of gitActionProgressListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.terminalEvent, (message) => {
    const payload = message.data;
    for (const listener of terminalEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.projectDevServerEvent, (message) => {
    const payload = message.data;
    for (const listener of projectDevServerEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.workDocumentRenderEvent, (message) => {
    const payload = message.data;
    for (const listener of workDocumentRenderEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.localModelEvent, (message) => {
    const payload = message.data;
    for (const listener of localModelEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.automationEvent, (message) => {
    const payload = message.data;
    for (const listener of automationEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.groupEvent, (message) => {
    const payload = message.data;
    for (const listener of groupEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.serverEvent, (message) => {
    const payload = message.data;
    for (const listener of serverEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(WS_CHANNELS.dictationEvent, (message) => {
    for (const listener of dictationEventListeners) {
      try {
        listener(message.data);
      } catch {
        // Listener failures must not interrupt transport projection.
      }
    }
  });
  transport.subscribe(WS_CHANNELS.aiDetectorEvent, (message) => {
    const payload = message.data;
    for (const listener of aiDetectorEventListeners) {
      try {
        listener(payload);
      } catch {
        // Listener failures must not interrupt transport projection.
      }
    }
  });
  transport.subscribe(ORCHESTRATION_WS_CHANNELS.domainEvent, (message) => {
    const payload = message.data;
    for (const listener of orchestrationDomainEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(ORCHESTRATION_WS_CHANNELS.shellEvent, (message) => {
    const payload = message.data;
    for (const listener of orchestrationShellEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  transport.subscribe(ORCHESTRATION_WS_CHANNELS.threadEvent, (message) => {
    const payload = message.data;
    for (const listener of orchestrationThreadEventListeners) {
      try {
        listener(payload);
      } catch {
        // Swallow listener errors
      }
    }
  });
  const api: NativeApi = {
    dialogs: {
      pickFolder: async () => {
        if (!window.desktopBridge) return null;
        // The system picker browses this computer, not the remote machine the window shows.
        const remoteName = await activeRemoteMachineName();
        if (remoteName !== null) return showRemoteFolderPrompt(remoteName);
        return window.desktopBridge.pickFolder();
      },
      saveFile: async (input) => {
        if (window.desktopBridge?.saveFile) {
          return window.desktopBridge.saveFile(input);
        }
        const blob = new Blob([input.contents], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        try {
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = input.defaultFilename;
          anchor.click();
        } finally {
          URL.revokeObjectURL(url);
        }
        return null;
      },
      confirm: async (message) => {
        return showConfirmDialogFallback(message);
      },
    },
    computer: {
      request: (input) => {
        const bridge = window.desktopBridge?.computer;
        if (!bridge) return Promise.reject(new Error("Desktop Computer Use is unavailable."));
        return bridge.request(input);
      },
      stopAll: async () => {
        await window.desktopBridge?.computer?.stopAll();
      },
      ...(window.desktopBridge?.computer?.onThreadStopped
        ? { onThreadStopped: window.desktopBridge.computer.onThreadStopped }
        : {}),
      getStatus: (input) => transport.request(COMPUTER_WS_METHODS.getStatus, input),
      getAuditHistory: (input) => transport.request(COMPUTER_WS_METHODS.getAuditHistory, input),
      agentStatus: () => transport.request(AGENT_COMPUTER_WS_METHODS.getStatus, {}),
      agentStop: (input) => transport.request(AGENT_COMPUTER_WS_METHODS.stop, input),
      getState: (input) => transport.request(COMPUTER_WS_METHODS.getState, input),
      provision: (input) =>
        transport.request(COMPUTER_WS_METHODS.provision, input, { timeoutMs: null }),
      getThreadState: (input) => transport.request(COMPUTER_WS_METHODS.getThreadState, input),
      setControlEnabled: (input) => transport.request(COMPUTER_WS_METHODS.setControlEnabled, input),
      inputClick: (input) => transport.request(COMPUTER_WS_METHODS.inputClick, input),
      inputScroll: (input) => transport.request(COMPUTER_WS_METHODS.inputScroll, input),
      inputKey: (input) => transport.request(COMPUTER_WS_METHODS.inputKey, input),
      onEvent: (listener) => {
        computerEventListeners.add(listener);
        return () => {
          computerEventListeners.delete(listener);
        };
      },
    },

    terminal: {
      open: (input) => transport.request(WS_METHODS.terminalOpen, input),
      write: (input) => transport.request(WS_METHODS.terminalWrite, input),
      ackOutput: (input) => transport.request(WS_METHODS.terminalAckOutput, input),
      resize: (input) => transport.request(WS_METHODS.terminalResize, input),
      clear: (input) => transport.request(WS_METHODS.terminalClear, input),
      restart: (input) => transport.request(WS_METHODS.terminalRestart, input),
      close: (input) => transport.request(WS_METHODS.terminalClose, input),
      onEvent: (callback) => {
        terminalEventListeners.add(callback);
        return () => {
          terminalEventListeners.delete(callback);
        };
      },
    },
    projects: {
      discoverScripts: (input) => transport.request(WS_METHODS.projectsDiscoverScripts, input),
      listDirectories: (input) => transport.request(WS_METHODS.projectsListDirectories, input),
      searchEntries: (input) => transport.request(WS_METHODS.projectsSearchEntries, input),
      searchLocalEntries: (input) =>
        transport.request(WS_METHODS.projectsSearchLocalEntries, input),
      readFile: (input) => transport.request(WS_METHODS.projectsReadFile, input),
      createLocalFilePreviewGrant: (input) =>
        transport.request(WS_METHODS.projectsCreateLocalFilePreviewGrant, input),
      writeFile: (input) => transport.request(WS_METHODS.projectsWriteFile, input),
      runDevServer: (input) => transport.request(WS_METHODS.projectsRunDevServer, input),
      stopDevServer: (input) => transport.request(WS_METHODS.projectsStopDevServer, input),
      listDevServers: () => transport.request(WS_METHODS.projectsListDevServers),
      onDevServerEvent: (callback) => {
        projectDevServerEventListeners.add(callback);
        return () => {
          projectDevServerEventListeners.delete(callback);
        };
      },
    },
    filesystem: {
      browse: (input) => transport.request(WS_METHODS.filesystemBrowse, input),
    },
    studio: {
      listThreadOutputs: (input) => transport.request(WS_METHODS.studioListThreadOutputs, input),
    },
    localModels: {
      getSnapshot: () =>
        transport.request(WS_METHODS.localModelsGetSnapshot, undefined, { timeoutMs: 8_000 }),
      refresh: () =>
        transport.request(WS_METHODS.localModelsRefresh, undefined, { timeoutMs: 10_000 }),
      startRuntime: (input) => transport.request(WS_METHODS.localModelsStartRuntime, input),
      installModel: (input) => transport.request(WS_METHODS.localModelsInstallModel, input),
      cancelInstall: (input) => transport.request(WS_METHODS.localModelsCancelInstall, input),
      startSetup: (input) => transport.request(WS_METHODS.localModelsStartSetup, input),
      retrySetup: (input) => transport.request(WS_METHODS.localModelsRetrySetup, input),
      cancelSetup: (input) => transport.request(WS_METHODS.localModelsCancelSetup, input),
      rerunCapabilityCheck: (input) =>
        transport.request(WS_METHODS.localModelsRerunCapabilityCheck, input, {
          timeoutMs: 180_000,
        }),
      removeModel: (input) => transport.request(WS_METHODS.localModelsRemoveModel, input),
      removeLegacyRuntime: () => transport.request(WS_METHODS.localModelsRemoveLegacyRuntime, {}),
      onEvent: (callback) => {
        localModelEventListeners.add(callback);
        return () => localModelEventListeners.delete(callback);
      },
    },
    plugins: {
      getSnapshot: () => transport.request(WS_METHODS.pluginsGetSnapshot),
      // Adding a marketplace plugin first asks each of its servers how it signs in.
      install: (input) =>
        transport.request(WS_METHODS.pluginsInstall, input, { timeoutMs: 120_000 }),
      uninstall: (input) => transport.request(WS_METHODS.pluginsUninstall, input),
      setEnabled: (input) => transport.request(WS_METHODS.pluginsSetEnabled, input),
      connectApp: (input) =>
        transport.request(WS_METHODS.pluginsConnectApp, input, { timeoutMs: 45_000 }),
      disconnectApp: (input) => transport.request(WS_METHODS.pluginsDisconnectApp, input),
      // Adding checks the server first, which can take as long as a slow server does.
      addCustomServer: (input) =>
        transport.request(WS_METHODS.pluginsAddCustomServer, input, { timeoutMs: 45_000 }),
      createSkill: (input) => transport.request(WS_METHODS.pluginsCreateSkill, input),
      // These ask the plugin's servers or a marketplace first, which can take a while.
      saveAppToken: (input) =>
        transport.request(WS_METHODS.pluginsSaveAppToken, input, { timeoutMs: 45_000 }),
      importManifest: (input) =>
        transport.request(WS_METHODS.pluginsImportManifest, input, { timeoutMs: 120_000 }),
      addMarketplace: (input) =>
        transport.request(WS_METHODS.pluginsAddMarketplace, input, { timeoutMs: 45_000 }),
      refreshMarketplace: (input) =>
        transport.request(WS_METHODS.pluginsRefreshMarketplace, input, { timeoutMs: 45_000 }),
      removeMarketplace: (input) => transport.request(WS_METHODS.pluginsRemoveMarketplace, input),
    },
    projectMemory: {
      list: (input) => transport.request(WS_METHODS.projectMemoryList, input),
      save: (input) => transport.request(WS_METHODS.projectMemorySave, input),
      rename: (input) => transport.request(WS_METHODS.projectMemoryRename, input),
      delete: (input) => transport.request(WS_METHODS.projectMemoryDelete, input),
    },
    dictation: {
      getStatus: () => transport.request(WS_METHODS.dictationGetStatus),
      transcribe: (input) =>
        transport.request(WS_METHODS.dictationTranscribe, input, { timeoutMs: null }),
      install: (input) => transport.request(WS_METHODS.dictationInstall, input),
      cancelInstall: (input) => transport.request(WS_METHODS.dictationCancelInstall, input),
      removeModel: (input) => transport.request(WS_METHODS.dictationRemoveModel, input),
      onEvent: (callback) => {
        dictationEventListeners.add(callback);
        return () => dictationEventListeners.delete(callback);
      },
    },
    voice: {
      getStatus: () => transport.request(WS_METHODS.voiceGetStatus, {}, { timeoutMs: 15_000 }),
      // Saving a key checks it with the provider first, so allow a slow network.
      connectKey: (input) =>
        transport.request(WS_METHODS.voiceConnectKey, input, { timeoutMs: 45_000 }),
      removeKey: (input) => transport.request(WS_METHODS.voiceRemoveKey, input),
      listVoices: (input) =>
        transport.request(WS_METHODS.voiceListVoices, input, { timeoutMs: 45_000 }),
      preview: (input) => transport.request(WS_METHODS.voicePreview, input, { timeoutMs: 60_000 }),
      // The brain may need a cold start before it writes its hello.
      tryIt: () => transport.request(WS_METHODS.voiceTryIt, {}, { timeoutMs: 120_000 }),
      brainModels: (input) =>
        transport.request(WS_METHODS.voiceBrainModels, input, { timeoutMs: 30_000 }),
      // One call turn hears, thinks (maybe with tools and a web search) and speaks.
      turn: (input) => transport.request(WS_METHODS.voiceTurn, input, { timeoutMs: 120_000 }),
      hear: async (input) => {
        await transport.request(WS_METHODS.voiceHear, input, { timeoutMs: 30_000 });
      },
      // The same turn, sentence by sentence, so the first one plays while the rest is written.
      turnStream: async (input, onEvent) => {
        let result: VoiceTurnResult | null = null;
        await transport.stream<VoiceTurnEvent>(WS_METHODS.voiceTurnStream, input, (event) => {
          if (event.kind === "done") result = event.result;
          else onEvent(event);
        });
        if (!result) throw new Error("The voice turn ended without a result.");
        return result;
      },
      endCall: async (input) => {
        await transport.request(WS_METHODS.voiceEndCall, input);
      },
      // Open for as long as the call lasts, and until Claude has finished what it asked for.
      claudeCall: (input, onEvent) =>
        transport.stream<ClaudeCallEvent>(WS_METHODS.voiceClaudeCall, input, onEvent),
      claudeCallControl: async (input) => {
        await transport.request(WS_METHODS.voiceClaudeCallControl, input);
      },
    },
    aiDetector: {
      getState: () => transport.request(WS_METHODS.aiDetectorGetState),
      installModel: (input) =>
        transport.request(WS_METHODS.aiDetectorInstallModel, input, { timeoutMs: null }),
      cancelInstall: (input) => transport.request(WS_METHODS.aiDetectorCancelInstall, input),
      removeModel: (input) => transport.request(WS_METHODS.aiDetectorRemoveModel, input),
      clearCache: () => transport.request(WS_METHODS.aiDetectorClearCache),
      onEvent: (callback) => {
        aiDetectorEventListeners.add(callback);
        return () => aiDetectorEventListeners.delete(callback);
      },
    },
    work: {
      listPreparedDocuments: (input) =>
        transport.request(WS_METHODS.workListPreparedDocuments, input),
      previewDocument: (input) => transport.request(WS_METHODS.workPreviewDocument, input),
      resolveArtifactPath: (input) => transport.request(WS_METHODS.workResolveArtifactPath, input),
      documentIntelligence: {
        status: () => transport.request(WS_METHODS.workDocumentIntelligenceStatus),
        install: () => transport.request(WS_METHODS.workDocumentIntelligenceInstall),
        repair: () => transport.request(WS_METHODS.workDocumentIntelligenceRepair),
        uninstall: () => transport.request(WS_METHODS.workDocumentIntelligenceUninstall),
      },
      documentRenderer: {
        status: () => transport.request(WS_METHODS.workDocumentRendererStatus),
        install: () => transport.request(WS_METHODS.workDocumentRendererInstall),
        repair: () => transport.request(WS_METHODS.workDocumentRendererRepair),
        uninstall: () => transport.request(WS_METHODS.workDocumentRendererUninstall),
        onEvent: (callback) => {
          workDocumentRenderEventListeners.add(callback);
          return () => workDocumentRenderEventListeners.delete(callback);
        },
      },
      requestDocumentRender: (input) =>
        transport.request(WS_METHODS.workRequestDocumentRender, input),
      getDocumentRender: (input) => transport.request(WS_METHODS.workGetDocumentRender, input),
      cancelDocumentRender: (input) =>
        transport.request(WS_METHODS.workCancelDocumentRender, input),
    },
    shell: {
      openInEditor: (cwd, editor) =>
        transport.request(WS_METHODS.shellOpenInEditor, { cwd, editor }),
      openExternal: async (url) => {
        if (window.desktopBridge) {
          const opened = await window.desktopBridge.openExternal(url);
          if (!opened) {
            throw new Error("Unable to open link.");
          }
          return;
        }

        // Some mobile browsers can return null here even when the tab opens.
        // Avoid false negatives and let the browser handle popup policy.
        window.open(url, "_blank", "noopener,noreferrer");
      },
      openPath: async (path) => {
        if (window.desktopBridge?.openPath) {
          await window.desktopBridge.openPath(path);
          return;
        }
        await window.desktopBridge?.showInFolder(path);
      },
      showInFolder: async (path) => {
        if (window.desktopBridge) {
          await window.desktopBridge.showInFolder(path);
        }
        // No-op in browser - this is a desktop-only feature
      },
    },
    git: {
      githubRepository: (input) => transport.request(WS_METHODS.gitGithubRepository, input),
      pull: (input) => transport.request(WS_METHODS.gitPull, input),
      status: (input) => transport.request(WS_METHODS.gitStatus, input),
      readWorkingTreeDiff: (input) => transport.request(WS_METHODS.gitReadWorkingTreeDiff, input),
      summarizeDiff: (input) =>
        transport.request(WS_METHODS.gitSummarizeDiff, input, {
          timeoutMs: null,
        }),
      runStackedAction: (input) =>
        transport.request(WS_METHODS.gitRunStackedAction, input, {
          timeoutMs: null,
        }),
      listBranches: (input) => transport.request(WS_METHODS.gitListBranches, input),
      createWorktree: (input) => transport.request(WS_METHODS.gitCreateWorktree, input),
      createDetachedWorktree: (input) =>
        transport.request(WS_METHODS.gitCreateDetachedWorktree, input),
      removeWorktree: (input) => transport.request(WS_METHODS.gitRemoveWorktree, input),
      createBranch: (input) => transport.request(WS_METHODS.gitCreateBranch, input),
      checkout: (input) => transport.request(WS_METHODS.gitCheckout, input),
      stashAndCheckout: (input) => transport.request(WS_METHODS.gitStashAndCheckout, input),
      stashDrop: (input) => transport.request(WS_METHODS.gitStashDrop, input),
      stashInfo: (input) => transport.request(WS_METHODS.gitStashInfo, input),
      removeIndexLock: (input) => transport.request(WS_METHODS.gitRemoveIndexLock, input),
      init: (input) => transport.request(WS_METHODS.gitInit, input),
      stageFiles: (input) => transport.request(WS_METHODS.gitStageFiles, input),
      unstageFiles: (input) => transport.request(WS_METHODS.gitUnstageFiles, input),
      handoffThread: (input) => transport.request(WS_METHODS.gitHandoffThread, input),
      resolvePullRequest: (input) => transport.request(WS_METHODS.gitResolvePullRequest, input),
      pullRequestSnapshot: (input) => transport.request(WS_METHODS.gitPullRequestSnapshot, input),
      mergePullRequest: (input) => transport.request(WS_METHODS.gitMergePullRequest, input),
      deletePullRequestBranch: (input) =>
        transport.request(WS_METHODS.gitDeletePullRequestBranch, input),
      preparePullRequestThread: (input) =>
        transport.request(WS_METHODS.gitPreparePullRequestThread, input),
      onActionProgress: (callback) => {
        gitActionProgressListeners.add(callback);
        return () => {
          gitActionProgressListeners.delete(callback);
        };
      },
    },
    contextMenu: {
      show: async <T extends string>(
        items: readonly ContextMenuItem<T>[],
        position?: { x: number; y: number },
      ): Promise<T | null> => {
        if (window.desktopBridge) {
          return window.desktopBridge.showContextMenu(items, position);
        }
        return showContextMenuFallback(items, position);
      },
    },
    server: {
      getConfig: () => transport.request(WS_METHODS.serverGetConfig),
      getEnvironment: () => transport.request(WS_METHODS.serverGetEnvironment),
      getSettings: () => transport.request(WS_METHODS.serverGetSettings),
      updateSettings: (input) => transport.request(WS_METHODS.serverUpdateSettings, input),
      getAuthSession: () => requestAuthJson<AuthSessionState>("/api/auth/session"),
      bootstrapAuth: (input: AuthBootstrapInput) =>
        requestAuthJson<AuthBootstrapResult>("/api/auth/bootstrap", {
          method: "POST",
          body: input,
        }),
      bootstrapBearerAuth: (input: AuthBootstrapInput) =>
        requestAuthJson<AuthBearerBootstrapResult>("/api/auth/bootstrap/bearer", {
          method: "POST",
          body: input,
        }),
      issueAuthWebSocketToken: () =>
        requestAuthJson<AuthWebSocketTokenResult>("/api/auth/ws-token", { method: "POST" }),
      createAuthPairingToken: (input?: AuthCreatePairingCredentialInput) =>
        requestAuthJson<AuthPairingCredentialResult>("/api/auth/pairing-token", {
          method: "POST",
          ...(input ? { body: input } : {}),
        }),
      listAuthPairingLinks: () =>
        requestAuthJson<ReadonlyArray<AuthPairingLink>>("/api/auth/pairing-links"),
      revokeAuthPairingLink: (input: AuthRevokePairingLinkInput) =>
        requestAuthJson<{ revoked: boolean }>("/api/auth/pairing-links/revoke", {
          method: "POST",
          body: input,
        }),
      listAuthClients: () => requestAuthJson<ReadonlyArray<AuthClientSession>>("/api/auth/clients"),
      revokeAuthClient: (input: AuthRevokeClientSessionInput) =>
        requestAuthJson<{ revoked: boolean }>("/api/auth/clients/revoke", {
          method: "POST",
          body: input,
        }),
      revokeOtherAuthClients: () =>
        requestAuthJson<{ revokedCount: number }>("/api/auth/clients/revoke-others", {
          method: "POST",
        }),
      refreshProviders: () => transport.request(WS_METHODS.serverRefreshProviders),
      updateProvider: (input) => transport.request(WS_METHODS.serverUpdateProvider, input),
      listWorktrees: () => transport.request(WS_METHODS.serverListWorktrees),
      listLocalServers: () => transport.request(WS_METHODS.serverListLocalServers),
      stopLocalServer: (input) => transport.request(WS_METHODS.serverStopLocalServer, input),
      getProviderUsageSnapshot: (input) =>
        transport.request(WS_METHODS.serverGetProviderUsageSnapshot, input),
      listProviderUsage: (input) => transport.request(WS_METHODS.serverListProviderUsage, input),
      getDiagnostics: () => transport.request(WS_METHODS.serverGetDiagnostics),
      generateThreadRecap: (input) =>
        transport.request(WS_METHODS.serverGenerateThreadRecap, input, {
          timeoutMs: null,
        }),
      generateNextMessageSuggestion: (input) =>
        transport.request(WS_METHODS.serverGenerateNextMessageSuggestion, input, {
          timeoutMs: null,
        }),
      generateAutomationIntent: (input) =>
        transport.request(WS_METHODS.serverGenerateAutomationIntent, input, {
          timeoutMs: null,
        }),
      transcribeVoice: (input) => transport.request(WS_METHODS.serverTranscribeVoice, input),
      upsertKeybinding: (input) => transport.request(WS_METHODS.serverUpsertKeybinding, input),
    },
    stats: {
      getProfileStats: (input) => transport.request(WS_METHODS.statsGetProfileStats, input),
      getProfileTokenStats: (input) =>
        transport.request(WS_METHODS.statsGetProfileTokenStats, input),
      getRecentStartups: (input) => transport.request(WS_METHODS.statsGetRecentStartups, input),
    },
    harnesses: {
      getProfileAccount: (input) =>
        transport.request(WS_METHODS.harnessProfileAccount, input, { timeoutMs: 35_000 }),
      listTools: () => transport.request(WS_METHODS.harnessListTools, {}, { timeoutMs: 30_000 }),
      maintainTool: (input) =>
        transport.request(WS_METHODS.harnessMaintainTool, input, { timeoutMs: null }),
      listAccounts: () =>
        transport.request(WS_METHODS.harnessListAccounts, {}, { timeoutMs: 30_000 }),
      startLogin: (input) =>
        transport.request(WS_METHODS.harnessStartLogin, input, { timeoutMs: 30_000 }),
      endLogin: (input) => transport.request(WS_METHODS.harnessEndLogin, input),
      listClaudeCompatibleKeys: () =>
        transport.request(WS_METHODS.harnessListClaudeCompatibleKeys, {}),
      setClaudeCompatibleKey: (input) =>
        transport.request(WS_METHODS.harnessSetClaudeCompatibleKey, input),
    },
    cliAccounts: {
      list: () => transport.request(WS_METHODS.cliAccountsList, {}),
      add: (input) => transport.request(WS_METHODS.cliAccountsAdd, input),
      remove: (input) => transport.request(WS_METHODS.cliAccountsRemove, input),
      setActive: (input) => transport.request(WS_METHODS.cliAccountsSetActive, input),
      usage: (input) => transport.request(WS_METHODS.cliAccountsUsage, input),
    },
    skillsStore: {
      snapshot: () => transport.request(WS_METHODS.skillsStoreSnapshot, {}, { timeoutMs: 30_000 }),
      search: (input) =>
        transport.request(WS_METHODS.skillsStoreSearch, input, { timeoutMs: 20_000 }),
      preview: (input) =>
        transport.request(WS_METHODS.skillsStorePreview, input, { timeoutMs: 30_000 }),
      install: (input) =>
        transport.request(WS_METHODS.skillsStoreInstall, input, { timeoutMs: 180_000 }),
      remove: (input) => transport.request(WS_METHODS.skillsStoreRemove, input),
    },
    codingPlans: {
      list: () => transport.request(WS_METHODS.codingPlansList, {}, { timeoutMs: 15_000 }),
      // Connecting validates the key against the provider first, so allow a slow network.
      connect: (input) =>
        transport.request(WS_METHODS.codingPlansConnect, input, { timeoutMs: 45_000 }),
      disconnect: (input) => transport.request(WS_METHODS.codingPlansDisconnect, input),
      importFromOpenCode: (input) =>
        transport.request(WS_METHODS.codingPlansImportFromOpenCode, input, { timeoutMs: 45_000 }),
    },
    cloud: {
      getStatus: () => transport.request(WS_METHODS.cloudGetStatus, {}, { timeoutMs: 20_000 }),
      startSignIn: () => transport.request(WS_METHODS.cloudStartSignIn, {}, { timeoutMs: 20_000 }),
      pollSignIn: (input) =>
        transport.request(WS_METHODS.cloudPollSignIn, input, { timeoutMs: 20_000 }),
      signOut: () => transport.request(WS_METHODS.cloudSignOut, {}, { timeoutMs: 20_000 }),
      startBrowserSignIn: () =>
        transport.request(WS_METHODS.cloudStartBrowserSignIn, {}, { timeoutMs: 20_000 }),
      completeBrowserSignIn: (input) =>
        transport.request(WS_METHODS.cloudCompleteBrowserSignIn, input, { timeoutMs: 20_000 }),
    },
    sites: {
      list: () => transport.request(WS_METHODS.sitesList, {}, { timeoutMs: 20_000 }),
      projectStatus: (input) =>
        transport.request(WS_METHODS.sitesProjectStatus, input, { timeoutMs: 20_000 }),
      nameAvailable: (input) =>
        transport.request(WS_METHODS.sitesNameAvailable, input, { timeoutMs: 20_000 }),
      // A publish runs the project's build (up to 5 minutes), uploads, and waits for checks.
      publish: (input) =>
        transport.request(WS_METHODS.sitesPublish, input, { timeoutMs: 9 * 60_000 }),
      unpublish: (input) =>
        transport.request(WS_METHODS.sitesUnpublish, input, { timeoutMs: 60_000 }),
    },
    provider: {
      getComposerCapabilities: (input) =>
        transport.request(WS_METHODS.providerGetComposerCapabilities, input),
      compactThread: (input) => transport.request(WS_METHODS.providerCompactThread, input),
      prewarmSession: (input) => transport.request(WS_METHODS.providerPrewarmSession, input),
      listCommands: (input) => transport.request(WS_METHODS.providerListCommands, input),
      listSkills: (input) => transport.request(WS_METHODS.providerListSkills, input),
      listSkillsCatalog: (input) => transport.request(WS_METHODS.providerListSkillsCatalog, input),
      listPlugins: (input) => transport.request(WS_METHODS.providerListPlugins, input),
      readPlugin: (input) => transport.request(WS_METHODS.providerReadPlugin, input),
      listModels: (input) =>
        transport.request(WS_METHODS.providerListModels, input, {
          timeoutMs: input.provider === "opencode" ? 25_000 : 15_000,
        }),
      listAgents: (input) => transport.request(WS_METHODS.providerListAgents, input),
      listModelProviders: (input) =>
        transport.request(WS_METHODS.openCodeListModelProviders, input, { timeoutMs: 25_000 }),
    },
    orchestration: {
      getSnapshot: () => transport.request(ORCHESTRATION_WS_METHODS.getSnapshot),
      getShellSnapshot: () => transport.request(ORCHESTRATION_WS_METHODS.getShellSnapshot),
      dispatchCommand: (command) => {
        return transport.request(ORCHESTRATION_WS_METHODS.dispatchCommand, {
          command: omitNullUserInputAnswers(command),
        });
      },
      importThread: (input) => transport.request(ORCHESTRATION_WS_METHODS.importThread, input),
      repairState: () => transport.request(ORCHESTRATION_WS_METHODS.repairState),
      getTurnDiff: (input) => transport.request(ORCHESTRATION_WS_METHODS.getTurnDiff, input),
      getMessagePage: (input) => transport.request(ORCHESTRATION_WS_METHODS.getMessagePage, input),
      getFullThreadDiff: (input) =>
        transport.request(ORCHESTRATION_WS_METHODS.getFullThreadDiff, input),
      replayEvents: (fromSequenceExclusive, threadId) =>
        transport.request(ORCHESTRATION_WS_METHODS.replayEvents, {
          fromSequenceExclusive,
          ...(threadId ? { threadId } : {}),
        }),
      subscribeShell: () => transport.request<void>(ORCHESTRATION_WS_METHODS.subscribeShell, {}),
      unsubscribeShell: () =>
        transport.request<void>(ORCHESTRATION_WS_METHODS.unsubscribeShell, {}),
      subscribeThread: (input) =>
        transport.request<void>(ORCHESTRATION_WS_METHODS.subscribeThread, {
          ...input,
          recentMessages: true,
        }),
      unsubscribeThread: (input) =>
        transport.request<void>(ORCHESTRATION_WS_METHODS.unsubscribeThread, input),
      onDomainEvent: (callback) => {
        orchestrationDomainEventListeners.add(callback);
        return () => {
          orchestrationDomainEventListeners.delete(callback);
        };
      },
      onShellEvent: (callback) => {
        orchestrationShellEventListeners.add(callback);
        return () => {
          orchestrationShellEventListeners.delete(callback);
        };
      },
      onThreadEvent: (callback) => {
        orchestrationThreadEventListeners.add(callback);
        return () => {
          orchestrationThreadEventListeners.delete(callback);
        };
      },
    },
    machine: {
      capabilities: () => transport.request(MACHINE_WS_METHODS.hostCapabilities, {}),
      phonePairing: () => transport.request(MACHINE_WS_METHODS.phonePairing, {}),
      refreshPhonePairing: () => transport.request(MACHINE_WS_METHODS.phonePairingRefresh, {}),
      accessAddresses: () => transport.request(MACHINE_WS_METHODS.accessAddresses, {}),
      createAccessLink: (input) => transport.request(MACHINE_WS_METHODS.accessCreateLink, input),
      listAccess: () => transport.request(MACHINE_WS_METHODS.accessList, {}),
      revokeAccessLink: (id) => transport.request(MACHINE_WS_METHODS.accessRevokeLink, { id }),
      revokeAccessDevice: (id) => transport.request(MACHINE_WS_METHODS.accessRevokeDevice, { id }),
    },
    servers: {
      list: () => transport.request(WS_METHODS.serversList, {}),
      create: (input) => transport.request(WS_METHODS.serversCreate, input),
      update: (input) => transport.request(WS_METHODS.serversUpdate, input),
      delete: (input) => transport.request(WS_METHODS.serversDelete, input),
      testConnection: (input) =>
        transport.request(WS_METHODS.serversTestConnection, input, { timeoutMs: 45_000 }),
      trustHostKey: (input) =>
        transport.request(WS_METHODS.serversTrustHostKey, input, { timeoutMs: 45_000 }),
      refreshStats: (input) =>
        transport.request(WS_METHODS.serversRefreshStats, input, { timeoutMs: 45_000 }),
      importPreview: () => transport.request(WS_METHODS.serversImportPreview, {}),
      importApply: (input) => transport.request(WS_METHODS.serversImportApply, input),
      checkCapabilities: () => transport.request(WS_METHODS.serversCheckCapabilities, {}),
      listLocalKeys: () => transport.request(WS_METHODS.serversListLocalKeys, {}),
      resolveCommand: (input) => transport.request(WS_METHODS.serversResolveCommand, input),
      listCommands: (input) => transport.request(WS_METHODS.serversListCommands, input),
      onEvent: (callback) => {
        serverEventListeners.add(callback);
        return () => {
          serverEventListeners.delete(callback);
        };
      },
    },
    history: {
      syncPastChats: () => transport.request(WS_METHODS.historySyncPastChats, {}),
    },
    bots: {
      list: () => transport.request(WS_METHODS.botsList, {}),
      create: (input) => transport.request(WS_METHODS.botsCreate, input),
      update: (input) => transport.request(WS_METHODS.botsUpdate, input),
      delete: (input) => transport.request(WS_METHODS.botsDelete, input),
      readHome: (input) => transport.request(WS_METHODS.botsReadHome, input),
      writeMemory: (input) => transport.request(WS_METHODS.botsWriteMemory, input),
      memoryHistory: (input) => transport.request(WS_METHODS.botsMemoryHistory, input),
      restoreMemory: (input) => transport.request(WS_METHODS.botsRestoreMemory, input),
      listOutputs: (input) => transport.request(WS_METHODS.botsListOutputs, input),
      exportBot: (input) => transport.request(WS_METHODS.botsExport, input),
      previewImport: (source) => transport.request(WS_METHODS.botsPreviewImport, { source }),
      fetchCatalog: () => transport.request(WS_METHODS.botsFetchCatalog, {}),
      listApprovals: () => transport.request(WS_METHODS.botsApprovalsList, {}),
      resolveApproval: (input) => transport.request(WS_METHODS.botsApprovalsResolve, input),
      getProfile: () => transport.request(WS_METHODS.botsProfileGet, {}),
      setProfile: (profile) => transport.request(WS_METHODS.botsProfileSet, profile),
    },
    groups: {
      list: () => transport.request(WS_METHODS.groupsList, {}),
      create: (input) => transport.request(WS_METHODS.groupsCreate, input),
      update: (input) => transport.request(WS_METHODS.groupsUpdate, input),
      delete: (input) => transport.request(WS_METHODS.groupsDelete, input),
      addMember: (input) => transport.request(WS_METHODS.groupsAddMember, input),
      updateMember: (input) => transport.request(WS_METHODS.groupsUpdateMember, input),
      removeMember: (input) => transport.request(WS_METHODS.groupsRemoveMember, input),
      stopMember: (input) => transport.request(WS_METHODS.groupsStopMember, input),
      resolvePause: (input) => transport.request(WS_METHODS.groupsResolvePause, input),
      resetMember: (input) => transport.request(WS_METHODS.groupsResetMember, input),
      undoRound: (input) => transport.request(WS_METHODS.groupsUndoRound, input),
      react: (input) => transport.request(WS_METHODS.groupsReact, input),
      missionPlan: (input) => transport.request(WS_METHODS.groupsMissionPlan, input),
      missionStart: (input) => transport.request(WS_METHODS.groupsMissionStart, input),
      missionStop: (input) => transport.request(WS_METHODS.groupsMissionStop, input),
      missionRemoveStep: (input) => transport.request(WS_METHODS.groupsMissionRemoveStep, input),
      inviteGuest: (input) => transport.request(WS_METHODS.groupsInviteGuest, input),
      updateGuest: (input) => transport.request(WS_METHODS.groupsUpdateGuest, input),
      removeGuest: (input) => transport.request(WS_METHODS.groupsRemoveGuest, input),
      onEvent: (callback) => {
        groupEventListeners.add(callback);
        return () => {
          groupEventListeners.delete(callback);
        };
      },
    },
    automation: {
      list: (input) => transport.request(WS_METHODS.automationList, input),
      create: (input) => transport.request(WS_METHODS.automationCreate, input),
      update: (input) => transport.request(WS_METHODS.automationUpdate, input),
      delete: (input) => transport.request(WS_METHODS.automationDelete, input),
      runNow: (input) => transport.request(WS_METHODS.automationRunNow, input),
      cancelRun: (input) => transport.request(WS_METHODS.automationCancelRun, input),
      markRunRead: (input) => transport.request(WS_METHODS.automationMarkRunRead, input),
      archiveRun: (input) => transport.request(WS_METHODS.automationArchiveRun, input),
      webhookEnable: (input) => transport.request(WS_METHODS.automationWebhookEnable, input),
      webhookDisable: (input) => transport.request(WS_METHODS.automationWebhookDisable, input),
      webhookStatus: (input) => transport.request(WS_METHODS.automationWebhookStatus, input),
      onEvent: (callback) => {
        automationEventListeners.add(callback);
        return () => {
          automationEventListeners.delete(callback);
        };
      },
    },

    browser: {
      open: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.open(input);
        }
        const state = ensureFallbackBrowserWorkspace(input.threadId);
        if (input.initialUrl && state.tabs.length > 0) {
          const activeTab = resolveFallbackBrowserTab(state);
          activeTab.url = input.initialUrl;
          activeTab.title = defaultBrowserTitle(input.initialUrl);
          activeTab.lastCommittedUrl = input.initialUrl;
        }
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      close: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.close(input);
        }
        const state = getFallbackBrowserState(input.threadId);
        state.open = false;
        state.activeTabId = null;
        state.tabs = [];
        state.lastError = null;
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      hide: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.hide(input);
        }
      },
      getState: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.getState(input);
        }
        return cloneBrowserState(getFallbackBrowserState(input.threadId));
      },
      setPanelBounds: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.setPanelBounds(input);
          return;
        }
      },
      attachWebview: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.attachWebview(input);
        }
        return cloneBrowserState(getFallbackBrowserState(input.threadId));
      },
      detachWebview: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.detachWebview(input);
        }
      },
      copyLink: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.copyLink(input);
          return;
        }
        throw new Error("Copying the browser link requires the desktop app.");
      },
      copyScreenshotToClipboard: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.copyScreenshotToClipboard(input);
          return;
        }
        throw new Error("Browser screenshots require the desktop app.");
      },
      captureScreenshot: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.captureScreenshot(input);
        }
        throw new Error("Browser screenshots require the desktop app.");
      },
      annotationCommand: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.annotationCommand(input);
          return;
        }
        throw new Error("Browser annotations require the desktop app.");
      },
      captureAnnotation: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.captureAnnotation(input);
        }
        throw new Error("Browser annotations require the desktop app.");
      },
      executeCdp: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.executeCdp(input);
        }
        throw new Error("Browser automation requires the desktop app.");
      },
      navigate: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.navigate(input);
        }
        const state = ensureFallbackBrowserWorkspace(input.threadId);
        const tab = resolveFallbackBrowserTab(state, input.tabId);
        tab.url = input.url;
        tab.title = defaultBrowserTitle(input.url);
        tab.lastCommittedUrl = input.url;
        tab.lastError = null;
        tab.status = "live";
        state.activeTabId = tab.id;
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      reload: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.reload(input);
        }
        return cloneBrowserState(getFallbackBrowserState(input.threadId));
      },
      goBack: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.goBack(input);
        }
        return cloneBrowserState(getFallbackBrowserState(input.threadId));
      },
      goForward: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.goForward(input);
        }
        return cloneBrowserState(getFallbackBrowserState(input.threadId));
      },
      newTab: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.newTab(input);
        }
        const state = ensureFallbackBrowserWorkspace(input.threadId);
        const tab = createFallbackTab(input.url);
        state.tabs = [...state.tabs, tab];
        if (input.activate !== false || !state.activeTabId) {
          state.activeTabId = tab.id;
        }
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      closeTab: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.closeTab(input);
        }
        const state = ensureFallbackBrowserWorkspace(input.threadId);
        const nextTabs = state.tabs.filter((tab) => tab.id !== input.tabId);
        if (nextTabs.length === state.tabs.length) {
          return cloneBrowserState(state);
        }
        state.tabs = nextTabs;
        if (nextTabs.length === 0) {
          const replacementTab = createFallbackTab();
          state.tabs = [replacementTab];
          state.activeTabId = replacementTab.id;
          state.lastError = null;
        } else if (!state.tabs.some((tab) => tab.id === state.activeTabId)) {
          state.activeTabId = state.tabs[0]?.id ?? null;
        }
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      selectTab: async (input) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.selectTab(input);
        }
        const state = ensureFallbackBrowserWorkspace(input.threadId);
        const tab = resolveFallbackBrowserTab(state, input.tabId);
        state.activeTabId = tab.id;
        markFallbackBrowserStateChanged(state);
        return emitFallbackBrowserState(input.threadId);
      },
      openDevTools: async (input) => {
        if (window.desktopBridge) {
          await window.desktopBridge.browser.openDevTools(input);
        }
      },
      onState: (callback) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.onState(callback);
        }
        fallbackBrowserStateListeners.add(callback);
        return () => {
          fallbackBrowserStateListeners.delete(callback);
        };
      },
      onCopyLink: (callback) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.onBrowserCopyLink(callback);
        }
        return () => {};
      },
      onAnnotationEvent: (callback) => {
        if (window.desktopBridge) {
          return window.desktopBridge.browser.onAnnotationEvent(callback);
        }
        return () => {};
      },
    },
  };

  instance = { api, transport };
  return api;
}

/**
 * Moves the live connection to the backend URL the desktop bridge reports now (a DJL machine
 * switch, or the active machine's tunnel moving) without reloading the page. A no-op before
 * the first connection: that one reads the current URL itself.
 */
export function retargetWsNativeApi(options: { readonly newBackend: boolean }): void {
  instance?.transport.retarget(options);
}

// Browser-mode tests mount full app roots repeatedly in one page; reset the
// singleton so each test gets a fresh WebSocket stream and cached push state.
export function resetWsNativeApiForTest(): void {
  void instance?.transport.dispose();
  instance = null;
  welcomeListeners.clear();
  serverConfigUpdatedListeners.clear();
  serverProviderStatusesUpdatedListeners.clear();
  serverMaintenanceUpdatedListeners.clear();
  serverSettingsUpdatedListeners.clear();
  gitActionProgressListeners.clear();
  terminalEventListeners.clear();
  projectDevServerEventListeners.clear();
  workDocumentRenderEventListeners.clear();
  localModelEventListeners.clear();
  automationEventListeners.clear();
  serverEventListeners.clear();
  groupEventListeners.clear();
  orchestrationDomainEventListeners.clear();
  orchestrationShellEventListeners.clear();
  orchestrationThreadEventListeners.clear();
  fallbackBrowserStateListeners.clear();
  fallbackBrowserStates.clear();
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    instance?.transport.dispose();
    instance = null;
    welcomeListeners.clear();
    serverConfigUpdatedListeners.clear();
    serverProviderStatusesUpdatedListeners.clear();
    serverSettingsUpdatedListeners.clear();
    gitActionProgressListeners.clear();
    terminalEventListeners.clear();
    projectDevServerEventListeners.clear();
    workDocumentRenderEventListeners.clear();
    localModelEventListeners.clear();
    orchestrationDomainEventListeners.clear();
    orchestrationShellEventListeners.clear();
    orchestrationThreadEventListeners.clear();
    fallbackBrowserStateListeners.clear();
  });
}
