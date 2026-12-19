// FILE: wsNativeApi.test.ts
// Purpose: Verifies the WebSocket-backed NativeApi adapter and push listener fanout.
// Layer: Web transport tests
// Depends on: wsTransport mock plus contracts channel constants.

import {
  ApprovalRequestId,
  AutomationId,
  AutomationRunId,
  GroupId,
  CommandId,
  type ContextMenuItem,
  EventId,
  ORCHESTRATION_WS_CHANNELS,
  ORCHESTRATION_WS_METHODS,
  type OrchestrationEvent,
  ProjectId,
  ThreadId,
  type WsPushChannel,
  type WsPushData,
  type WsPushMessage,
  WS_CHANNELS,
  WS_METHODS,
  type WsPush,
  type ServerProviderStatus,
} from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hardwareProfileFixture } from "./test/localModelsFixture";

const requestMock = vi.fn<(...args: Array<unknown>) => Promise<unknown>>();
const showContextMenuFallbackMock =
  vi.fn<
    <T extends string>(
      items: readonly ContextMenuItem<T>[],
      position?: { x: number; y: number },
    ) => Promise<T | null>
  >();
const channelListeners = new Map<string, Set<(message: WsPush) => void>>();
const latestPushByChannel = new Map<string, WsPush>();
const subscribeMock = vi.fn<
  (
    channel: string,
    listener: (message: WsPush) => void,
    options?: { replayLatest?: boolean },
  ) => () => void
>((channel, listener, options) => {
  const listeners = channelListeners.get(channel) ?? new Set<(message: WsPush) => void>();
  listeners.add(listener);
  channelListeners.set(channel, listeners);
  const latest = latestPushByChannel.get(channel);
  if (latest && options?.replayLatest) {
    listener(latest);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      channelListeners.delete(channel);
    }
  };
});

vi.mock("./wsTransport", () => {
  return {
    WsTransport: class MockWsTransport {
      request = requestMock;
      subscribe = subscribeMock;
      onStateChange() {
        return () => undefined;
      }
      getLatestPush(channel: string) {
        return latestPushByChannel.get(channel) ?? null;
      }
    },
  };
});

vi.mock("./contextMenuFallback", () => ({
  showContextMenuFallback: showContextMenuFallbackMock,
}));

const showRemoteFolderPromptMock = vi.hoisted(() => vi.fn());
vi.mock("./machines/remoteFolderPrompt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./machines/remoteFolderPrompt")>()),
  showRemoteFolderPrompt: showRemoteFolderPromptMock,
}));

let nextPushSequence = 1;

function emitPush<C extends WsPushChannel>(channel: C, data: WsPushData<C>): void {
  const listeners = channelListeners.get(channel);
  const message = {
    type: "push" as const,
    sequence: nextPushSequence++,
    channel,
    data,
  } as WsPushMessage<C>;
  latestPushByChannel.set(channel, message);
  if (!listeners) return;
  for (const listener of listeners) {
    listener(message);
  }
}

function getWindowForTest(): Window & typeof globalThis & { desktopBridge?: unknown } {
  const testGlobal = globalThis as typeof globalThis & {
    window?: Window & typeof globalThis & { desktopBridge?: unknown };
  };
  if (!testGlobal.window) {
    testGlobal.window = {} as Window & typeof globalThis & { desktopBridge?: unknown };
  }
  return testGlobal.window;
}

const defaultProviders: ReadonlyArray<ServerProviderStatus> = [
  {
    provider: "codex",
    status: "ready",
    available: true,
    authStatus: "authenticated",
    checkedAt: "2026-01-01T00:00:00.000Z",
  },
];

