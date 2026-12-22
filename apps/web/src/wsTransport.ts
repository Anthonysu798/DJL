import { COMPUTER_WS_METHODS, COMPUTER_WS_CHANNELS, type ComputerEvent } from "@djl/contracts";
// FILE: wsTransport.ts
// Purpose: Browser-side Effect RPC transport over the DJL WebSocket endpoint.
// Layer: Web transport
// Exports: WsTransport plus stream-selection helpers used by tests.

import {
  ORCHESTRATION_WS_CHANNELS,
  ORCHESTRATION_WS_METHODS,
  WS_CHANNELS,
  WS_METHODS,
  WsRpcGroup,
  type AiDetectorEvent,
  type DictationEvent,
  type AutomationStreamEvent,
  type ServerCommandStreamEvent,
  type GroupEvent,
  type DocumentRenderEvent,
  type GitActionProgressEvent,
  type GitRunStackedActionResult,
  type LocalModelEvent,
  type OrchestrationEvent,
  type OrchestrationShellStreamItem,
  type OrchestrationThreadStreamItem,
  type ProjectDevServerEvent,
  type ServerConfigStreamEvent,
  type ServerLifecycleStreamEvent,
  type ServerProviderStatusesUpdatedPayload,
  type ServerSettingsUpdatedPayload,
  type TerminalEvent,
  type WsPush,
  type WsPushChannel,
  type WsPushMessage,
} from "@djl/contracts";
import {
  Cause,
  Data,
  Effect,
  Exit,
  Layer,
  ManagedRuntime,
  Option,
  Schedule,
  Scope,
  Stream,
} from "effect";
import { RpcClient, RpcSerialization } from "effect/unstable/rpc";
import * as Socket from "effect/unstable/socket/Socket";

import { noteSocketBridgeWsUrl } from "./lib/wsHttpUrl";
import type { WsTransportState } from "./wsTransportEvents";

type PushListener<C extends WsPushChannel> = (message: WsPushMessage<C>) => void;

type RpcClientEffect = typeof makeRpcClient;
type RpcClientInstance =
  RpcClientEffect extends Effect.Effect<infer Client, any, any> ? Client : never;
type RpcClientSession = {
  version: number;
  client: RpcClientInstance;
  runtime: ManagedRuntime.ManagedRuntime<RpcClient.Protocol, never>;
};

