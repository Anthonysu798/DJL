// FILE: electron-app-server-adapter.js
// Purpose: Adapts DJL Electron orchestration state to the paired iOS app's app-server RPC contract.
// Layer: CLI helper
// Exports: createElectronAppServerTransport plus pure projection helpers.
// Depends on: crypto, ./electron-backend-rpc, ./electron-groups, ./electron-bots

const { createRemoteProviderCatalog, effortKeyFor } = require("./remote-provider-catalog");
const { createHash, randomUUID } = require("crypto");
const { createElectronBackendRpcClient } = require("./electron-backend-rpc");
const {
  BOT_ATTENTION_ACTIVITY_KIND,
  botAttentionNotification,
  checkpointFileChangeItem,
  completedReasoningItemFromActivity,
  toolItemFromActivity,
  createThreadEventProjection,
  desktopGitProgressNotification,
  userMessageAttachments,
} = require("./electron-event-projection");
const { createDesktopTerminalMirror, TERMINAL_BACKEND_TAGS } = require("./desktop-terminal-mirror");
const { createElectronGroups } = require("./electron-groups");
const { createElectronBots } = require("./electron-bots");
const { createComposerCatalog } = require("./electron-composer-catalog");
const { createElectronMultiPost } = require("./electron-multipost");
const { createElectronAttachments } = require("./electron-attachments");

const ORCHESTRATION = {
  dispatchCommand: "orchestration.dispatchCommand",
  getSnapshot: "orchestration.getSnapshot",
  getTurnDiff: "orchestration.getTurnDiff",
  subscribeShell: "orchestration.subscribeShell",
  subscribeThread: "orchestration.subscribeThread",
};
const GIT_SUBSCRIBE_ACTION_PROGRESS = "git.subscribeActionProgress";
// Desktop workspace search backs the phone's @-file autocomplete.
const PROJECTS_SEARCH_ENTRIES = "projects.searchEntries";
const FUZZY_FILE_SEARCH_MAX_ROOTS = 4;
const FUZZY_FILE_SEARCH_LIMIT_PER_ROOT = 50;
// Composer discovery and the status sheet's usage rows.
const PROVIDER_LIST_SKILLS_CATALOG = "provider.listSkillsCatalog";
const PROVIDER_LIST_PLUGINS = "provider.listPlugins";
const SERVER_LIST_PROVIDER_USAGE = "server.listProviderUsage";
// The phone's usage card reads what the desktop's usage popover reads.
const SERVER_GET_CONFIG = "server.getConfig";
const SERVER_GET_SETTINGS = "server.getSettings";
const CLI_ACCOUNTS_LIST = "cliAccounts.list";
const CLI_ACCOUNTS_USAGE = "cliAccounts.usage";
const HARNESSES_LIST_ACCOUNTS = "harnesses.listAccounts";
const CODING_PLANS_LIST = "codingPlans.list";
const CLOUD_GET_STATUS = "cloud.getStatus";
const LIVE_RATE_LIMIT_KINDS = new Set(["account.rate-limits.updated", "account.rate-limited"]);
const LIVE_RATE_LIMIT_MAX = 50;
const CLI_ACCOUNTS_SET_ACTIVE = "cliAccounts.setActive";
const CLI_ACCOUNT_PROVIDERS = new Set(["claudeAgent", "codex"]);
// The CliAccountId pattern in packages/contracts/src/settings.ts.
const ACCOUNT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const OPEN_SCREEN_PROVIDER_PATTERN = /^[A-Za-z0-9:._-]{1,80}$/;
const SKILLS_MAX_CWDS = 4;
// Plugin marketplaces are a Codex concept; other providers have no plugin list.
const PLUGIN_PROVIDER = "codex";
const PROVIDER_LABELS = {
  codex: "Codex",
  claudeAgent: "Claude",
  cursor: "Cursor",
  gemini: "Gemini",
  grok: "Grok",
  droid: "Droid",
  kilo: "Kilo",
  opencode: "OpenCode",
  pi: "Pi",
};

const RUNTIME_MODES = new Set([
  "approval-required",
  "accept-edits",
  "auto-approval",
  "full-access",
]);

const MUTATION_METHODS = new Set([
  "thread/start",
  "turn/start",
  "turn/steer",
  "turn/interrupt",
  "djl/thread/runtimeMode/set",
  "thread/archive",
  "thread/unarchive",
  "thread/name/set",
  // These two dispatch orchestration commands, which need stable command ids.
  "djl/groups/send",
  "djl/groups/stop",
  "djl/bots/newChat",
  // These may make a bot its first chat for the routine to post into.
  "djl/bots/routines/create",
  "djl/bots/tidy",
  // Approving posts into the bot's chat and starts its turn.
  "djl/bots/approvals/resolve",
  // Saving rewrites every bot's instructions.
  "djl/bots/profile/set",
  // Makes a bot, and a chat for its routines.
  "djl/bots/create",
]);

const { GUEST_DENIED_MESSAGE, guestAdapterRequest, redactGuestThread } = require("./guest-scope");