beforeEach(() => {
  vi.resetModules();
  requestMock.mockReset();
  showContextMenuFallbackMock.mockReset();
  subscribeMock.mockClear();
  channelListeners.clear();
  latestPushByChannel.clear();
  nextPushSequence = 1;
  Reflect.deleteProperty(getWindowForTest(), "desktopBridge");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("wsNativeApi folder picker on remote machines", () => {
  beforeEach(() => showRemoteFolderPromptMock.mockReset());

  const machinesBridge = (activeId: string) => ({
    getState: vi.fn(async () => ({
      activeId,
      machines: [
        {
          id: "vps",
          name: "hk-vps",
          kind: "ssh",
          serverId: "srv-hk",
          endpoint: null,
          version: "0.8.0",
          status: "connected",
          message: null,
        },
      ],
    })),
  });

  it("asks for a path on the remote machine instead of opening the system picker", async () => {
    // The desktop refuses the system picker while a remote machine is active.
    const pickFolder = vi.fn(async () => {
      throw new Error("type the path on that machine instead");
    });
    Reflect.set(getWindowForTest(), "desktopBridge", {
      pickFolder,
      machines: machinesBridge("vps"),
    });
    showRemoteFolderPromptMock.mockResolvedValueOnce("/srv/app");
    const { createWsNativeApi } = await import("./wsNativeApi");

    // Add project, the project picker and the workspace pickers all go through this call.
    await expect(createWsNativeApi().dialogs.pickFolder()).resolves.toBe("/srv/app");
    expect(showRemoteFolderPromptMock).toHaveBeenCalledWith("hk-vps");
    expect(pickFolder).not.toHaveBeenCalled();
  });

  it("keeps the system picker on this computer", async () => {
    const pickFolder = vi.fn(async () => "/Users/me/project");
    Reflect.set(getWindowForTest(), "desktopBridge", {
      pickFolder,
      machines: machinesBridge("local"),
    });
    const { createWsNativeApi } = await import("./wsNativeApi");

    await expect(createWsNativeApi().dialogs.pickFolder()).resolves.toBe("/Users/me/project");
    expect(showRemoteFolderPromptMock).not.toHaveBeenCalled();
  });
});

describe("wsNativeApi", () => {
  it("delivers and caches valid server.welcome payloads", async () => {
    const { createWsNativeApi, onServerWelcome } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerWelcome(listener);

    const payload = { cwd: "/tmp/workspace", homeDir: "/Users/tester", projectName: "djl-code" };
    emitPush(WS_CHANNELS.serverWelcome, payload);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining(payload));

    const lateListener = vi.fn();
    onServerWelcome(lateListener);

    expect(lateListener).toHaveBeenCalledTimes(1);
    expect(lateListener).toHaveBeenCalledWith(expect.objectContaining(payload));
  });

  it("preserves bootstrap ids from server.welcome payloads", async () => {
    const { createWsNativeApi, onServerWelcome } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerWelcome(listener);

    emitPush(WS_CHANNELS.serverWelcome, {
      cwd: "/tmp/workspace",
      homeDir: "/Users/tester",
      projectName: "djl-code",
      bootstrapProjectId: ProjectId.makeUnsafe("project-1"),
      bootstrapThreadId: ThreadId.makeUnsafe("thread-1"),
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        cwd: "/tmp/workspace",
        homeDir: "/Users/tester",
        projectName: "djl-code",
        bootstrapProjectId: "project-1",
        bootstrapThreadId: "thread-1",
      }),
    );
  });

  it("delivers successive server.welcome payloads to active listeners", async () => {
    const { createWsNativeApi, onServerWelcome } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerWelcome(listener);

    emitPush(WS_CHANNELS.serverWelcome, {
      cwd: "/tmp/one",
      homeDir: "/Users/tester",
      projectName: "one",
    });
    emitPush(WS_CHANNELS.serverWelcome, {
      cwd: "/tmp/workspace",
      homeDir: "/Users/tester",
      projectName: "djl-code",
    });

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cwd: "/tmp/workspace",
        homeDir: "/Users/tester",
        projectName: "djl-code",
      }),
    );
  });

  it("delivers and caches valid server.configUpdated payloads", async () => {
    const { createWsNativeApi, onServerConfigUpdated } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerConfigUpdated(listener);

    const payload = {
      issues: [
        {
          kind: "keybindings.invalid-entry",
          index: 1,
          message: "Entry at index 1 is invalid.",
        },
      ],
      providers: defaultProviders,
    } as const;
    emitPush(WS_CHANNELS.serverConfigUpdated, payload);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(payload);

    const lateListener = vi.fn();
    onServerConfigUpdated(lateListener);
    expect(lateListener).toHaveBeenCalledTimes(1);
    expect(lateListener).toHaveBeenCalledWith(payload);
  });

  it("delivers successive server.configUpdated payloads to active listeners", async () => {
    const { createWsNativeApi, onServerConfigUpdated } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerConfigUpdated(listener);

    emitPush(WS_CHANNELS.serverConfigUpdated, {
      issues: [{ kind: "keybindings.malformed-config", message: "bad json" }],
      providers: defaultProviders,
    });
    emitPush(WS_CHANNELS.serverConfigUpdated, {
      issues: [],
      providers: defaultProviders,
    });

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith({
      issues: [],
      providers: defaultProviders,
    });
  });

  it("delivers and caches provider-only status updates", async () => {
    const { createWsNativeApi, onServerProviderStatusesUpdated } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerProviderStatusesUpdated(listener);

    const payload = {
      providers: defaultProviders,
    } as const;
    emitPush(WS_CHANNELS.serverProviderStatusesUpdated, payload);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(payload);

    const lateListener = vi.fn();
    onServerProviderStatusesUpdated(lateListener);
    expect(lateListener).toHaveBeenCalledTimes(1);
    expect(lateListener).toHaveBeenCalledWith(payload);
  });

  it("delivers and caches server settings updates", async () => {
    const { createWsNativeApi, onServerSettingsUpdated } = await import("./wsNativeApi");

    createWsNativeApi();
    const listener = vi.fn();
    onServerSettingsUpdated(listener);

    const payload = {
      settings: {
        enableAssistantStreaming: true,
        enableProviderUpdateChecks: true,
        enableAutomaticProviderUpdates: false,
        importPastChats: true,
        defaultThreadEnvMode: "local",
        addProjectBaseDirectory: "",
        textGenerationModelSelection: { provider: "codex", model: "gpt-5.4-mini" },
        providers: {
          codex: { enabled: true, binaryPath: "codex", homePath: "", customModels: [] },
          claudeAgent: { enabled: true, binaryPath: "claude", launchArgs: "", customModels: [] },
          cursor: { enabled: false, binaryPath: "agent", apiEndpoint: "", customModels: [] },
          gemini: { enabled: true, binaryPath: "gemini", customModels: [] },
          grok: { enabled: true, binaryPath: "grok", customModels: [] },
          kimi: { region: "existing", enabled: true, binaryPath: "kimi", customModels: [] },
          iflow: { enabled: true, binaryPath: "iflow", customModels: [] },
          qwen: { enabled: true, binaryPath: "qwen", customModels: [] },
          copilot: { enabled: true, binaryPath: "copilot", customModels: [] },
          codebuddy: { enabled: true, binaryPath: "codebuddy", customModels: [] },
          doubao: { enabled: true, binaryPath: "claude", region: "china", customModels: [] },
          deepseek: { enabled: true, binaryPath: "claude", customModels: [] },
          muse: { enabled: true, binaryPath: "muse", customModels: [] },
          droid: { enabled: true, binaryPath: "droid", customModels: [] },
          kilo: {
            enabled: true,
            binaryPath: "kilo",
            serverUrl: "",
            serverPassword: "",
            customModels: [],
          },
          opencode: {
            enabled: true,
            binaryPath: "opencode",
            serverUrl: "",
            serverPassword: "",
            experimentalWebSockets: false,
            customModels: [],
          },
          pi: { enabled: true, binaryPath: "pi", agentDir: "", customModels: [] },
          djlCloud: { enabled: true, region: "auto" },
          localChat: { enabled: true },
        },
        skills: { disabled: [] },
        dictation: { engine: "auto", whisperModel: "base", language: "auto" },
        voiceAgent: {
          enabled: false,
          speaking: { provider: "system", voiceId: "", voiceName: "", model: "", speed: 1 },
          minimaxRegion: "international",
          hearing: "sameAsSpeaking",
          character: { name: "DJL", style: "friendly", instructions: "" },
          greeting: "",
          callMe: "",
          widget: true,
          wakeWord: true,
        },
        cliAccounts: { accounts: [], active: {}, autoSwitch: true },
      },
    } as const;
    emitPush(WS_CHANNELS.serverSettingsUpdated, payload);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(payload);

    const lateListener = vi.fn();
    onServerSettingsUpdated(lateListener);
    expect(lateListener).toHaveBeenCalledTimes(1);
    expect(lateListener).toHaveBeenCalledWith(payload);
  });

  it("forwards valid terminal and orchestration events", async () => {
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const onTerminalEvent = vi.fn();
    const onDomainEvent = vi.fn();
    const onActionProgress = vi.fn();

    api.terminal.onEvent(onTerminalEvent);
    api.orchestration.onDomainEvent(onDomainEvent);
    api.git.onActionProgress(onActionProgress);

    const terminalEvent = {
      threadId: "thread-1",
      terminalId: "terminal-1",
      createdAt: "2026-02-24T00:00:00.000Z",
      type: "output",
      data: "hello",
    } as const;
    emitPush(WS_CHANNELS.terminalEvent, terminalEvent);

    const orchestrationEvent = {
      sequence: 1,
      eventId: EventId.makeUnsafe("event-1"),
      aggregateKind: "project",
      aggregateId: ProjectId.makeUnsafe("project-1"),
      occurredAt: "2026-02-24T00:00:00.000Z",
      commandId: null,
      causationEventId: null,
      correlationId: null,
      metadata: {},
      type: "project.created",
      payload: {
        projectId: ProjectId.makeUnsafe("project-1"),
        kind: "project",
        title: "Project",
        workspaceRoot: "/tmp/workspace",
        defaultModelSelection: null,
        scripts: [],
        createdAt: "2026-02-24T00:00:00.000Z",
        updatedAt: "2026-02-24T00:00:00.000Z",
      },
    } satisfies Extract<OrchestrationEvent, { type: "project.created" }>;
    emitPush(ORCHESTRATION_WS_CHANNELS.domainEvent, orchestrationEvent);
    emitPush(WS_CHANNELS.gitActionProgress, {
      actionId: "action-1",
      cwd: "/repo",
      action: "commit",
      kind: "phase_started",
      phase: "commit",
      label: "Committing...",
    });

    expect(onTerminalEvent).toHaveBeenCalledTimes(1);
    expect(onTerminalEvent).toHaveBeenCalledWith(terminalEvent);
    expect(onDomainEvent).toHaveBeenCalledTimes(1);
    expect(onDomainEvent).toHaveBeenCalledWith(orchestrationEvent);
    expect(onActionProgress).toHaveBeenCalledTimes(1);
    expect(onActionProgress).toHaveBeenCalledWith({
      actionId: "action-1",
      cwd: "/repo",
      action: "commit",
      kind: "phase_started",
      phase: "commit",
      label: "Committing...",
    });
  });

  it("forwards automation requests and events", async () => {
    requestMock.mockResolvedValue({ definitions: [], runs: [] });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const onAutomationEvent = vi.fn();
    const unsubscribe = api.automation.onEvent(onAutomationEvent);

    await api.automation.list({ projectId: ProjectId.makeUnsafe("project-1") });
    await api.automation.runNow({ automationId: AutomationId.makeUnsafe("automation-1") });
    await api.automation.markRunRead({
      runId: AutomationRunId.makeUnsafe("automation-run-1"),
      unread: false,
    });
    await api.automation.archiveRun({
      runId: AutomationRunId.makeUnsafe("automation-run-1"),
      archived: true,
    });
    const automationId = AutomationId.makeUnsafe("automation-1");
    await api.automation.webhookEnable({ id: automationId, acknowledgeOutsideInput: true });
    await api.automation.webhookStatus({ id: automationId });
    await api.automation.webhookDisable({ id: automationId });

    const event = {
      type: "definition-deleted",
      automationId: AutomationId.makeUnsafe("automation-1"),
    } as const;
    emitPush(WS_CHANNELS.automationEvent, event);
    unsubscribe();
    emitPush(WS_CHANNELS.automationEvent, {
      type: "definition-deleted",
      automationId: AutomationId.makeUnsafe("automation-2"),
    });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationList, {
      projectId: "project-1",
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationRunNow, {
      automationId: "automation-1",
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationMarkRunRead, {
      runId: "automation-run-1",
      unread: false,
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationArchiveRun, {
      runId: "automation-run-1",
      archived: true,
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationWebhookEnable, {
      id: "automation-1",
      acknowledgeOutsideInput: true,
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationWebhookStatus, {
      id: "automation-1",
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.automationWebhookDisable, {
      id: "automation-1",
    });
    expect(onAutomationEvent).toHaveBeenCalledTimes(1);
    expect(onAutomationEvent).toHaveBeenCalledWith(event);
  });

  it("forwards group requests and events", async () => {
    requestMock.mockResolvedValue({ groups: [], replies: [] });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const onGroupEvent = vi.fn();
    const unsubscribe = api.groups.onEvent(onGroupEvent);
    const input = { name: "Launch", members: [{ provider: "codex" as const }] };
    await api.groups.list();
    await api.groups.create(input);

    const event = {
      type: "group.deleted",
      groupId: GroupId.makeUnsafe("group-1"),
      folder: "/tmp/group-1",
    } as const;
    emitPush(WS_CHANNELS.groupEvent, event);
    unsubscribe();
    emitPush(WS_CHANNELS.groupEvent, { ...event, groupId: GroupId.makeUnsafe("group-2") });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.groupsList, {});
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.groupsCreate, input);
    expect(onGroupEvent).toHaveBeenCalledTimes(1);
    expect(onGroupEvent).toHaveBeenCalledWith(event);
  });

  it("wraps orchestration dispatch commands in the command envelope", async () => {
    requestMock.mockResolvedValue(undefined);
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const command = {
      type: "project.create",
      commandId: CommandId.makeUnsafe("cmd-1"),
      projectId: ProjectId.makeUnsafe("project-1"),
      kind: "project",
      title: "Project",
      workspaceRoot: "/tmp/project",
      defaultModelSelection: {
        provider: "codex",
        model: "gpt-5-codex",
      },
      createdAt: "2026-02-24T00:00:00.000Z",
    } as const;
    await api.orchestration.dispatchCommand(command);

    expect(requestMock).toHaveBeenCalledWith(ORCHESTRATION_WS_METHODS.dispatchCommand, {
      command,
    });
  });

  it("forwards terminal output ACKs to the websocket transport", async () => {
    requestMock.mockResolvedValue(undefined);
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const input = { threadId: "thread-1", terminalId: "default", bytes: 4096 };
    await api.terminal.ackOutput(input);

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.terminalAckOutput, input);
  });

  it("omits null user-input answers before dispatching to orchestration", async () => {
    requestMock.mockResolvedValue(undefined);
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();

    const command = {
      type: "thread.user-input.respond",
      commandId: CommandId.makeUnsafe("cmd-user-input-null"),
      threadId: ThreadId.makeUnsafe("thread-1"),
      requestId: ApprovalRequestId.makeUnsafe("request-1"),
      answers: {
        Language: null,
        Runtime: "Bun",
      },
      createdAt: "2026-02-24T00:00:00.000Z",
    } as const;
    await api.orchestration.dispatchCommand(command);

    expect(requestMock).toHaveBeenCalledWith(ORCHESTRATION_WS_METHODS.dispatchCommand, {
      command: {
        ...command,
        answers: {
          Runtime: "Bun",
        },
      },
    });
  });

  it("forwards workspace file writes to the websocket project method", async () => {
    requestMock.mockResolvedValue({ relativePath: "plan.md" });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.projects.writeFile({
      cwd: "/tmp/project",
      relativePath: "plan.md",
      contents: "# Plan\n",
    });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.projectsWriteFile, {
      cwd: "/tmp/project",
      relativePath: "plan.md",
      contents: "# Plan\n",
    });
  });

  it("forwards workspace file reads to the websocket project method", async () => {
    requestMock.mockResolvedValue({
      relativePath: "src/app.ts",
      contents: "export {};\n",
      truncated: false,
    });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.projects.readFile({
      cwd: "/tmp/project",
      relativePath: "src/app.ts",
    });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.projectsReadFile, {
      cwd: "/tmp/project",
      relativePath: "src/app.ts",
    });
  });

  it("forwards local preview grant creation to the websocket project method", async () => {
    requestMock.mockResolvedValue({
      grant: "grant-token",
      expiresAt: "2026-01-01T00:00:00.000Z",
    });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.projects.createLocalFilePreviewGrant({
      path: "/Users/tester/Downloads/shot.png",
    });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.projectsCreateLocalFilePreviewGrant, {
      path: "/Users/tester/Downloads/shot.png",
    });
  });

  it("forwards project script discovery to the websocket project method", async () => {
    requestMock.mockResolvedValue({ targets: [] });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.projects.discoverScripts({
      cwd: "/tmp/project",
      depth: 2,
    });

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.projectsDiscoverScripts, {
      cwd: "/tmp/project",
      depth: 2,
    });
  });

  it("forwards server environment requests to the websocket server method", async () => {
    requestMock.mockResolvedValue({
      environmentId: "environment-1",
      label: "Test Host",
      platform: { os: "darwin", arch: "arm64" },
      serverVersion: "0.0.38",
      capabilities: { repositoryIdentity: true },
    });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.server.getEnvironment();

    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.serverGetEnvironment);
  });

  it("fetches auth session state over HTTP", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          authenticated: false,
          auth: {
            policy: "loopback-browser",
            bootstrapMethods: ["one-time-token"],
            sessionMethods: ["browser-session-cookie", "bearer-session-token"],
            sessionCookieName: "djl_session",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const result = await api.server.getAuthSession();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/session",
      expect.objectContaining({ credentials: "same-origin", method: "GET" }),
    );
    expect(result).toMatchObject({ authenticated: false });
  });

  it("posts auth bootstrap payloads over HTTP", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          authenticated: true,
          role: "client",
          sessionMethod: "browser-session-cookie",
          expiresAt: "2026-01-01T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    const result = await api.server.bootstrapAuth({ credential: "PAIRINGTOKEN" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/bootstrap",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({ credential: "PAIRINGTOKEN" }),
      }),
    );
    expect(result).toMatchObject({ authenticated: true, sessionMethod: "browser-session-cookie" });
  });

  it("uses no client timeout for git.runStackedAction", async () => {
    requestMock.mockResolvedValue({
      action: "commit",
      branch: { status: "skipped_not_requested" },
      commit: { status: "created", commitSha: "abc1234", subject: "Test" },
      push: { status: "skipped_not_requested" },
      pr: { status: "skipped_not_requested" },
    });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.git.runStackedAction({ actionId: "action-1", cwd: "/repo", action: "commit" });

    expect(requestMock).toHaveBeenCalledWith(
      WS_METHODS.gitRunStackedAction,
      { actionId: "action-1", cwd: "/repo", action: "commit" },
      { timeoutMs: null },
    );
  });

  it("forwards full-thread diff requests to the orchestration websocket method", async () => {
    requestMock.mockResolvedValue({ diff: "patch" });
    const { createWsNativeApi } = await import("./wsNativeApi");

    const api = createWsNativeApi();
    await api.orchestration.getFullThreadDiff({
      threadId: ThreadId.makeUnsafe("thread-1"),
      toTurnCount: 1,
    });

    expect(requestMock).toHaveBeenCalledWith(ORCHESTRATION_WS_METHODS.getFullThreadDiff, {
      threadId: "thread-1",
      toTurnCount: 1,
    });
  });

  it("forwards local model requests and events", async () => {
    const snapshot = {
      totalMemoryBytes: 17_179_869_184,
      hardware: hardwareProfileFixture({ totalMemoryBytes: 17_179_869_184 }),
      freeDiskBytes: 68_719_476_736,
      recommendedModelId: "gpt-oss-20b",
      runtimes: [],
      recommendations: [],
      installedModels: [],
      installJobs: [],
      setupJobs: [],
    } as const;
    requestMock.mockResolvedValue(snapshot);
    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    const listener = vi.fn();
    const unsubscribe = api.localModels.onEvent(listener);

    await api.localModels.getSnapshot();
    await api.localModels.removeLegacyRuntime();
    await api.localModels.installModel({ runtime: "ollama", modelId: "granite4.1:3b" });
    await api.localModels.startSetup({ runtime: "ollama" });
    await api.localModels.retrySetup({ jobId: "setup-1" });
    await api.localModels.cancelSetup({ jobId: "setup-1" });
    emitPush(WS_CHANNELS.localModelEvent, { type: "snapshot.updated", snapshot });

    expect(requestMock).toHaveBeenNthCalledWith(1, WS_METHODS.localModelsGetSnapshot, undefined, {
      timeoutMs: 8_000,
    });
    expect(requestMock).toHaveBeenNthCalledWith(2, WS_METHODS.localModelsRemoveLegacyRuntime, {});
    expect(requestMock).toHaveBeenNthCalledWith(3, WS_METHODS.localModelsInstallModel, {
      runtime: "ollama",
      modelId: "granite4.1:3b",
    });
    expect(requestMock).toHaveBeenNthCalledWith(4, WS_METHODS.localModelsStartSetup, {
      runtime: "ollama",
    });
    expect(requestMock).toHaveBeenNthCalledWith(5, WS_METHODS.localModelsRetrySetup, {
      jobId: "setup-1",
    });
    expect(requestMock).toHaveBeenNthCalledWith(6, WS_METHODS.localModelsCancelSetup, {
      jobId: "setup-1",
    });
    expect(listener).toHaveBeenCalledWith({ type: "snapshot.updated", snapshot });

    unsubscribe();
  });

  it("forwards browser webview detach requests to the desktop bridge", async () => {
    const detachWebview = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(getWindowForTest(), "desktopBridge", {
      configurable: true,
      writable: true,
      value: {
        browser: {
          detachWebview,
        },
      },
    });

    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    const input = {
      threadId: ThreadId.makeUnsafe("thread-1"),
      tabId: "tab-1",
      webContentsId: 42,
    };
    await api.browser.detachWebview(input);

    expect(detachWebview).toHaveBeenCalledWith(input);
    expect(requestMock).not.toHaveBeenCalled();
  });

  it("keeps a blank fallback browser tab after closing the last tab", async () => {
    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    const threadId = ThreadId.makeUnsafe("thread-1");
    const opened = await api.browser.open({ threadId });
    const tabId = opened.activeTabId;

    expect(tabId).toBeTruthy();
    const nextState = await api.browser.closeTab({ threadId, tabId: tabId ?? "" });

    expect(nextState.open).toBe(true);
    expect(nextState.tabs).toHaveLength(1);
    expect(nextState.activeTabId).toBe(nextState.tabs[0]?.id);
    expect(nextState.tabs[0]?.url).toBe("about:blank");
  });

  it("forwards context menu metadata to desktop bridge", async () => {
    const showContextMenu = vi.fn().mockResolvedValue("delete");
    Object.defineProperty(getWindowForTest(), "desktopBridge", {
      configurable: true,
      writable: true,
      value: {
        showContextMenu,
      },
    });

    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    await api.contextMenu.show(
      [
        { id: "rename", label: "Rename thread" },
        { id: "delete", label: "Delete", separatorBefore: true, destructive: true },
      ],
      { x: 200, y: 300 },
    );

    expect(showContextMenu).toHaveBeenCalledWith(
      [
        { id: "rename", label: "Rename thread" },
        { id: "delete", label: "Delete", separatorBefore: true, destructive: true },
      ],
      { x: 200, y: 300 },
    );
  });

  it("uses fallback context menu when desktop bridge is unavailable", async () => {
    showContextMenuFallbackMock.mockResolvedValue("delete");
    Reflect.deleteProperty(getWindowForTest(), "desktopBridge");

    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    await api.contextMenu.show([{ id: "delete", label: "Delete", destructive: true }], {
      x: 20,
      y: 30,
    });

    expect(showContextMenuFallbackMock).toHaveBeenCalledWith(
      [{ id: "delete", label: "Delete", destructive: true }],
      { x: 20, y: 30 },
    );
  });

  it("routes dictation through the server", async () => {
    requestMock.mockResolvedValue({ text: "hello", engine: "codex" });
    const { createWsNativeApi } = await import("./wsNativeApi");
    const api = createWsNativeApi();
    const input = {
      audioBase64: "UklGRgAAAAAAAAAAAAAAAAAAAAA=",
      mimeType: "audio/wav",
      sampleRateHz: 24_000,
      durationMs: 1000,
    };
    await expect(api.dictation.transcribe(input)).resolves.toEqual({
      text: "hello",
      engine: "codex",
    });
    expect(requestMock).toHaveBeenCalledWith(WS_METHODS.dictationTranscribe, input, {
      timeoutMs: null,
    });
  });
});
