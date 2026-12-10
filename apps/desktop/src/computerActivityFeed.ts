// FILE: computerActivityFeed.ts
// Purpose: The desktop app's subscription to the server's agent computer activity, which drives
//          the cursor overlay and floating preview the main process owns, plus their Stop. It
//          reconnects whenever the backend restarts.

import {
  AGENT_COMPUTER_WS_METHODS,
  ThreadId,
  WsRpcGroup,
  type AgentComputerEvent,
  type AgentComputerThumbnail,
} from "@djl/contracts";
import { Effect, Fiber, Layer, Stream } from "effect";
import { RpcClient, RpcSerialization } from "effect/unstable/rpc";
import * as Socket from "effect/unstable/socket/Socket";

function protocolFor(rawUrl: string) {
  const url = new URL(rawUrl);
  if (url.protocol !== "ws:" || url.hostname !== "127.0.0.1")
    throw new Error("Invalid local computer activity endpoint");
  url.pathname = "/ws";
  const socket = Socket.layerWebSocket(url.toString()).pipe(
    Layer.provide(Socket.layerWebSocketConstructorGlobal),
  );
  return RpcClient.layerProtocolSocket().pipe(
    Layer.provide(Layer.mergeAll(socket, RpcSerialization.layerJson)),
  );
}

export interface AgentComputerFeed {
  /** Subscribes again, for a changed cursor switch or a restarted backend. */
  restart(): void;
  /** A small picture of the window on show, taken by the engine; null when not connected. */
  thumbnail(windowId: string): Promise<AgentComputerThumbnail>;
  dispose(): void;
}

export function startAgentComputerFeed(options: {
  /** The backend's WebSocket URL, empty until it has one. */
  readonly url: () => string;
  /** Whether the overlay draws the cursor on screen (actions then wait a moment for it). */
  readonly cursor: () => boolean;
  readonly onEvent: (event: AgentComputerEvent) => void;
  /** Each new subscription, after which events of an earlier batch never arrive. */
  readonly onConnect?: () => void;
}): AgentComputerFeed {
  let disposed = false;
  let thumbnail: ((windowId: string) => Promise<AgentComputerThumbnail>) | undefined;
  let fiber: Fiber.Fiber<void, unknown> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  const connect = () => {
    clearTimeout(retry);
    if (disposed) return;
    const url = options.url();
    if (!url) {
      retry = setTimeout(connect, 1_000);
      return;
    }
    let own: typeof thumbnail;
    const subscribe = Effect.scoped(
      Effect.gen(function* () {
        const client = yield* RpcClient.make(WsRpcGroup);
        own = (windowId) =>
          Effect.runPromise(
            client[AGENT_COMPUTER_WS_METHODS.thumbnail]({ windowId }).pipe(
              Effect.timeout("10 seconds"),
              Effect.orElseSucceed(() => null),
            ),
          );
        thumbnail = own;
        options.onConnect?.();
        yield* client[AGENT_COMPUTER_WS_METHODS.subscribe]({ cursor: options.cursor() }).pipe(
          Stream.runForEach((event) =>
            Effect.sync(() => {
              failures = 0;
              options.onEvent(event);
            }),
          ),
        );
      }),
    ).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          // A restart's new subscription may already be in place: clear only this one's.
          if (thumbnail === own) thumbnail = undefined;
        }),
      ),
      Effect.provide(protocolFor(url)),
    );
    const current = Effect.runFork(subscribe);
    fiber = current;
    current.addObserver(() => {
      if (disposed || fiber !== current) return;
      // The backend went away or restarted: try again, backing off to 5 s.
      failures += 1;
      retry = setTimeout(connect, Math.min(5_000, 500 * failures));
    });
  };
  connect();
  return {
    restart: () => {
      const previous = fiber;
      fiber = undefined;
      if (previous) Effect.runFork(Fiber.interrupt(previous));
      failures = 0;
      connect();
    },
    thumbnail: (windowId) => thumbnail?.(windowId) ?? Promise.resolve(null),
    dispose: () => {
      disposed = true;
      clearTimeout(retry);
      if (fiber) Effect.runFork(Fiber.interrupt(fiber));
      fiber = undefined;
    },
  };
}

/** The preview's Stop: the server stops the chat's computer work and interrupts its turn. */
export async function stopAgentComputerWork(rawUrl: string, threadId?: string): Promise<void> {
  if (threadId !== undefined && (!threadId.trim() || threadId.length > 128))
    throw new Error("Invalid computer Stop");
  const stop = Effect.scoped(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(WsRpcGroup);
      yield* client[AGENT_COMPUTER_WS_METHODS.stop](
        threadId ? { threadId: ThreadId.makeUnsafe(threadId) } : {},
      );
    }),
  ).pipe(Effect.provide(protocolFor(rawUrl)), Effect.timeout("5 seconds"));
  await Effect.runPromise(stop);
}