function createElectronAppServerTransport({
  endpoint,
  backend = null,
  now = () => new Date().toISOString(),
  makeId = () => randomUUID(),
  diagnostics = process.env.DJL_ELECTRON_BRIDGE_DIAGNOSTICS === "1",
  onMutationCommitted = null,
  fetchImpl = (url, init) => fetch(url, init),
  // Set when this gateway serves one invited guest of one group (see guest-scope.js).
  guestScope = null,
  // Brings a desktop screen forward for the phone; null on a CLI-only bridge.
  openScreen = null,
  // DJL's built-in plugins and skills, handed over by the Electron child.
  composerBuiltIns = { plugins: [], skills: [] },
} = {}) {
  const rpc = backend || createElectronBackendRpcClient({ endpoint });
  const listeners = createListenerBag();
  const providerCatalog = createRemoteProviderCatalog((tag, payload) => rpc.request(tag, payload));
  const composerCatalog = createComposerCatalog({
    request: (tag, payload) => rpc.request(tag, payload),
    builtIns: composerBuiltIns,
  });
  let configUnsubscribe = null;
  const activeThreadSubscriptions = new Map();
  const threadStates = new Map();
  const projection = createThreadEventProjection();
  const turnReconcileTimers = new Map();
  const lastLiveTurnByThread = new Map();
  const pendingApprovalResponses = new Map();
  let stopped = false;
  let shellUnsubscribe = null;
  let gitProgressUnsubscribe = null;
  let terminalEventsUnsubscribe = null;
  const threadCwdById = new Map();
  const terminalMirror = createDesktopTerminalMirror({
    request: (tag, payload) => rpc.request(tag, payload),
    emit: (method, params) => emitNotification(method, params),
    resolveCwd: (threadId) => threadCwdById.get(threadId) ?? "",
  });
  const groups = createElectronGroups({
    request: (tag, payload) => rpc.request(tag, payload),
    subscribe: (tag, payload, handlers) => rpc.subscribe(tag, payload, handlers),
    emit: (method, params) => emitNotification(method, params),
    dispatchCommand: (command, mutation) => dispatchCommand(command, mutation),
    findThread: async (threadId) =>
      readableThreads(await readSnapshot()).find((entry) => entry.id === threadId),
    now,
    endpoint: typeof endpoint === "string" && endpoint.trim() ? endpoint.trim() : null,
    fetchImpl,
    guestScope,
  });
  const bots = createElectronBots({
    request: (tag, payload) => rpc.request(tag, payload),
    readThreads: async () => readableThreads(await readSnapshot()),
    dispatchCommand: (command, mutation) => dispatchCommand(command, mutation),
    now,
    effortKeyFor,
    defaultModel: () => providerCatalog.resolve({}, null),
    openPluginScreen: async (pluginId) => {
      if (typeof openScreen !== "function") return false;
      await openScreen({ screen: "plugin", pluginId });
      return true;
    },
  });
  const multipost = createElectronMultiPost({
    endpoint: typeof endpoint === "string" && endpoint.trim() ? endpoint.trim() : null,
    fetchImpl,
  });
  const attachments = createElectronAttachments();

  rpc.onStarted(() => {
    if (stopped) return;
    listeners.emitStarted({
      mode: "djl-electron",
      launchDescription: "DJL Electron embedded backend",
    });
    void hydrateFromSnapshot();
    providerCatalog.invalidate();
    if (!configUnsubscribe)
      configUnsubscribe = rpc.subscribe(
        "server.subscribeConfig",
        {},
        {
          onChunk(values) {
            for (const value of values)
              if (value?.type === "providerStatuses") {
                providerCatalog.invalidate();
                emitNotification("djl/models/changed", {});
              }
          },
          onEnd() {
            configUnsubscribe = null;
          },
          onError() {
            configUnsubscribe = null;
          },
        },
      );
    if (!gitProgressUnsubscribe) {
      // Desktop-started git actions: forward every progress event so the phone
      // can show the same toast it shows for its own actions.
      gitProgressUnsubscribe = rpc.subscribe(
        GIT_SUBSCRIBE_ACTION_PROGRESS,
        {},
        {
          onChunk(values) {
            for (const value of values) {
              const output = desktopGitProgressNotification(value);
              if (output) emitOutput(output);
            }
          },
          onEnd() {
            gitProgressUnsubscribe = null;
          },
          onError() {
            gitProgressUnsubscribe = null;
          },
        },
      );
    }
    if (!terminalEventsUnsubscribe) {
      // Desktop terminals: one stream for every session; the mirror forwards
      // only the terminals the phone has attached to.
      terminalEventsUnsubscribe = rpc.subscribe(
        TERMINAL_BACKEND_TAGS.subscribeEvents,
        {},
        {
          onChunk(values) {
            for (const value of values) terminalMirror.handleEvent(value);
          },
          onEnd() {
            terminalEventsUnsubscribe = null;
          },
          onError() {
            terminalEventsUnsubscribe = null;
          },
        },
      );
    }
    groups.start();
    if (!shellUnsubscribe) {
      shellUnsubscribe = rpc.subscribe(
        ORCHESTRATION.subscribeShell,
        {},
        {
          onChunk(values) {
            for (const value of values) handleShellItem(value);
          },
          onEnd() {
            shellUnsubscribe = null;
          },
          onError() {
            shellUnsubscribe = null;
          },
        },
      );
    }
  });
  // A backend restart is transient: its client reconnects itself. Do not emit
  // a transport close here because bridge.js treats that as a fatal app-server
  // exit and would tear down the encrypted phone session.
  rpc.onError(() => {});
  rpc.onClose(() => {});

  function rememberSnapshotDirectories(snapshot) {
    const roots = new Map(
      (snapshot.projects || []).map((project) => [project.id, project.workspaceRoot]),
    );
    for (const thread of readableThreads(snapshot)) {
      const cwd = stringValue(thread.worktreePath) || stringValue(roots.get(thread.projectId));
      if (cwd) threadCwdById.set(thread.id, cwd);
    }
  }

  // One full snapshot per backend (re)start: it seeds the thread list and the
  // per-thread subscriptions. Everything after that arrives as events.
  async function hydrateFromSnapshot() {
    if (stopped) return;
    let snapshot;
    try {
      snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
    } catch (error) {
      logDiagnostic(diagnostics, "snapshot-failed", error);
      return;
    }
    rememberSnapshotDirectories(snapshot);
    const threads = readableThreads(snapshot);
    logDiagnostic(diagnostics, `snapshot threads=${threads.length}`);
    for (const thread of threads) {
      applyThreadSnapshot(thread, {
        announceExisting: false,
        snapshotSequence: snapshot.snapshotSequence,
      });
      subscribeToThread(thread.id);
    }
  }

  function handleShellItem(value) {
    if (!value || typeof value !== "object") return;
    if (value.kind === "snapshot") {
      for (const thread of value.snapshot?.threads || []) {
        if (thread?.id && !thread.archivedAt && !thread.deletedAt) subscribeToThread(thread.id);
      }
      return;
    }
    if (value.kind === "thread-upserted" && value.thread?.id) {
      if (value.thread.archivedAt || value.thread.deletedAt) {
        unsubscribeFromThread(value.thread.id);
        return;
      }
      subscribeToThread(value.thread.id);
      for (const output of projection.applyShellThread(value.thread)) emitOutput(output);
      return;
    }
    if (value.kind === "thread-removed" && value.threadId) {
      unsubscribeFromThread(value.threadId);
    }
  }

  function subscribeToThread(threadId) {
    if (!threadId || activeThreadSubscriptions.has(threadId) || stopped) return;
    const unsubscribe = rpc.subscribe(
      ORCHESTRATION.subscribeThread,
      { threadId },
      {
        onChunk(values) {
          for (const value of values) {
            if (value?.kind === "snapshot" && value.snapshot?.thread) {
              applyThreadSnapshot(value.snapshot.thread, {
                announceExisting: true,
                snapshotSequence: value.snapshot.snapshotSequence,
              });
              continue;
            }
            if (value?.kind === "event" && value.event) {
              handleThreadEvent(threadId, value.event);
            }
          }
        },
        onEnd() {
          activeThreadSubscriptions.delete(threadId);
        },
        onError() {
          // The server ends a lagging stream so the client resyncs from a
          // fresh detail snapshot; resubscribing delivers that snapshot first.
          activeThreadSubscriptions.delete(threadId);
          projection.forget(threadId);
          if (!stopped) subscribeToThread(threadId);
        },
      },
    );
    activeThreadSubscriptions.set(threadId, unsubscribe);
  }

  function unsubscribeFromThread(threadId) {
    const unsubscribe = activeThreadSubscriptions.get(threadId);
    if (unsubscribe) unsubscribe();
    activeThreadSubscriptions.delete(threadId);
    projection.forget(threadId);
    threadStates.delete(threadId);
    threadCwdById.delete(threadId);
    lastLiveTurnByThread.delete(threadId);
    stopTurnReconciliation(threadId);
  }

  function handleThreadEvent(threadId, event) {
    const outputs = projection.applyThreadEvent(event);
    for (const output of outputs) {
      const turnId = output.params?.turnId;
      if (
        turnId &&
        (turnId === projection.activeTurnId(threadId) || output.method === "turn/completed")
      ) {
        lastLiveTurnByThread.set(threadId, turnId);
        stopTurnReconciliation(threadId);
      }
      emitOutput(output);
    }
    // Recovery snapshots must diff against the text already delivered live.
    // Share the projection's maps instead of maintaining a second token buffer.
    const state = threadStates.get(threadId);
    const live = projection.state(threadId);
    if (state && live) {
      state.snapshotSequence = live.lastAppliedSequence;
      state.activeTurnId = live.activeTurnId;
      state.messages = live.messages;
      state.activityIds = live.activityIds;
      state.runtimeMode = live.runtimeMode;
    }
  }

  function emitOutput(output) {
    if (output.kind === "request") {
      pendingApprovalResponses.set(output.id, output.approval);
      emitRaw({ id: output.id, method: output.method, params: output.params });
      return;
    }
    emitNotification(output.method, output.params);
  }

  // Used by request handlers that still need a current thread (turn/start,
  // runtime mode). It is not on the streaming path.
  async function refreshThread(threadId) {
    if (stopped) return null;
    try {
      const snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
      const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
      if (thread) {
        applyThreadSnapshot(thread, {
          announceExisting: true,
          snapshotSequence: snapshot.snapshotSequence,
        });
      }
      return thread || null;
    } catch {
      // The next live event or client read will recover this projection.
      return null;
    }
  }

  // Subscription callbacks are deliberately lightweight, but an Electron
  // backend restart or a missed callback must not strand a phone-originated
  // turn in its local "sending" state. Reconcile only while the started turn
  // remains active; normal live notifications cancel this fallback promptly.
  function reconcileStartedTurn(threadId, turnId, attempt = 0) {
    if (stopped || !threadId || !turnId || lastLiveTurnByThread.get(threadId) === turnId) return;
    const priorTimer = turnReconcileTimers.get(threadId);
    if (priorTimer) clearTimeout(priorTimer);

    const timer = setTimeout(async () => {
      const thread = await refreshThread(threadId);
      if (turnReconcileTimers.get(threadId) !== timer) return;
      const activeTurnId =
        threadStates.get(threadId)?.activeTurnId || thread?.session?.activeTurnId || null;
      if (activeTurnId !== turnId || attempt >= 60) {
        turnReconcileTimers.delete(threadId);
        return;
      }
      reconcileStartedTurn(threadId, turnId, attempt + 1);
    }, 250);
    timer.unref?.();
    turnReconcileTimers.set(threadId, timer);
  }

  function stopTurnReconciliation(threadId) {
    const timer = turnReconcileTimers.get(threadId);
    if (timer) clearTimeout(timer);
    turnReconcileTimers.delete(threadId);
  }

  function applyThreadSnapshot(thread, { announceExisting, snapshotSequence = null }) {
    const previous = threadStates.get(thread.id) || emptyThreadState();
    if (stringValue(thread.worktreePath)) threadCwdById.set(thread.id, thread.worktreePath);
    if (isStaleThreadSnapshot(previous, thread, snapshotSequence)) return false;
    const next = snapshotThreadState(thread, snapshotSequence);
    const activeTurnId = thread.session?.activeTurnId || null;
    if (announceExisting && next.runtimeMode && next.runtimeMode !== previous.runtimeMode) {
      emitNotification("djl/thread/runtimeMode/updated", {
        threadId: thread.id,
        runtimeMode: next.runtimeMode,
        ...(stringValue(thread.updatedAt) ? { updatedAt: thread.updatedAt } : {}),
      });
    }
    if (announceExisting && activeTurnId && activeTurnId !== previous.activeTurnId) {
      emitNotification("turn/started", {
        threadId: thread.id,
        turnId: activeTurnId,
        turn: { id: activeTurnId, status: "inProgress" },
      });
    }

    for (const message of thread.messages || []) {
      if (message.role === "user" && !previous.messages.has(message.id) && announceExisting) {
        const attachments = userMessageAttachments(message.attachments);
        emitNotification("codex/event/user_message", {
          threadId: thread.id,
          turnId: message.turnId || activeTurnId,
          itemId: message.id,
          message: message.text || "",
          ...(attachments ? { attachments } : {}),
        });
        continue;
      }
      if (message.role !== "assistant") continue;
      const old = previous.messages.get(message.id);
      if (message.streaming) {
        const delta = textDelta(old?.text || "", message.text || "");
        if (delta) {
          emitNotification("item/agentMessage/delta", {
            threadId: thread.id,
            turnId: message.turnId || activeTurnId,
            itemId: message.id,
            delta,
          });
        }
      } else if (announceExisting && (!old || old.streaming || old.text !== message.text)) {
        emitNotification("item/completed", {
          threadId: thread.id,
          turnId: message.turnId || activeTurnId,
          item: appServerMessageItem(message),
        });
      }
    }

    for (const activity of thread.activities || []) {
      // A mark added while the stream was down; one from before the gateway started was already
      // pushed then.
      if (
        announceExisting &&
        activity.kind === BOT_ATTENTION_ACTIVITY_KIND &&
        !previous.activityIds.has(activity.id)
      ) {
        emitOutput(botAttentionNotification(thread.id, activity.id));
        continue;
      }
      if (activity.kind !== "approval.requested" || previous.activityIds.has(activity.id)) continue;
      const requestId = stringValue(activity.payload?.requestId);
      if (!requestId) continue;
      const clientRequestId = stableEntityId("djl-electron-approval", `${thread.id}|${requestId}`);
      pendingApprovalResponses.set(clientRequestId, {
        threadId: thread.id,
        requestId,
      });
      emitRaw({
        id: clientRequestId,
        method: approvalMethodFor(activity.payload?.requestKind),
        params: {
          threadId: thread.id,
          turnId: activity.turnId || activeTurnId,
          itemId: activity.id,
          command: stringValue(activity.payload?.detail) || activity.summary,
          reason: stringValue(activity.payload?.detail) || activity.summary,
          djlActionSource: "djl-electron-embedded-bridge",
        },
      });
    }

    if (announceExisting && previous.activeTurnId && !activeTurnId) {
      const latest = thread.latestTurn;
      emitNotification("turn/completed", {
        threadId: thread.id,
        turnId: previous.activeTurnId,
        turn: {
          id: previous.activeTurnId,
          status:
            latest?.state === "interrupted"
              ? "interrupted"
              : latest?.state === "error"
                ? "failed"
                : "completed",
          ...(latest?.state === "error" && stringValue(thread.session?.lastError)
            ? { error: { message: thread.session.lastError } }
            : {}),
        },
      });
    }
    if (!activeTurnId) stopTurnReconciliation(thread.id);
    threadStates.set(thread.id, next);
    projection.hydrate(thread, snapshotSequence);
    return true;
  }

  // Phone checkpoint diffs for desktop turns come from the backend's turn
  // checkpoints, not from git refs the phone never captured. Returns true when
  // this adapter will answer; false lets the local git handler try.
  function interceptRequest(rawMessage) {
    const message = safeParse(rawMessage);
    if (!message || message.method !== "workspace/checkpointDiff" || message.id == null) {
      return false;
    }
    const params = message.params || {};
    const threadId = stringValue(params.threadId) || stringValue(params.thread_id);
    const turnId = stringValue(params.toTurnId) || stringValue(params.fromTurnId);
    const count = threadId && turnId ? projection.checkpointTurnCount(threadId, turnId) : null;
    if (count == null) return false;

    void (async () => {
      try {
        const result = await rpc.request(ORCHESTRATION.getTurnDiff, {
          threadId,
          fromTurnCount: Math.max(0, count - 1),
          toTurnCount: count,
        });
        emitRaw({
          id: message.id,
          result: {
            repoRoot: stringValue(params.cwd) || threadStates.get(threadId)?.cwd || "",
            fromCheckpointRef: `turnStart:${turnId}`,
            toCheckpointRef: `turnEnd:${turnId}`,
            diff: typeof result?.diff === "string" ? result.diff : "",
          },
        });
      } catch (error) {
        emitRaw({
          id: message.id,
          error: {
            code: -32000,
            message: error instanceof Error ? error.message : String(error),
            data: { errorCode: "checkpoint_missing" },
          },
        });
      }
    })();
    return true;
  }

  async function handleRequest(rawMessage) {
    const message = safeParse(rawMessage);
    if (!message) return;
    if (typeof message.method !== "string") {
      // A guest never answers approval prompts; those belong to the owner.
      if (!guestScope) await handleApprovalResponse(message);
      return;
    }
    logDiagnostic(diagnostics, `request method=${message.method}`);
    const requestId = message.id;
    const mutation = createMutationContext(message, makeId);
    try {
      const result = await dispatchAppServerRequest(message.method, message.params || {}, mutation);
      if (mutation && typeof onMutationCommitted === "function") {
        const receipt = mutation.confirmedReceipt();
        try {
          onMutationCommitted({
            method: message.method,
            ...(receipt.sequence == null ? {} : { sequence: receipt.sequence }),
          });
        } catch (error) {
          logDiagnostic(
            diagnostics,
            `mutation-commit-callback-failed method=${message.method}`,
            error,
          );
        }
      }
      if (requestId != null) {
        logDiagnostic(diagnostics, `response method=${message.method}`);
        emitRaw({
          id: requestId,
          result: mutation
            ? {
                ...result,
                djlMutation: mutation.confirmedReceipt(),
              }
            : result,
        });
      }
    } catch (error) {
      logDiagnostic(diagnostics, `request-failed method=${message.method}`, error);
      if (requestId != null) {
        emitRaw({
          id: requestId,
          error: {
            code: -32000,
            message: error instanceof Error ? error.message : String(error),
            ...(mutation ? { data: { djlMutation: mutation.failedReceipt() } } : {}),
          },
        });
      }
    }
  }

  async function handleApprovalResponse(message) {
    const key = message?.id == null ? "" : String(message.id);
    const pending = pendingApprovalResponses.get(key);
    if (!pending) return;
    const decision = normalizeApprovalDecision(message.result?.decision);
    const mutation = createStableMutationContext(
      `approval-response|${pending.threadId}|${pending.requestId}`,
      makeId,
    );
    try {
      await dispatchCommand(
        {
          type: "thread.approval.respond",
          commandId: mutation.commandId("approval-response"),
          threadId: pending.threadId,
          requestId: pending.requestId,
          decision,
          createdAt: now(),
        },
        mutation,
      );
    } catch (error) {
      // Keep the provider request pending. A duplicated/retried phone response
      // will reuse the same persisted command ID and can safely confirm later.
      emitNotification("djl/serverRequest/failed", {
        requestId: message.id,
        threadId: pending.threadId,
        message: error instanceof Error ? error.message : String(error),
        djlMutation: mutation.failedReceipt(),
      });
      return;
    }
    pendingApprovalResponses.delete(key);
    emitNotification("serverRequest/resolved", {
      requestId: message.id,
      threadId: pending.threadId,
    });
  }

  async function dispatchAppServerRequest(method, params, mutation) {
    if (guestScope) {
      const decision = guestAdapterRequest(guestScope, method, params);
      if (decision.kind === "deny") throw new Error(GUEST_DENIED_MESSAGE);
      if (decision.kind === "static") return decision.result;
      if (method === "thread/read")
        return redactGuestThread(readThread(await readSnapshot(), readThreadId(params)));
    }
    switch (method) {
      case "initialize":
        return {
          capabilities: {
            experimentalApi: false,
            djlThreadRuntimeModeSync: true,
            djlGroups: true,
            djlGroupAttachments: true,
            djlUsage: true,
            djlComposerCatalog: true,
            // The Device menu's servers (djl/servers/list) and turns sent with djlServerId.
            djlServers: !guestScope,
            // Machines this computer added over SSH, offered to the phone with a pairing code so
            // it can add them in one tap (djl/machines/phonePairings).
            djlMachinePairing: !guestScope,
            // A DJL machine started with `djl serve` (a VPS or other headless box): the phone
            // shows it with a server glyph instead of a computer.
            djlMachine: { os: process.platform, headless: process.env.DJL_SERVE === "1" },
            djlMultiPost: true,
            djlAttachments: true,
            // A guest's phone has no Bots tab: djl/bots/* is not available to guests.
            djlBots: !guestScope,
            // The bot sheet's settings, memory and routines (djl/bots/get, update, ...).
            djlBotSettings: !guestScope,
            // The Needs-you tab's bot drafts (djl/bots/approvals/list, resolve).
            djlBotApprovals: !guestScope,
            // The business profile every bot reads (djl/bots/profile/get, set).
            djlBotProfile: !guestScope,
            // A new bot from a template (djl/bots/templates, create, openPlugin).
            djlBotCreate: !guestScope,
          },
          serverInfo: { name: "DJL Electron" },
        };
      case "thread/list": {
        const [snapshot, botIds] = await Promise.all([readSnapshot(), bots.botIdsByProject()]);
        return listThreads(snapshot, params, botIds);
      }
      case "thread/read": {
        const [snapshot, botIds] = await Promise.all([readSnapshot(), bots.botIdsByProject()]);
        return readThread(snapshot, readThreadId(params), botIds);
      }
      case "thread/resume": {
        const [snapshot, botIds] = await Promise.all([readSnapshot(), bots.botIdsByProject()]);
        const result = readThread(snapshot, readThreadId(params), botIds);
        // Each turn carries its own access mode (see dispatchTurn), so resuming changes nothing:
        // report the mode the phone's next turn will run in. Without it the phone takes a
        // missing answer as "Approve for me is not supported".
        return {
          ...result,
          runtimeMode: runtimeModeForAppServerParams(params, result.thread.runtimeMode),
        };
      }
      case "thread/turns/list":
        return listTurns(await readSnapshot(), readThreadId(params), params);
      case "model/list":
        return providerCatalog.list();
      case "thread/start":
        return startThread(params, mutation);
      case "turn/start":
        return startTurn(attachments.resolveInput(params), mutation);
      case "turn/steer":
        return steerTurn(attachments.resolveInput(params), mutation);
      case "djl/attachments/upload":
        return attachments.upload(params);
      case "fuzzyFileSearch":
        return fuzzyFileSearch(params);
      case "skills/list":
        return listSkills(params);
      case "plugin/list":
        return listPlugins(params);
      case "account/rateLimits/read":
        return readRateLimits();
      case "djl/usage/read":
        return readDesktopUsage(params);
      case "djl/composer/catalog":
        return readComposerCatalog(params);
      case "djl/servers/list":
        return { data: await listServers() };
      case "djl/machines/phonePairings":
        return { data: await listMachinePhonePairings() };
      case "djl/accounts/setActive":
        return setActiveCliAccount(params);
      case "djl/desktop/openScreen":
        return openDesktopScreen(params);
      case "turn/interrupt":
        return interruptTurn(params, mutation);
      case "djl/thread/runtimeMode/set":
        return setThreadRuntimeMode(params, mutation);
      case "thread/archive":
      case "thread/unarchive":
        return updateArchiveState(method, params, mutation);
      case "thread/name/set":
        return renameThread(params, mutation);
      case "thread/unsubscribe":
        return {};
      case "djl/workspaces/terminals":
        return terminalMirror.listWorkspaces();
      case "djl/terminal/list":
        return terminalMirror.list(params);
      case "djl/terminal/open":
        return terminalMirror.open(params);
      case "djl/terminal/write":
        return terminalMirror.write(params);
      case "djl/terminal/resize":
        return terminalMirror.resize(params);
      case "djl/terminal/ack":
        return terminalMirror.ack(params);
      case "djl/terminal/close":
        return terminalMirror.close(params);
      default: {
        const groupResult = groups.handleRequest(method, params, mutation);
        if (groupResult) return groupResult;
        const botResult = bots.handleRequest(method, params, mutation);
        if (botResult) return botResult;
        const multipostResult = multipost.handleRequest(method, params);
        if (multipostResult) return multipostResult;
        throw new Error(`DJL Electron does not support remote method: ${method}`);
      }
    }
  }

  async function readSnapshot() {
    const snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
    rememberSnapshotDirectories(snapshot);
    for (const thread of readableThreads(snapshot)) subscribeToThread(thread.id);
    return snapshot;
  }

  async function dispatchCommand(command, mutation = null) {
    // The Electron Effect-RPC contract takes the client command as its payload
    // directly. Wrapping it in `{ command }` makes every mutation fail schema
    // decoding even though read-only snapshot calls continue to work.
    const result = await rpc.request(ORCHESTRATION.dispatchCommand, command);
    mutation?.observeDispatchResult(result);
    return result;
  }

  async function startThread(params, mutation) {
    const snapshot = await readSnapshot();
    let cwd = stringValue(params.cwd);
    if (!cwd && params.djlScope === "studio") {
      const config = await rpc.request("server.getConfig", {});
      cwd =
        stringValue(config.studioWorkspaceRoot) ||
        stringValue(config.chatWorkspaceRoot) ||
        stringValue(config.cwd);
    }
    cwd ||= defaultWorkspaceRoot(snapshot);
    if (!cwd) throw new Error("Choose a workspace before starting a DJL Electron chat.");
    let project = (snapshot.projects || []).find(
      (entry) => entry.workspaceRoot === cwd && !entry.deletedAt,
    );
    const botChat = project ? await bots.botChatSettings(project.id) : null;
    const modelSelection = botChat?.modelSelection ?? (await providerCatalog.resolve(params, null));
    const runtimeMode =
      botChat?.runtimeMode ?? runtimeModeForAppServerParams(params, "approval-required");
    if (!project) {
      const projectId = mutation.entityId("djl-project", "project");
      await dispatchCommand(
        {
          type: "project.create",
          commandId: mutation.commandId("project-create"),
          projectId,
          kind: params.djlScope === "studio" ? "studio" : "project",
          title: params.djlScope === "studio" ? "Studio" : workspaceTitle(cwd),
          workspaceRoot: cwd,
          defaultModelSelection: modelSelection,
          createdAt: now(),
        },
        mutation,
      );
      const afterProject = await readSnapshot();
      project = (afterProject.projects || []).find((entry) => entry.id === projectId) || {
        id: projectId,
        workspaceRoot: cwd,
      };
    }
    const threadId = mutation.entityId("djl-thread", "thread");
    await dispatchCommand(
      {
        type: "thread.create",
        commandId: mutation.commandId("thread-create"),
        threadId,
        projectId: project.id,
        title: "New chat",
        modelSelection,
        runtimeMode,
        interactionMode: "default",
        envMode: "local",
        branch: null,
        worktreePath: null,
        lastKnownPr: null,
        createdAt: now(),
      },
      mutation,
    );
    const afterThread = await readSnapshot();
    const thread = readableThreads(afterThread).find((entry) => entry.id === threadId);
    if (!thread) throw new Error("DJL Electron did not create the requested chat.");
    applyThreadSnapshot(thread, {
      announceExisting: true,
      snapshotSequence: afterThread.snapshotSequence,
    });
    return { thread: appServerThread(thread, afterThread, botChat), runtimeMode };
  }

  async function startTurn(params, mutation) {
    return dispatchTurn(params, mutation, "queue");
  }

  // Codex-style steer: an urgent redirect of the running turn. The backend
  // models it as a turn start with the "steer" dispatch mode.
  async function steerTurn(params, mutation) {
    return dispatchTurn(params, mutation, "steer");
  }

  // The computer's registered servers, without their sign-in details or notes.
  async function listServers() {
    // Guests are refused before the dispatcher too; servers are the owner's alone.
    if (guestScope) throw new Error("Servers are not available to guests.");
    const result = await rpc.request("servers.list", {});
    return (Array.isArray(result?.servers) ? result.servers : [])
      .filter((server) => stringValue(server?.id) && stringValue(server?.name))
      .map((server) => ({
        id: server.id,
        name: server.name,
        host: server.host ?? null,
        port: server.port ?? null,
        username: server.username ?? null,
        tags: Array.isArray(server.tags) ? server.tags : [],
        permissionTier: server.permissionTier ?? null,
      }));
  }

  // This computer's SSH machines with a live pairing code: the phone (already trusted with this
  // computer) offers to add each one it does not have yet, without a typed code.
  async function listMachinePhonePairings() {
    if (guestScope) throw new Error("Machines are not available to guests.");
    const result = await rpc.request("machine.ssh.phonePairings", {});
    return (Array.isArray(result?.machines) ? result.machines : [])
      .filter(
        (machine) =>
          stringValue(machine?.serverId) &&
          stringValue(machine?.machineName) &&
          stringValue(machine?.pairingCode) &&
          Number.isFinite(machine?.pairingExpiresAt),
      )
      .map((machine) => ({
        serverId: machine.serverId,
        machineName: machine.machineName,
        pairingCode: machine.pairingCode,
        pairingExpiresAt: machine.pairingExpiresAt,
      }));
  }

  // A chat the phone pointed at a server mentions it on every turn, exactly like `@server` on the
  // computer: the agent gets the server's details and reaches it through djl-ssh.
  async function withChosenServer(mentions, serverId) {
    const id = stringValue(serverId)?.trim();
    if (!id) return mentions;
    const server = (await listServers()).find((entry) => entry.id === id);
    if (!server) throw new Error("That server is no longer on your computer.");
    const path = `ssh://${server.id}`;
    return mentions.some((mention) => mention.path === path)
      ? mentions
      : [...mentions, { name: server.name, path }];
  }

  async function dispatchTurn(params, mutation, dispatchMode) {
    const snapshot = await readSnapshot();
    const threadId = readThreadId(params);
    const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
    if (!thread) throw new Error("DJL Electron chat was not found.");
    const messageText = extractInputText(params.input);
    const attachments = readInputImageAttachments(params.input);
    if (!messageText && attachments.length === 0) throw new Error("A message is required.");
    const skills = readInputSkills(params.input);
    const mentions = await withChosenServer(readInputMentions(params.input), params.djlServerId);
    if (dispatchMode === "steer" && !thread.session?.activeTurnId) {
      throw new Error("No active turn available to steer.");
    }
    const modelSelection = await providerCatalog.resolve(params, thread.modelSelection);
    const runtimeMode = runtimeModeForAppServerParams(params, thread.runtimeMode);
    await dispatchCommand(
      {
        type: "thread.turn.start",
        commandId: mutation.commandId(dispatchMode === "steer" ? "turn-steer" : "turn-start"),
        threadId,
        message: {
          messageId: mutation.entityId("djl-message", "message"),
          role: "user",
          text: messageText,
          attachments,
          ...(skills.length > 0 ? { skills } : {}),
          ...(mentions.length > 0 ? { mentions } : {}),
        },
        modelSelection,
        dispatchMode,
        assistantDeliveryMode: "streaming",
        runtimeMode,
        interactionMode: "default",
        createdAt: now(),
      },
      mutation,
    );
    const nextSnapshot = await readSnapshot();
    const nextThread = readableThreads(nextSnapshot).find((entry) => entry.id === threadId);
    const turnId = nextThread?.session?.activeTurnId || nextThread?.latestTurn?.turnId || null;
    if (nextThread) {
      applyThreadSnapshot(nextThread, {
        announceExisting: true,
        snapshotSequence: nextSnapshot.snapshotSequence,
      });
    }
    if (turnId) reconcileStartedTurn(threadId, turnId);
    return {
      ...(turnId ? { turn: { id: turnId, status: "inProgress" } } : {}),
      runtimeMode,
    };
  }

  // Maps the phone's Codex-shaped fuzzy search onto the desktop's workspace
  // entry search, one request per root, preserving the backend's ranking.
  async function fuzzyFileSearch(params) {
    const query = stringValue(params?.query);
    const roots = (Array.isArray(params?.roots) ? params.roots : [])
      .map(stringValue)
      .filter(Boolean)
      .slice(0, FUZZY_FILE_SEARCH_MAX_ROOTS);
    if (!query || roots.length === 0) return { files: [] };
    const files = [];
    for (const root of roots) {
      let result;
      try {
        result = await rpc.request(PROJECTS_SEARCH_ENTRIES, {
          cwd: root,
          query,
          limit: FUZZY_FILE_SEARCH_LIMIT_PER_ROOT,
          // The phone's `@` pop-up offers folders too; older phones get files only.
          ...(params?.includeFolders === true ? {} : { kind: "file" }),
        });
      } catch (error) {
        logDiagnostic(diagnostics, `fuzzy-file-search-failed root=${root}`, error);
        continue;
      }
      const entries = Array.isArray(result?.entries) ? result.entries : [];
      for (const entry of entries) {
        const path = stringValue(entry?.path);
        if (!path) continue;
        files.push({
          root,
          path,
          fileName: path.split("/").pop(),
          score: Math.max(1, 1000 - files.length),
          indices: null,
          ...(stringValue(entry?.kind) ? { kind: entry.kind } : {}),
        });
      }
    }
    return { files };
  }

  // Unified skills catalog across providers, one request per cwd the phone
  // names (none means the global catalog). Duplicates by path collapse.
  async function listSkills(params) {
    const cwds = (Array.isArray(params?.cwds) ? params.cwds : [params?.cwd])
      .map(stringValue)
      .filter(Boolean)
      .slice(0, SKILLS_MAX_CWDS);
    const requests = cwds.length > 0 ? cwds.map((cwd) => ({ cwd })) : [{}];
    const byKey = new Map();
    for (const payload of requests) {
      let result;
      try {
        result = await rpc.request(PROVIDER_LIST_SKILLS_CATALOG, payload);
      } catch (error) {
        logDiagnostic(diagnostics, `skills-list-failed cwd=${payload.cwd || ""}`, error);
        continue;
      }
      for (const skill of Array.isArray(result?.skills) ? result.skills : []) {
        const name = stringValue(skill?.name);
        if (!name) continue;
        const path = stringValue(skill?.path);
        const key = path || name.toLowerCase();
        if (byKey.has(key)) continue;
        byKey.set(key, {
          name,
          description:
            stringValue(skill?.description) ||
            stringValue(skill?.interface?.shortDescription) ||
            null,
          path: path || null,
          scope: stringValue(skill?.scope) || null,
          enabled: skill?.enabled !== false,
        });
      }
    }
    return { skills: Array.from(byKey.values()) };
  }

  async function listPlugins(params) {
    const cwd = (Array.isArray(params?.cwds) ? params.cwds : [params?.cwd])
      .map(stringValue)
      .find(Boolean);
    const result = await rpc.request(PROVIDER_LIST_PLUGINS, {
      provider: PLUGIN_PROVIDER,
      ...(cwd ? { cwd } : {}),
      ...(params?.forceReload ? { forceReload: true } : {}),
    });
    // The backend descriptor is a superset of the Codex marketplace shape the
    // phone decodes; unknown fields are ignored on the phone.
    return { marketplaces: Array.isArray(result?.marketplaces) ? result.marketplaces : [] };
  }

  // One bucket per provider usage window, keyed so the phone renders a row
  // each. Providers without a fetchable usage source are left out.
  async function readRateLimits() {
    const snapshots = await rpc.request(SERVER_LIST_PROVIDER_USAGE, {});
    const rateLimitsByLimitId = {};
    for (const snapshot of Array.isArray(snapshots) ? snapshots : []) {
      const provider = stringValue(snapshot?.provider);
      if (!provider) continue;
      if (snapshot.status && snapshot.status !== "ok") continue;
      const label = PROVIDER_LABELS[provider] || provider;
      for (const limit of Array.isArray(snapshot.limits) ? snapshot.limits : []) {
        const window = stringValue(limit?.window);
        if (!window || typeof limit.usedPercent !== "number") continue;
        rateLimitsByLimitId[`${provider}:${window}`] = {
          limitName: `${label} · ${window}`,
          primary: {
            usedPercent: Math.round(limit.usedPercent),
            ...(Number.isInteger(limit.windowDurationMins)
              ? { windowDurationMins: limit.windowDurationMins }
              : {}),
            ...(stringValue(limit.resetsAt) ? { resetsAt: limit.resetsAt } : {}),
          },
        };
      }
    }
    return { rateLimitsByLimitId };
  }

  // Everything the desktop usage popover and account settings read, mostly
  // unshaped; the phone derives the cards. A failed source is null and named
  // in `errors`, so the rest still render.
  async function readDesktopUsage(params) {
    const forceRefresh = params?.forceRefresh === true;
    const refresh = forceRefresh ? { forceRefresh: true } : {};
    const sources = {
      providerUsage: () => rpc.request(SERVER_LIST_PROVIDER_USAGE, refresh),
      providerStatuses: async () => {
        const config = await rpc.request(SERVER_GET_CONFIG, {});
        return (Array.isArray(config?.providers) ? config.providers : []).map((entry) => ({
          provider: entry?.provider,
          status: entry?.status,
          available: entry?.available,
          authStatus: entry?.authStatus,
          ...(entry?.authLabel ? { authLabel: entry.authLabel } : {}),
        }));
      },
      cliAccounts: async () => (await rpc.request(CLI_ACCOUNTS_LIST, {}))?.accounts ?? [],
      cliAccountUsage: async () => (await rpc.request(CLI_ACCOUNTS_USAGE, refresh))?.usage ?? [],
      cliAccountSettings: async () => {
        const settings = (await rpc.request(SERVER_GET_SETTINGS, {}))?.cliAccounts;
        if (!settings) return null;
        return {
          accounts: (Array.isArray(settings.accounts) ? settings.accounts : []).map((entry) => ({
            id: entry?.id,
            provider: entry?.provider,
            name: entry?.name,
          })),
          active: settings.active ?? {},
          autoSwitch: settings.autoSwitch !== false,
        };
      },
      harnessAccounts: async () => (await rpc.request(HARNESSES_LIST_ACCOUNTS, {}))?.accounts ?? [],
      codingPlans: async () =>
        ((await rpc.request(CODING_PLANS_LIST, {}))?.plans ?? []).map((plan) => ({
          planId: plan?.planId,
          connected: plan?.connected === true,
        })),
      cloud: () => rpc.request(CLOUD_GET_STATUS, {}),
    };
    const names = Object.keys(sources);
    const settled = await Promise.allSettled(names.map((name) => sources[name]()));
    const result = { errors: {} };
    settled.forEach((outcome, index) => {
      const name = names[index];
      if (outcome.status === "fulfilled") {
        result[name] = outcome.value ?? null;
      } else {
        result[name] = null;
        result.errors[name] = outcome.reason?.message || String(outcome.reason);
      }
    });
    result.liveRateLimitActivities = await readLiveRateLimitActivities().catch(() => []);
    return result;
  }

  // What the phone's `$`, `@` and `/` pop-up lists for a chat, or for a provider
  // and folder before the chat exists.
  async function readComposerCatalog(params) {
    let provider = stringValue(params?.provider);
    let cwd = stringValue(params?.cwd);
    const threadId = stringValue(params?.threadId);
    if (threadId) {
      const snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
      const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
      if (thread) {
        provider = stringValue(thread.modelSelection?.provider) || provider;
        const project = (Array.isArray(snapshot?.projects) ? snapshot.projects : []).find(
          (entry) => entry?.id === thread.projectId,
        );
        cwd = stringValue(thread.worktreePath) || stringValue(project?.workspaceRoot) || cwd;
      }
    }
    if (!provider) throw new Error("Choose a model before using the picker.");
    return composerCatalog.read({ provider, cwd: cwd || null, threadId: threadId || null });
  }

  async function setActiveCliAccount(params) {
    const provider = params?.provider;
    const id = params?.id;
    if (
      !CLI_ACCOUNT_PROVIDERS.has(provider) ||
      typeof id !== "string" ||
      !ACCOUNT_ID_PATTERN.test(id)
    )
      throw new Error("DJL account request is invalid.");
    return rpc.request(CLI_ACCOUNTS_SET_ACTIVE, { provider, id });
  }

  // Asks the desktop to show a screen the phone cannot: an AI account
  // sign-in, or the MultiPost accounts of a workspace.
  async function openDesktopScreen(params) {
    const screen = params?.screen;
    let request;
    if (screen === "aiAccountSignIn") {
      const provider = params?.provider;
      const accountId = params?.accountId;
      if (typeof provider !== "string" || !OPEN_SCREEN_PROVIDER_PATTERN.test(provider))
        throw new Error("DJL screen request is invalid.");
      if (
        accountId != null &&
        (typeof accountId !== "string" || !ACCOUNT_ID_PATTERN.test(accountId))
      )
        throw new Error("DJL screen request is invalid.");
      request = { screen, provider, ...(accountId ? { accountId } : {}) };
    } else if (screen === "multipostAccounts") {
      const root = stringValue(params?.workspaceRoot);
      request = { screen, threadId: null, root };
    } else {
      throw new Error("DJL screen request is invalid.");
    }
    if (typeof openScreen !== "function") return { opened: false };
    if (screen === "multipostAccounts") {
      const threadId = await newestThreadIn(request.root);
      if (!threadId) return { opened: false };
      request = { screen, threadId };
    }
    await openScreen(request);
    return { opened: true };
  }

  async function newestThreadIn(root) {
    const snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
    const roots = new Map(
      (Array.isArray(snapshot?.projects) ? snapshot.projects : []).map((project) => [
        project?.id,
        stringValue(project?.workspaceRoot),
      ]),
    );
    const threads = readableThreads(snapshot)
      .filter(
        (thread) =>
          !root ||
          stringValue(thread.worktreePath) === root ||
          roots.get(thread.projectId) === root,
      )
      .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
    return threads[0]?.id ?? null;
  }

  // Reads the snapshot directly so a usage read never subscribes to threads.
  async function readLiveRateLimitActivities() {
    const snapshot = await rpc.request(ORCHESTRATION.getSnapshot, {});
    const activities = [];
    for (const thread of Array.isArray(snapshot?.threads) ? snapshot.threads : []) {
      if (thread?.deletedAt || thread?.archivedAt) continue;
      for (const activity of Array.isArray(thread?.activities) ? thread.activities : []) {
        if (!LIVE_RATE_LIMIT_KINDS.has(activity?.kind)) continue;
        activities.push({
          kind: activity.kind,
          createdAt: activity.createdAt,
          payload: activity.payload,
        });
      }
    }
    activities.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return activities.slice(0, LIVE_RATE_LIMIT_MAX);
  }

  async function setThreadRuntimeMode(params, mutation) {
    const threadId = readThreadId(params);
    const runtimeMode = normalizeRuntimeMode(params.runtimeMode);
    if (!runtimeMode) throw new Error("DJL Electron runtime mode is invalid.");
    const snapshot = await readSnapshot();
    const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
    if (!thread) throw new Error("DJL Electron chat was not found.");
    const commandResult = await dispatchCommand(
      {
        type: "thread.runtime-mode.set",
        commandId: mutation.commandId("runtime-mode-set"),
        threadId,
        runtimeMode,
        createdAt: now(),
      },
      mutation,
    );
    const authoritativeSnapshot = Array.isArray(commandResult?.threads)
      ? commandResult
      : await readSnapshot();
    const authoritativeThread = readableThreads(authoritativeSnapshot).find(
      (entry) => entry.id === threadId,
    );
    const authoritativeMode = normalizeRuntimeMode(authoritativeThread?.runtimeMode) || runtimeMode;
    if (authoritativeThread) {
      applyThreadSnapshot(authoritativeThread, {
        announceExisting: true,
        snapshotSequence: authoritativeSnapshot.snapshotSequence,
      });
    }
    return { runtimeMode: authoritativeMode };
  }

  async function interruptTurn(params, mutation) {
    const threadId = readThreadId(params);
    await dispatchCommand(
      {
        type: "thread.turn.interrupt",
        commandId: mutation.commandId("turn-interrupt"),
        threadId,
        ...(stringValue(params.turnId) || stringValue(params.turn_id)
          ? { turnId: stringValue(params.turnId) || stringValue(params.turn_id) }
          : {}),
        createdAt: now(),
      },
      mutation,
    );
    return {};
  }

  async function updateArchiveState(method, params, mutation) {
    const threadId = readThreadId(params);
    await dispatchCommand(
      {
        type: method === "thread/archive" ? "thread.archive" : "thread.unarchive",
        commandId: mutation.commandId("archive-state"),
        threadId,
      },
      mutation,
    );
    return {};
  }

  async function renameThread(params, mutation) {
    const threadId = readThreadId(params);
    const title = stringValue(params.name) || stringValue(params.title);
    if (!title) throw new Error("A chat name is required.");
    await dispatchCommand(
      {
        type: "thread.meta.update",
        commandId: mutation.commandId("rename"),
        threadId,
        title,
      },
      mutation,
    );
    return {};
  }

  function emitNotification(method, params) {
    emitRaw({ method, params });
  }
  function emitRaw(message) {
    listeners.emitMessage(JSON.stringify(message));
  }

  return {
    mode: "djl-electron",
    describe() {
      return "DJL Electron embedded backend";
    },
    send(rawMessage) {
      void handleRequest(rawMessage);
    },
    interceptRequest,
    onMessage(handler) {
      listeners.onMessage = handler;
    },
    onClose(handler) {
      listeners.onClose = handler;
    },
    onError(handler) {
      listeners.onError = handler;
    },
    onStarted(handler) {
      listeners.onStarted = handler;
    },
    shutdown() {
      stopped = true;
      shellUnsubscribe?.();
      gitProgressUnsubscribe?.();
      gitProgressUnsubscribe = null;
      configUnsubscribe?.();
      configUnsubscribe = null;
      terminalEventsUnsubscribe?.();
      terminalEventsUnsubscribe = null;
      terminalMirror.reset();
      groups.stop();
      multipost.stop();
      attachments.stop();
      for (const unsubscribe of activeThreadSubscriptions.values()) unsubscribe?.();
      activeThreadSubscriptions.clear();
      for (const timer of turnReconcileTimers.values()) clearTimeout(timer);
      turnReconcileTimers.clear();
      rpc.shutdown();
    },
  };
}