class WsTransportRpcError extends Data.TaggedError("WsTransportRpcError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

const makeRpcClient = RpcClient.make(WsRpcGroup);

function resolveRpcUrl(rawUrl: string, wsPath = "/ws"): string {
  const url = new URL(rawUrl);
  url.pathname = wsPath;
  return url.toString();
}

export function makeSocketUrl(explicitUrl: string | null, wsPath = "/ws"): string {
  if (explicitUrl) return resolveRpcUrl(explicitUrl, wsPath);
  const bridgeUrl = window.desktopBridge?.getWsUrl();
  noteSocketBridgeWsUrl(bridgeUrl);
  const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
  const rawUrl =
    bridgeUrl && bridgeUrl.length > 0
      ? bridgeUrl
      : envUrl && envUrl.length > 0
        ? envUrl
        : `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:${window.location.port}`;
  return resolveRpcUrl(rawUrl, wsPath);
}

// Effect's default policy waits 500 ms, then 750 ms, then 1125 ms between attempts. On a cold
// start the renderer is ready before the local backend listens, so a backend that came up just
// after a failed attempt left the app idle for the rest of that wait. Try every 100 ms for the
// first five seconds, then fall back to the default pacing.
const SOCKET_RETRY_POLICY = Schedule.spaced("100 millis").pipe(
  Schedule.take(50),
  Schedule.andThen(
    Schedule.exponential("500 millis", 1.5).pipe(Schedule.either(Schedule.spaced("5 seconds"))),
  ),
);

/**
 * Waits for the backend to start listening: only a socket that has not opened is tried again here.
 * RpcClient's own `retryTransientErrors` also covers a missed ping, so a backend that was too busy
 * to answer got a new socket while every live stream stayed on the old one, silent for good. A
 * missed ping now ends the connection like any other drop, and the transport subscribes again.
 */
function retryUntilOpen(socket: Socket.Socket): Socket.Socket {
  return Socket.Socket.of({
    ...socket,
    runRaw: (handler, options) =>
      socket.runRaw(handler, options).pipe(
        Effect.retry({
          schedule: SOCKET_RETRY_POLICY,
          while: (error) => Socket.isSocketError(error) && error.reason._tag === "SocketOpenError",
        }),
      ),
  });
}

const MAX_TURN_START_RESENDS = 3;

function isTurnStart(method: string, input: unknown): boolean {
  return (
    method === ORCHESTRATION_WS_METHODS.dispatchCommand &&
    (input as { type?: unknown } | null)?.type === "thread.turn.start"
  );
}

function isRpcClientError(error: unknown): boolean {
  return (error as { _tag?: unknown } | null)?._tag === "RpcClientError";
}

function makeProtocolLayer(url: string) {
  const socketLayer = Layer.effect(Socket.Socket)(
    Socket.makeWebSocket(url).pipe(Effect.map(retryUntilOpen)),
  ).pipe(Layer.provide(Socket.layerWebSocketConstructorGlobal));
  // JSON keeps the wire format symmetric with any server build: a serialization
  // mismatch on this single multiplexed socket is a hard connect failure, and the
  // desktop/dev setup routinely runs web and server on independently-built copies.
  // A packaged renderer can connect before its backend starts listening. Requests stay
  // pending through those open failures; failures after a connection opens still
  // terminate requests and never replay dispatched writes, except a chat message
  // (see `request`), which the backend recognises by its command id.
  // RpcClient.layerProtocolSocket is this same layer, but its type omits retryPolicy.
  return Layer.effect(RpcClient.Protocol)(
    RpcClient.makeProtocolSocket({ retryPolicy: SOCKET_RETRY_POLICY }),
  ).pipe(Layer.provide(Layer.mergeAll(socketLayer, RpcSerialization.layerJson)));
}

function causeToError(cause: Cause.Cause<unknown>): Error {
  const error = Cause.squash(cause);
  return error instanceof Error ? error : new Error(String(error));
}

function omitNullUserInputAnswers(input: unknown): unknown {
  if (!input || typeof input !== "object") {
    return input;
  }
  const command = input as { type?: unknown; answers?: unknown };
  if (command.type !== "thread.user-input.respond" || !command.answers) {
    return input;
  }
  if (typeof command.answers !== "object") {
    return input;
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

export function isServerLifecyclePushChannel(channel: string): boolean {
  return channel === WS_CHANNELS.serverWelcome || channel === WS_CHANNELS.serverMaintenanceUpdated;
}

export function shouldKeepServerLifecycleStream(activeChannels: ReadonlySet<string>): boolean {
  return (
    activeChannels.has(WS_CHANNELS.serverWelcome) ||
    activeChannels.has(WS_CHANNELS.serverMaintenanceUpdated)
  );
}

export class WsTransport {
  private readonly explicitUrl: string | null;
  private readonly listeners = new Map<string, Set<(message: WsPush) => void>>();
  private readonly stateListeners = new Set<(state: WsTransportState) => void>();
  private readonly latestPushByChannel = new Map<string, WsPush>();
  private sequence = 0;
  private sessionVersion = 0;
  /** Counts switches to another DJL machine: a message is never sent again to a different one. */
  private backendVersion = 0;
  private state: WsTransportState = "connecting";
  private disposed = false;
  private disposePromise: Promise<void> | null = null;
  private runtime: ManagedRuntime.ManagedRuntime<RpcClient.Protocol, never>;
  private clientScope: Scope.Closeable;
  private clientPromise: Promise<RpcClientInstance>;
  private reconnectPromise: Promise<RpcClientInstance> | null = null;
  private reconnectFailures = 0;
  private readonly streamCleanups = new Map<string, () => void>();
  private shellSubscribed = false;
  private readonly threadSubscriptions = new Map<string, unknown>();

  constructor(url?: string) {
    this.explicitUrl = url ?? null;
    const session = this.createSession(++this.sessionVersion);
    this.runtime = session.runtime;
    this.clientScope = session.clientScope;
    this.clientPromise = session.clientPromise;
  }

  async request<T = unknown>(
    method: string,
    params?: unknown,
    _options?: { readonly timeoutMs?: number | null },
    resends = 0,
  ): Promise<T> {
    if (this.disposed) throw new Error("Transport disposed");
    let session = await this.getClientSession();
    while (!this.isCurrentSession(session)) session = await this.getClientSession();
    const { client, runtime } = session;

    if (method === WS_METHODS.gitRunStackedAction) {
      return (await this.runGitActionStream(session, params)) as T;
    }

    if (method === ORCHESTRATION_WS_METHODS.subscribeShell) {
      this.shellSubscribed = true;
      this.startShellStream(session);
      return undefined as T;
    }
    if (method === ORCHESTRATION_WS_METHODS.unsubscribeShell) {
      this.shellSubscribed = false;
      this.stopStream("orchestration.shell");
      return undefined as T;
    }
    if (method === ORCHESTRATION_WS_METHODS.subscribeThread) {
      const threadId = (params as { threadId: string }).threadId;
      this.threadSubscriptions.set(threadId, params);
      this.startThreadStream(session, threadId, params as never);
      return undefined as T;
    }
    if (method === ORCHESTRATION_WS_METHODS.unsubscribeThread) {
      const threadId = (params as { threadId: string }).threadId;
      this.threadSubscriptions.delete(threadId);
      this.stopStream(`orchestration.thread:${threadId}`);
      return undefined as T;
    }

    const rpcInput =
      method === ORCHESTRATION_WS_METHODS.dispatchCommand
        ? (params as { command: unknown }).command
        : (params ?? {});
    const normalizedRpcInput = omitNullUserInputAnswers(rpcInput);
    const call = (
      client as unknown as Record<
        string,
        (input: unknown) => Effect.Effect<unknown, WsTransportRpcError, never>
      >
    )[method];
    if (!call) throw new WsTransportRpcError({ message: `Unknown RPC method: ${method}` });
    const timeoutMs = _options?.timeoutMs;
    const requestEffect =
      timeoutMs === null || timeoutMs === undefined
        ? call(normalizedRpcInput)
        : call(normalizedRpcInput).pipe(
            Effect.timeoutOption(timeoutMs),
            Effect.flatMap(
              Option.match({
                onNone: () =>
                  Effect.fail(
                    new WsTransportRpcError({
                      message: `RPC request timed out after ${timeoutMs}ms: ${method}`,
                    }),
                  ),
                onSome: Effect.succeed,
              }),
            ),
          );
    const backendVersion = this.backendVersion;
    try {
      return (await runtime.runPromise(requestEffect)) as T;
    } catch (error) {
      // The connection dropped before the answer, so the backend may or may not have the message.
      // Sending the same command id again is safe: a backend that has it only repeats its answer.
      const connectionLost = isRpcClientError(error) || !this.isCurrentSession(session);
      if (
        !connectionLost ||
        !isTurnStart(method, rpcInput) ||
        this.disposed ||
        backendVersion !== this.backendVersion ||
        resends >= MAX_TURN_START_RESENDS
      ) {
        throw error;
      }
      if (this.isCurrentSession(session)) await this.reconnect();
      if (backendVersion !== this.backendVersion) throw error;
      return this.request<T>(method, params, _options, resends + 1);
    }
  }

  /** Runs one streaming RPC, handing each event to `onEvent`, and resolves when it ends. */
  async stream<E>(method: string, params: unknown, onEvent: (event: E) => void): Promise<void> {
    if (this.disposed) throw new Error("Transport disposed");
    let session = await this.getClientSession();
    while (!this.isCurrentSession(session)) session = await this.getClientSession();
    const call = (
      session.client as unknown as Record<
        string,
        (input: unknown) => Stream.Stream<E, WsTransportRpcError, never>
      >
    )[method];
    if (!call) throw new WsTransportRpcError({ message: `Unknown RPC method: ${method}` });
    await session.runtime.runPromise(
      Stream.runForEach(call(params), (event) => Effect.sync(() => onEvent(event))),
    );
  }

  subscribe<C extends WsPushChannel>(
    channel: C,
    listener: PushListener<C>,
    options?: { readonly replayLatest?: boolean },
  ): () => void {
    let channelListeners = this.listeners.get(channel);
    if (!channelListeners) {
      channelListeners = new Set<(message: WsPush) => void>();
      this.listeners.set(channel, channelListeners);
      this.startChannelStream(channel);
    }

    const wrappedListener = (message: WsPush) => listener(message as WsPushMessage<C>);
    channelListeners.add(wrappedListener);

    if (options?.replayLatest) {
      const latest = this.latestPushByChannel.get(channel);
      if (latest) wrappedListener(latest);
    }

    return () => {
      channelListeners?.delete(wrappedListener);
      if (channelListeners?.size === 0) {
        this.listeners.delete(channel);
        this.stopChannelStream(channel);
      }
    };
  }

  getLatestPush<C extends WsPushChannel>(channel: C): WsPushMessage<C> | null {
    const latest = this.latestPushByChannel.get(channel);
    return latest ? (latest as WsPushMessage<C>) : null;
  }

  onStateChange(
    listener: (state: WsTransportState) => void,
    options?: { readonly replayCurrent?: boolean },
  ): () => void {
    this.stateListeners.add(listener);
    if (options?.replayCurrent) {
      listener(this.state);
    }

    return () => {
      this.stateListeners.delete(listener);
    };
  }

  getState(): WsTransportState {
    return this.state;
  }

  /**
   * Drops the socket and opens one to the URL the desktop bridge reports now, at once and without
   * backoff. Push channels and the shell stream come back on the new socket. With
   * `newBackend` (another DJL machine) the cached pushes and thread streams belonged to the old
   * backend, so they are dropped; the same backend on a new port keeps them.
   */
  retarget(options: { readonly newBackend: boolean }): void {
    if (this.disposed) return;
    if (options.newBackend) {
      this.backendVersion += 1;
      this.latestPushByChannel.clear();
      this.threadSubscriptions.clear();
    }
    this.reconnectFailures = 0;
    void this.reconnect({ immediate: true }).catch(() => undefined);
  }

  dispose(): Promise<void> {
    if (this.disposePromise) return this.disposePromise;
    this.disposed = true;
    // Invalidate every active stream before cancellation so their interruption
    // callbacks cannot start a replacement transport during shutdown.
    this.sessionVersion += 1;
    this.setState("disposed");
    for (const cleanup of this.streamCleanups.values()) cleanup();
    this.streamCleanups.clear();
    // Dispose can race with initial connection or reconnect promises. Mark them
    // handled before closing the runtime so test/browser teardown stays quiet.
    void this.clientPromise.catch(() => undefined);
    void this.reconnectPromise?.catch(() => undefined);
    const runtime = this.runtime;
    const clientScope = this.clientScope;
    this.disposePromise = runtime
      .runPromise(Scope.close(clientScope, Exit.void))
      .catch(() => undefined)
      // React cleanup and stream interruption callbacks can enqueue one final
      // request. Let that queue drain before releasing the Effect runtime.
      .then(() => new Promise<void>((resolve) => globalThis.setTimeout(resolve, 50)))
      .then(() => runtime.dispose().catch(() => undefined));
    return this.disposePromise;
  }

  private createSession(sessionVersion: number) {
    const runtime = ManagedRuntime.make(makeProtocolLayer(makeSocketUrl(this.explicitUrl)));
    const clientScope = runtime.runSync(Scope.make());
    const clientPromise = runtime
      .runPromise(Scope.provide(clientScope)(makeRpcClient))
      .then(async (client) => {
        const session = { version: sessionVersion, client, runtime };
        if (!this.isCurrentSession(session)) throw new Error("Transport session superseded");
        // Constructing an Effect RPC client does not await the socket opening.
        // Only this read-only bootstrap is retried while the backend starts.
        await runtime.runPromise(client[ORCHESTRATION_WS_METHODS.getShellSnapshot]({}));
        if (!this.isCurrentSession(session)) throw new Error("Transport session superseded");
        this.setState("open");
        return client;
      })
      .catch((error) => {
        if (this.isCurrentSession({ version: sessionVersion, runtime })) {
          this.setState("closed");
        }
        throw error;
      });
    // A transport can be disposed before its first consumer attaches while a
    // connection is still being established. Keep the rejected promise usable
    // by callers, but mark it handled immediately so teardown cannot surface a
    // late `ManagedRuntime disposed` unhandled rejection.
    void clientPromise.catch(() => undefined);
    return { runtime, clientScope, clientPromise };
  }

  private async getClient(): Promise<RpcClientInstance> {
    // During reconnect backoff clientPromise still belongs to the disposed session.
    if (this.reconnectPromise) return this.reconnectPromise;
    const version = this.sessionVersion;
    const promise = this.clientPromise;
    try {
      return await promise;
    } catch {
      if (this.disposed) throw new Error("Transport disposed");
      if (version !== this.sessionVersion || promise !== this.clientPromise)
        return this.getClient();
      return this.reconnect();
    }
  }

  private isCurrentSession(session: Pick<RpcClientSession, "version" | "runtime">): boolean {
    return (
      !this.disposed && session.version === this.sessionVersion && session.runtime === this.runtime
    );
  }

  private async getClientSession(): Promise<RpcClientSession> {
    while (!this.disposed) {
      const version = this.sessionVersion;
      const runtime = this.runtime;
      const client = await this.getClient();
      const session = { version, client, runtime };
      // Re-select only before a request/stream has begun; never replay a mutation.
      if (this.isCurrentSession(session)) return session;
    }
    throw new Error("Transport disposed");
  }

  private reconnect(options: { readonly immediate?: boolean } = {}): Promise<RpcClientInstance> {
    // An immediate reconnect supersedes one that is waiting out its backoff on the old URL.
    if (this.reconnectPromise && !options.immediate) return this.reconnectPromise;

    // Bump the generation before cancelling sibling streams. Their exits belong
    // to the old socket and must not recursively enqueue more reconnects.
    const reconnectSessionVersion = ++this.sessionVersion;
    const oldRuntime = this.runtime;
    const oldClientScope = this.clientScope;
    for (const cleanup of this.streamCleanups.values()) cleanup();
    this.streamCleanups.clear();

    this.setState("connecting");

    void oldRuntime
      .runPromise(Scope.close(oldClientScope, Exit.void))
      .catch(() => undefined)
      .finally(() => {
        void oldRuntime.dispose().catch(() => undefined);
      });

    const reconnectPromise = this.openReconnectSession(
      reconnectSessionVersion,
      options.immediate === true,
    ).finally(() => {
      if (this.reconnectPromise === reconnectPromise) this.reconnectPromise = null;
    });
    this.reconnectPromise = reconnectPromise;
    return reconnectPromise;
  }

  private setState(state: WsTransportState): void {
    if (this.state === state) return;
    this.state = state;
    for (const listener of this.stateListeners) {
      try {
        listener(state);
      } catch {
        // Listener errors must not break reconnect or RPC state transitions.
      }
    }
  }

  private async openReconnectSession(
    sessionVersion: number,
    immediate = false,
  ): Promise<RpcClientInstance> {
    let firstAttempt = true;
    while (!this.disposed && sessionVersion === this.sessionVersion) {
      const delayMs =
        immediate && firstAttempt ? 0 : Math.min(500 * 2 ** this.reconnectFailures, 5_000);
      firstAttempt = false;
      this.reconnectFailures += 1;
      if (delayMs > 0) await new Promise((resolve) => window.setTimeout(resolve, delayMs));

      if (this.disposed || sessionVersion !== this.sessionVersion) {
        break;
      }

      this.setState("connecting");
      const session = this.createSession(sessionVersion);
      this.runtime = session.runtime;
      this.clientScope = session.clientScope;
      this.clientPromise = session.clientPromise;

      try {
        const client = await session.clientPromise;
        const readySession = { version: sessionVersion, client, runtime: session.runtime };
        if (!this.isCurrentSession(readySession)) throw new Error("Transport session superseded");
        this.reconnectFailures = 0;
        for (const channel of this.listeners.keys()) {
          this.startChannelStream(channel as WsPushChannel);
        }
        if (this.shellSubscribed) {
          this.startShellStream(readySession);
        }
        for (const [threadId, input] of this.threadSubscriptions) {
          this.startThreadStream(readySession, threadId, input);
        }
        return client;
      } catch (error) {
        if (this.disposed || sessionVersion !== this.sessionVersion) {
          throw error;
        }
        await session.runtime
          .runPromise(Scope.close(session.clientScope, Exit.void))
          .catch(() => undefined);
        await session.runtime.dispose().catch(() => undefined);
      }
    }

    throw new Error("Transport reconnect superseded");
  }

  private emit<C extends WsPushChannel>(channel: C, data: WsPushMessage<C>["data"]): void {
    const message = {
      type: "push" as const,
      sequence: ++this.sequence,
      channel,
      data,
    } as WsPush;
    this.latestPushByChannel.set(channel, message);
    const listeners = this.listeners.get(channel);
    if (!listeners) return;
    for (const listener of listeners) {
      try {
        listener(message);
      } catch {
        // Listener errors must not break transport streams.
      }
    }
  }

  private startChannelStream(channel: WsPushChannel): void {
    void this.getClientSession()
      .then((session) => {
        if (!this.listeners.has(channel)) return;
        if (!this.isCurrentSession(session)) return this.startChannelStream(channel);
        const { client } = session;
        const restartChannel = () => {
          if (this.listeners.has(channel)) {
            this.startChannelStream(channel);
          }
        };

        if (isServerLifecyclePushChannel(channel)) {
          this.startLifecycleStream(session);
        } else if (channel === COMPUTER_WS_CHANNELS.event) {
          this.startStream(
            "computer.events",
            client[COMPUTER_WS_METHODS.subscribeEvents]({}),
            (event: ComputerEvent) => this.emit(COMPUTER_WS_CHANNELS.event, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.serverConfigUpdated) {
          this.startStream(
            "server.config",
            client[WS_METHODS.subscribeServerConfig]({}),
            (event: ServerConfigStreamEvent) => {
              if (event.type === "snapshot") {
                this.emit(WS_CHANNELS.serverConfigUpdated, {
                  issues: event.config.issues,
                  providers: event.config.providers,
                });
              } else if (event.type === "configUpdated") {
                this.emit(WS_CHANNELS.serverConfigUpdated, event.payload);
              }
            },
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.serverProviderStatusesUpdated) {
          this.startStream(
            "server.providers",
            client[WS_METHODS.subscribeServerProviderStatuses]({}),
            (payload: ServerProviderStatusesUpdatedPayload) =>
              this.emit(WS_CHANNELS.serverProviderStatusesUpdated, payload),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.serverSettingsUpdated) {
          this.startStream(
            "server.settings",
            client[WS_METHODS.subscribeServerSettings]({}),
            (payload: ServerSettingsUpdatedPayload) =>
              this.emit(WS_CHANNELS.serverSettingsUpdated, payload),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.terminalEvent) {
          this.startStream(
            "terminal.events",
            client[WS_METHODS.subscribeTerminalEvents]({}),
            (event: TerminalEvent) => this.emit(WS_CHANNELS.terminalEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.projectDevServerEvent) {
          this.startStream(
            "project.devServers",
            client[WS_METHODS.subscribeProjectDevServerEvents]({}),
            (event: ProjectDevServerEvent) => this.emit(WS_CHANNELS.projectDevServerEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.workDocumentRenderEvent) {
          this.startStream(
            "work.documentRenders",
            client[WS_METHODS.subscribeWorkDocumentRenderEvents]({}),
            (event: DocumentRenderEvent) => this.emit(WS_CHANNELS.workDocumentRenderEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.localModelEvent) {
          this.startStream(
            "localModels.events",
            client[WS_METHODS.subscribeLocalModelEvents]({}),
            (event: LocalModelEvent) => this.emit(WS_CHANNELS.localModelEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.dictationEvent) {
          this.startStream(
            "dictation.events",
            client[WS_METHODS.subscribeDictationEvents]({}),
            (event: DictationEvent) => this.emit(WS_CHANNELS.dictationEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.aiDetectorEvent) {
          this.startStream(
            "aiDetector.events",
            client[WS_METHODS.subscribeAiDetectorEvents]({}),
            (event: AiDetectorEvent) => this.emit(WS_CHANNELS.aiDetectorEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.automationEvent) {
          this.startStream(
            "automation.events",
            client[WS_METHODS.subscribeAutomationEvents]({}),
            (event: AutomationStreamEvent) => this.emit(WS_CHANNELS.automationEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.groupEvent) {
          this.startStream(
            "groups.events",
            client[WS_METHODS.subscribeGroupEvents]({}),
            (event: GroupEvent) => this.emit(WS_CHANNELS.groupEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === WS_CHANNELS.serverEvent) {
          this.startStream(
            "servers.events",
            client[WS_METHODS.subscribeServerEvents]({}),
            (event: ServerCommandStreamEvent) => this.emit(WS_CHANNELS.serverEvent, event),
            restartChannel,
            { session },
          );
        } else if (channel === ORCHESTRATION_WS_CHANNELS.domainEvent) {
          this.startStream(
            "orchestration.domain",
            client[WS_METHODS.subscribeOrchestrationDomainEvents]({}),
            (event: OrchestrationEvent) => this.emit(ORCHESTRATION_WS_CHANNELS.domainEvent, event),
            restartChannel,
            { session },
          );
        }
      })
      .catch((error) => {
        if (!this.disposed && this.listeners.has(channel)) {
          console.warn("WebSocket RPC channel failed to start", error);
          window.setTimeout(() => this.startChannelStream(channel), 500);
        }
      });
  }

  private stopChannelStream(channel: WsPushChannel): void {
    if (isServerLifecyclePushChannel(channel)) {
      if (!this.shouldKeepLifecycleStream()) this.stopStream("server.lifecycle");
    } else if (channel === WS_CHANNELS.serverConfigUpdated) this.stopStream("server.config");
    else if (channel === WS_CHANNELS.serverProviderStatusesUpdated)
      this.stopStream("server.providers");
    else if (channel === WS_CHANNELS.serverSettingsUpdated) this.stopStream("server.settings");
    else if (channel === COMPUTER_WS_CHANNELS.event) this.stopStream("computer.events");
    else if (channel === WS_CHANNELS.terminalEvent) this.stopStream("terminal.events");
    else if (channel === WS_CHANNELS.projectDevServerEvent) this.stopStream("project.devServers");
    else if (channel === WS_CHANNELS.workDocumentRenderEvent)
      this.stopStream("work.documentRenders");
    else if (channel === WS_CHANNELS.localModelEvent) this.stopStream("localModels.events");
    else if (channel === WS_CHANNELS.aiDetectorEvent) this.stopStream("aiDetector.events");
    else if (channel === WS_CHANNELS.dictationEvent) this.stopStream("dictation.events");
    else if (channel === WS_CHANNELS.automationEvent) this.stopStream("automation.events");
    else if (channel === WS_CHANNELS.serverEvent) this.stopStream("servers.events");
    else if (channel === WS_CHANNELS.groupEvent) this.stopStream("groups.events");
    else if (channel === ORCHESTRATION_WS_CHANNELS.domainEvent)
      this.stopStream("orchestration.domain");
  }

  private shouldKeepLifecycleStream(): boolean {
    return shouldKeepServerLifecycleStream(new Set(this.listeners.keys()));
  }

  private startLifecycleStream(session: RpcClientSession): void {
    if (!this.isCurrentSession(session)) return;
    const { client } = session;
    const restartLifecycle = () => {
      if (!this.shouldKeepLifecycleStream()) return;
      void this.getClientSession()
        .then((nextSession) => this.startLifecycleStream(nextSession))
        .catch((error) => console.warn("WebSocket RPC lifecycle stream failed to restart", error));
    };
    this.startStream(
      "server.lifecycle",
      client[WS_METHODS.subscribeServerLifecycle]({}),
      (event: ServerLifecycleStreamEvent) => {
        if (event.type === "welcome") {
          this.emit(WS_CHANNELS.serverWelcome, event.payload);
        } else if (event.type === "maintenance") {
          this.emit(WS_CHANNELS.serverMaintenanceUpdated, event);
        }
      },
      restartLifecycle,
      { session },
    );
  }

  private startShellStream(session: RpcClientSession): void {
    if (!this.isCurrentSession(session)) return;
    const { client } = session;
    const restartShell = () => {
      void this.getClientSession()
        .then((nextSession) => this.startShellStream(nextSession))
        .catch((error) => console.warn("WebSocket RPC shell stream failed to restart", error));
    };
    this.startStream(
      "orchestration.shell",
      client[ORCHESTRATION_WS_METHODS.subscribeShell]({}),
      (event: OrchestrationShellStreamItem) =>
        this.emit(ORCHESTRATION_WS_CHANNELS.shellEvent, event),
      restartShell,
      { session },
    );
  }

  private startThreadStream(session: RpcClientSession, threadId: string, input: unknown): void {
    if (!this.isCurrentSession(session)) return;
    const { client } = session;
    const key = `orchestration.thread:${threadId}`;
    this.stopStream(key);
    const restartThread = () => {
      void this.getClientSession()
        .then((nextSession) => this.startThreadStream(nextSession, threadId, input))
        .catch((error) => console.warn("WebSocket RPC thread stream failed to restart", error));
    };
    this.startStream(
      key,
      client[ORCHESTRATION_WS_METHODS.subscribeThread](input as never),
      (event: OrchestrationThreadStreamItem) =>
        this.emit(ORCHESTRATION_WS_CHANNELS.threadEvent, event),
      restartThread,
      { reconnectOnCleanEnd: false, session },
    );
  }

  private startStream<T>(
    key: string,
    stream: unknown,
    listener: (event: T) => void,
    restart?: (() => void) | undefined,
    options: { readonly reconnectOnCleanEnd?: boolean; readonly session?: RpcClientSession } = {},
  ): void {
    if (options.session && !this.isCurrentSession(options.session)) return;
    if (this.streamCleanups.has(key)) return;
    const streamSessionVersion = options.session?.version ?? this.sessionVersion;
    const runtime = options.session?.runtime ?? this.runtime;
    const runnableStream = stream as Stream.Stream<T, WsTransportRpcError, never>;
    let cancel: (() => void) | undefined;
    let synchronousExit: Exit.Exit<void, WsTransportRpcError> | undefined;
    const handleExit = (exit: Exit.Exit<void, WsTransportRpcError>, cleanup: () => void) => {
      // A stream may be intentionally replaced before its cancellation callback
      // runs (thread subscriptions do this during route/snapshot hydration). Only
      // the currently registered stream instance may affect transport lifecycle.
      // Key-only stop markers are insufficient because the replacement reuses the
      // same key while the old stream's interrupted exit is still queued.
      if (this.streamCleanups.get(key) !== cleanup) return;
      this.streamCleanups.delete(key);
      if (streamSessionVersion !== this.sessionVersion) {
        return;
      }
      if (this.disposed) {
        return;
      }
      if (restart) {
        // Draft thread routes subscribe before the server-side thread exists.
        // That RPC intentionally completes without a snapshot; the shell stream
        // requests it again as soon as thread creation is projected. Treating
        // this expected clean end as a socket failure destroys unrelated RPCs,
        // including the first send request for the draft.
        if (!Exit.isFailure(exit) && options.reconnectOnCleanEnd === false) {
          return;
        }
        // Any unrequested stream termination is a lost subscription, including
        // a clean end. One transport-level reconnect restores every registered
        // subscription; this stream must not restart itself a second time.
        // Reconnect owns the backoff. Adding another delay here doubles cold-start
        // retry latency while the local backend is still starting.
        window.setTimeout(() => {
          if (
            !this.disposed &&
            streamSessionVersion === this.sessionVersion &&
            !this.streamCleanups.has(key)
          ) {
            void this.reconnect().catch((error) =>
              console.warn("WebSocket RPC stream reconnect failed", error),
            );
          }
        }, 0);
        return;
      }
      if (Exit.isFailure(exit) && !this.disposed && !Cause.hasInterruptsOnly(exit.cause)) {
        console.warn("WebSocket RPC stream failed", causeToError(exit.cause));
      }
    };
    cancel = runtime.runCallback(
      Stream.runForEach(runnableStream, (event) =>
        Effect.sync(() => {
          if (!this.disposed && streamSessionVersion === this.sessionVersion) listener(event);
        }),
      ),
      {
        onExit: (exit) => {
          if (!cancel) {
            synchronousExit = exit;
            return;
          }
          handleExit(exit, cancel);
        },
      },
    );
    this.streamCleanups.set(key, cancel);
    if (synchronousExit) {
      handleExit(synchronousExit, cancel);
    }
  }

  private stopStream(key: string): void {
    const cleanup = this.streamCleanups.get(key);
    if (!cleanup) return;
    this.streamCleanups.delete(key);
    cleanup();
  }

  private async runGitActionStream(
    session: RpcClientSession,
    params: unknown,
  ): Promise<GitRunStackedActionResult> {
    let result: GitRunStackedActionResult | null = null;
    if (!this.isCurrentSession(session)) throw new Error("Transport session superseded");
    const { client, runtime } = session;
    await runtime.runPromise(
      Stream.runForEach(client[WS_METHODS.gitRunStackedAction](params as never), (event) =>
        Effect.sync(() => {
          this.emit(WS_CHANNELS.gitActionProgress, event as GitActionProgressEvent);
          if ((event as GitActionProgressEvent).kind === "action_finished") {
            result = (event as Extract<GitActionProgressEvent, { kind: "action_finished" }>).result;
          }
        }),
      ),
    );
    if (!result) throw new Error("Git action stream completed without a final result.");
    return result;
  }
}