function readableThreads(snapshot) {
  if (!Array.isArray(snapshot?.threads)) return [];

  // Electron can briefly expose more than one snapshot entry for the same
  // orchestration thread while a subscription and a shell refresh overlap.
  // A remote client must never receive duplicate IDs: SwiftUI would render
  // duplicate rows that all open the same conversation.
  const byThreadId = new Map();
  for (const thread of snapshot.threads) {
    if (!thread || thread.deletedAt || thread.archivedAt || !stringValue(thread.id)) continue;
    const previous = byThreadId.get(thread.id);
    if (!previous || shouldPreferThreadSnapshot(thread, previous)) {
      byThreadId.set(thread.id, thread);
    }
  }
  return Array.from(byThreadId.values());
}

function shouldPreferThreadSnapshot(candidate, previous) {
  const candidateUpdatedAt = String(candidate.updatedAt || "");
  const previousUpdatedAt = String(previous.updatedAt || "");
  if (candidateUpdatedAt !== previousUpdatedAt) return candidateUpdatedAt > previousUpdatedAt;

  // Timestamps can be equal during a rapid local update. Retain the richer
  // entry so the paired phone receives the current turn history.
  return (candidate.messages || []).length >= (previous.messages || []).length;
}

// `botIdsByProject` maps a bot's project id to `{ botId, botName }`, so its chats are tagged as bot chats.
function listThreads(snapshot, params = {}, botIdsByProject = new Map()) {
  const limit = Number.isFinite(Number(params.limit))
    ? Math.max(0, Number(params.limit))
    : undefined;
  const data = readableThreads(snapshot)
    // Multi agents group chats are listed by djl/groups/list, not as chats.
    .filter((thread) => thread?.modelSelection?.provider !== "group")
    .toSorted((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .slice(0, limit)
    .map((thread) => appServerThread(thread, snapshot, botIdsByProject.get(thread.projectId)));
  return { data, nextCursor: null };
}

function readThread(snapshot, threadId, botIdsByProject = new Map()) {
  const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
  if (!thread) throw new Error("DJL Electron chat was not found.");
  return {
    thread: appServerThreadWithHistory(thread, snapshot, botIdsByProject.get(thread.projectId)),
  };
}

function listTurns(snapshot, threadId, params = {}) {
  const thread = readableThreads(snapshot).find((entry) => entry.id === threadId);
  if (!thread) throw new Error("DJL Electron chat was not found.");
  const turns = appServerTurns(thread);
  const direction = String(params.sortDirection || "desc").toLowerCase();
  const ordered = direction === "asc" ? turns : turns.slice().toReversed();
  const limit = Number.isFinite(Number(params.limit))
    ? Math.max(1, Number(params.limit))
    : ordered.length;
  return { data: ordered.slice(0, limit), nextCursor: null, hasMore: false };
}

// `bot` is `{ botId, botName }` for a bot's chat: the phone names the chat after the bot, not its
// hidden home folder.
function appServerThread(thread, snapshot, bot = null) {
  const botId = bot?.botId ?? null;
  const project = (snapshot?.projects || []).find((entry) => entry.id === thread.projectId);
  const latestMessage = (thread.messages || []).at(-1);
  return {
    id: thread.id,
    title: thread.title,
    name: thread.title,
    preview: stringValue(latestMessage?.text) || undefined,
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
    cwd: thread.worktreePath || project?.workspaceRoot || undefined,
    model: stringValue(thread.modelSelection?.model) || undefined,
    modelProvider: stringValue(thread.modelSelection?.provider) || undefined,
    modelProviders: threadProviders(thread),
    djlScope: botId
      ? "bot"
      : thread.workTask || project?.kind === "studio" || project?.kind === "chat"
        ? "studio"
        : "project",
    ...(botId ? { botId } : {}),
    ...(botId && stringValue(bot.botName) ? { botName: bot.botName } : {}),
    reasoningEffort:
      stringValue(
        thread.modelSelection?.options?.[effortKeyFor(thread.modelSelection?.provider)],
      ) || undefined,
    runtimeMode: normalizeRuntimeMode(thread.runtimeMode) || undefined,
  };
}

const THREAD_PROVIDERS_MAX = 6;

// Every provider the chat has run on, least recently used first and the current one last, so the
// phone can show each one's logo. Switches are kept as `provider.handoff` activities.
function threadProviders(thread) {
  const seen = [];
  const add = (provider) => {
    const value = stringValue(provider);
    if (!value || value === "group") return;
    const index = seen.indexOf(value);
    if (index !== -1) seen.splice(index, 1);
    seen.push(value);
  };
  for (const activity of thread.activities || []) {
    if (activity?.kind !== "provider.handoff") continue;
    add(activity.payload?.from?.provider);
    add(activity.payload?.to?.provider);
  }
  if (thread.handoff?.mode === "in-place" && !seen.length) add(thread.handoff.sourceProvider);
  add(thread.modelSelection?.provider);
  return seen.slice(-THREAD_PROVIDERS_MAX);
}

function appServerThreadWithHistory(thread, snapshot, bot = null) {
  return {
    ...appServerThread(thread, snapshot, bot),
    turns: appServerTurns(thread),
  };
}

function appServerTurns(thread) {
  const byTurn = new Map();
  for (const message of thread.messages || []) {
    const turnId = stringValue(message.turnId) || `djl-history-${message.id}`;
    const entry = byTurn.get(turnId) || {
      id: turnId,
      status: thread.session?.activeTurnId === turnId ? "inProgress" : "completed",
      createdAt: message.createdAt,
      items: [],
    };
    entry.items.push(appServerMessageItem(message));
    byTurn.set(turnId, entry);
  }
  for (const activity of thread.activities || []) {
    const turnId = stringValue(activity.turnId);
    if (!turnId) continue;
    const item =
      completedReasoningItemFromActivity(activity) ||
      (activity.tone === "tool" &&
      ["tool.started", "tool.updated", "tool.completed"].includes(activity.kind)
        ? toolItemFromActivity(activity)
        : null);
    if (!item) continue;
    item.createdAt = stringValue(activity.createdAt);
    const entry = byTurn.get(turnId) || {
      id: turnId,
      status: thread.session?.activeTurnId === turnId ? "inProgress" : "completed",
      createdAt: item.createdAt,
      items: [],
    };
    const previousIndex = entry.items.findIndex((existing) => existing.id === item.id);
    if (previousIndex >= 0) {
      const previous = entry.items[previousIndex];
      // Completion may contain output only; retain the command and first position.
      if (item.type === "commandExecution") {
        item.command ||= previous.command;
        item.aggregatedOutput ||= previous.aggregatedOutput;
      }
      if (item.type === "fileChange" && item.changes.length === 0) item.changes = previous.changes;
      entry.items[previousIndex] = { ...item, createdAt: previous.createdAt };
      continue;
    }
    const index = entry.items.findIndex(
      (existing) => stringValue(existing.createdAt) > item.createdAt,
    );
    entry.items.splice(index < 0 ? entry.items.length : index, 0, item);
    byTurn.set(turnId, entry);
  }
  // Reopened threads show their edits: one file-change card per checkpoint.
  for (const checkpoint of thread.checkpoints || []) {
    const item = checkpointFileChangeItem(checkpoint);
    const turnId = stringValue(checkpoint?.turnId);
    if (!item || !turnId) continue;
    const entry = byTurn.get(turnId) || {
      id: turnId,
      status: "completed",
      createdAt: stringValue(checkpoint.completedAt),
      items: [],
    };
    entry.items.push(item);
    byTurn.set(turnId, entry);
  }
  for (const activity of thread.activities || []) {
    const turnId = stringValue(activity.turnId);
    const state = activity.payload?.state;
    if (
      activity.kind !== "turn.completed" ||
      !turnId ||
      !["failed", "error", "interrupted"].includes(state)
    )
      continue;
    const entry = byTurn.get(turnId) || {
      id: turnId,
      createdAt: activity.createdAt,
      items: [],
    };
    if (entry.status === "inProgress") continue;
    entry.status = state === "interrupted" ? "interrupted" : "failed";
    const message = stringValue(activity.payload?.errorMessage);
    if (entry.status === "failed" && message) entry.error = { message };
    byTurn.set(turnId, entry);
  }
  const latest = thread.latestTurn;
  const latestId = stringValue(latest?.turnId);
  const statuses = {
    running: "inProgress",
    error: "failed",
    interrupted: "interrupted",
    completed: "completed",
  };
  if (latestId && statuses[latest.state]) {
    const entry = byTurn.get(latestId) || {
      id: latestId,
      createdAt: latest.startedAt || latest.requestedAt,
      items: [],
    };
    entry.status = statuses[latest.state];
    if (entry.status === "failed" && stringValue(thread.session?.lastError)) {
      entry.error = { message: thread.session.lastError };
    } else if (entry.status !== "failed") {
      delete entry.error;
    }
    byTurn.delete(latestId);
    byTurn.set(latestId, entry);
  }
  return Array.from(byTurn.values());
}

// User attachments are a separate field, not content entries, so clients that
// only read `content` see the message exactly as before.
function appServerMessageItem(message) {
  const role = message.role === "user" ? "user" : "assistant";
  const attachments = role === "user" ? userMessageAttachments(message.attachments) : null;
  return {
    id: message.id,
    type: role === "user" ? "userMessage" : "agentMessage",
    role,
    content: [{ type: role === "user" ? "inputText" : "outputText", text: message.text || "" }],
    ...(attachments ? { attachments } : {}),
    createdAt: message.createdAt,
  };
}

function defaultWorkspaceRoot(snapshot) {
  return (
    stringValue(readableThreads(snapshot)[0]?.worktreePath) ||
    stringValue((snapshot?.projects || [])[0]?.workspaceRoot)
  );
}

function snapshotThreadState(thread, snapshotSequence = null) {
  return {
    snapshotSequence: normalizeSnapshotSequence(snapshotSequence),
    updatedAt: stringValue(thread.updatedAt),
    cwd: stringValue(thread.worktreePath),
    activeTurnId: thread.session?.activeTurnId || null,
    runtimeMode: normalizeRuntimeMode(thread.runtimeMode),
    messages: new Map(
      (thread.messages || []).map((message) => [
        message.id,
        {
          text: message.text || "",
          streaming: message.streaming === true,
        },
      ]),
    ),
    activityIds: new Set((thread.activities || []).map((activity) => activity.id)),
  };
}

function emptyThreadState() {
  return {
    snapshotSequence: null,
    updatedAt: "",
    activeTurnId: null,
    runtimeMode: null,
    messages: new Map(),
    activityIds: new Set(),
  };
}

function isStaleThreadSnapshot(previous, thread, snapshotSequence) {
  const incomingSequence = normalizeSnapshotSequence(snapshotSequence);
  if (
    incomingSequence != null &&
    previous.snapshotSequence != null &&
    incomingSequence < previous.snapshotSequence
  ) {
    return true;
  }
  if (
    incomingSequence != null &&
    previous.snapshotSequence != null &&
    incomingSequence > previous.snapshotSequence
  ) {
    return false;
  }
  const incomingUpdatedAt = stringValue(thread.updatedAt);
  return Boolean(previous.updatedAt && incomingUpdatedAt && incomingUpdatedAt < previous.updatedAt);
}

function normalizeSnapshotSequence(value) {
  const sequence = Number(value);
  return Number.isSafeInteger(sequence) && sequence >= 0 ? sequence : null;
}

function createMutationContext(message, makeId) {
  if (!MUTATION_METHODS.has(message.method)) return null;
  const requestIdentity =
    message.id == null
      ? `${message.method}|${makeId()}`
      : `${message.method}|${String(message.id)}`;
  return createStableMutationContext(requestIdentity, makeId);
}

function createStableMutationContext(identity, makeId) {
  const stableIdentity = stringValue(identity) || makeId();
  const id = stableEntityId("djl-remote-mutation", stableIdentity);
  let resultSequence = null;
  return {
    id,
    commandId(stage) {
      return stableEntityId("djl-remote-command", `${stableIdentity}|${stage}`);
    },
    entityId(prefix, stage) {
      return stableEntityId(prefix, `${stableIdentity}|${stage}`);
    },
    observeDispatchResult(result) {
      const sequence = Number(result?.sequence);
      if (Number.isSafeInteger(sequence) && sequence >= 0) {
        resultSequence = Math.max(resultSequence ?? 0, sequence);
      }
    },
    confirmedReceipt() {
      return {
        id,
        status: "confirmed",
        ...(resultSequence == null ? {} : { sequence: resultSequence }),
      };
    },
    failedReceipt() {
      return { id, status: "failed" };
    },
  };
}

function stableEntityId(prefix, identity) {
  const digest = createHash("sha256").update(String(identity)).digest("hex").slice(0, 32);
  return `${prefix}-${digest}`;
}

function runtimeModeForAppServerParams(params, fallback = "approval-required") {
  const sandboxValue = params?.sandboxPolicy?.type ?? params?.sandbox?.type ?? params?.sandbox;
  const sandbox = normalizeToken(sandboxValue);
  const reviewer = normalizeToken(params?.approvalsReviewer ?? params?.approvals_reviewer);
  const approvalPolicy = normalizeToken(params?.approvalPolicy ?? params?.approval_policy);
  const hasExplicitAccess = Boolean(sandbox || reviewer || approvalPolicy);

  if (sandbox === "dangerfullaccess") return "full-access";
  if (approvalPolicy === "never") return "full-access";
  if (reviewer === "autoreview" || reviewer === "guardiansubagent") return "auto-approval";
  if (hasExplicitAccess) return "approval-required";
  return normalizeRuntimeMode(fallback) || "approval-required";
}

function normalizeRuntimeMode(value) {
  const normalized = stringValue(value);
  return RUNTIME_MODES.has(normalized) ? normalized : null;
}

function normalizeToken(value) {
  return stringValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function textDelta(previous, next) {
  if (!previous) return next;
  return next.startsWith(previous) ? next.slice(previous.length) : next;
}

function extractInputText(input) {
  if (typeof input === "string") return input.trim();
  if (!Array.isArray(input)) return "";
  return input
    .map((entry) => {
      if (typeof entry === "string") return entry;
      if (!entry || typeof entry !== "object") return "";
      return stringValue(entry.text) || stringValue(entry.content) || "";
    })
    .join("\n")
    .trim();
}

function inputItems(input) {
  return Array.isArray(input) ? input.filter((entry) => entry && typeof entry === "object") : [];
}

// Skills the phone picked; the server inlines them for providers that cannot
// load a skill themselves.
function readInputSkills(input) {
  const seen = new Set();
  const skills = [];
  for (const entry of inputItems(input)) {
    if (entry.type !== "skill") continue;
    const name = stringValue(entry.name)?.trim();
    const path = stringValue(entry.path)?.trim();
    if (!name || !path || seen.has(`${name}|${path}`)) continue;
    seen.add(`${name}|${path}`);
    skills.push({ name, path });
  }
  return skills;
}

// Plugins, MCP servers, SSH servers and files the phone mentioned. One entry
// per path; a later item with the same name replaces an earlier one.
function readInputMentions(input) {
  const byName = new Map();
  const paths = new Set();
  for (const entry of inputItems(input)) {
    if (entry.type !== "mention") continue;
    const name = stringValue(entry.name)?.trim();
    const path = stringValue(entry.path)?.trim();
    if (!name || !path || paths.has(path)) continue;
    paths.add(path);
    byName.delete(name);
    byName.set(name, { name, path });
  }
  return [...byName.values()];
}

const IMAGE_DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]*)$/i;

// Phone images arrive as data URLs; the desktop takes them as uploads.
function readInputImageAttachments(input) {
  const attachments = [];
  for (const entry of inputItems(input)) {
    if (entry.type !== "image") continue;
    const source =
      stringValue(entry.url) || stringValue(entry.image_url) || stringValue(entry.imageUrl) || "";
    const match = IMAGE_DATA_URL.exec(source);
    if (!match) throw new Error("Invalid image attachment.");
    const mimeType = match[1].toLowerCase();
    const subtype = mimeType.slice("image/".length);
    const ext = subtype === "jpeg" ? "jpg" : subtype === "svg+xml" ? "svg" : subtype;
    attachments.push({
      type: "image",
      name: `image-${attachments.length + 1}.${ext}`,
      mimeType,
      sizeBytes: Buffer.from(match[2], "base64").length,
      dataUrl: source,
    });
  }
  return attachments;
}

function approvalMethodFor(kind) {
  return kind === "file-change"
    ? "item/fileChange/requestApproval"
    : "item/commandExecution/requestApproval";
}

function normalizeApprovalDecision(value) {
  const decision = stringValue(value);
  return ["accept", "acceptForSession", "decline", "cancel"].includes(decision)
    ? decision
    : "decline";
}

function readThreadId(params) {
  const threadId = stringValue(params?.threadId) || stringValue(params?.thread_id);
  if (!threadId) throw new Error("DJL Electron chat id is required.");
  return threadId;
}

function workspaceTitle(cwd) {
  const parts = cwd.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts.at(-1) || "DJL project";
}

function stringValue(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function safeParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// Debug traces deliberately expose only bridge control-plane metadata. They
// never include QR material, endpoint URLs, user prompts, or model output.
function logDiagnostic(enabled, event, error = null) {
  if (!enabled) return;
  const detail =
    error instanceof Error && error.message ? ` reason=${error.message.slice(0, 1_000)}` : "";
  console.warn(`[djl-electron-bridge] ${event}${detail}`);
}

function createListenerBag() {
  return {
    onMessage: null,
    onClose: null,
    onError: null,
    onStarted: null,
    emitMessage(message) {
      this.onMessage?.(message);
    },
    emitStarted(info) {
      this.onStarted?.(info);
    },
  };
}

module.exports = {
  appServerThread,
  appServerThreadWithHistory,
  appServerTurns,
  createElectronAppServerTransport,
  extractInputText,
  listThreads,
  readInputImageAttachments,
  readInputMentions,
  readInputSkills,
};
