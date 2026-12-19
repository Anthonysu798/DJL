// FILE: localBackendRpc.ts
// Purpose: Calls this computer's own backend for the saved SSH servers and the SSH install and
//          tunnel of remote DJL machines. Each call opens its own short connection, so a backend
//          restart never leaves a dead client behind.
// Layer: Desktop main process

import {
  MACHINE_WS_METHODS,
  ServerId,
  WS_METHODS,
  WsRpcGroup,
  type DesktopMachineSshServer,
  type MachineSshConnectResult,
  type MachineSshInspectResult,
  type MachineSshInstallResult,
  type MachineSshDesktopInspectResult,
  type MachineSshDesktopStartResult,
  type MachineSshJobsResult,
  type MachineSshToolId,
  type MachineSshToolsResult,
} from "@djl/contracts";
import { Cause, Duration, Effect, Exit, Layer } from "effect";
import { RpcClient, RpcClientError, RpcSerialization } from "effect/unstable/rpc";
import * as Socket from "effect/unstable/socket/Socket";

export interface LocalBackendRpc {
  listServers(): Promise<ReadonlyArray<DesktopMachineSshServer>>;
  sshInspect(serverId: string): Promise<MachineSshInspectResult>;
  sshInstall(serverId: string): Promise<MachineSshInstallResult>;
  sshConnect(serverId: string): Promise<MachineSshConnectResult>;
  sshDisconnect(serverId: string): Promise<void>;
  sshStop(serverId: string): Promise<void>;
  sshLogs(serverId: string): Promise<string>;
  sshTools(serverId: string): Promise<MachineSshToolsResult>;
  sshDesktopInspect(serverId: string): Promise<MachineSshDesktopInspectResult>;
  sshDesktopInstall(
    serverId: string,
    sudoPassword: string | undefined,
  ): Promise<MachineSshDesktopInspectResult>;
  sshDesktopStart(serverId: string): Promise<MachineSshDesktopStartResult>;
  sshDesktopLock(serverId: string): Promise<void>;
  sshDesktopStop(serverId: string): Promise<void>;
  sshDesktopRemove(serverId: string, sudoPassword: string | undefined): Promise<void>;
  sshInstallTools(
    serverId: string,
    tools: ReadonlyArray<MachineSshToolId>,
  ): Promise<MachineSshToolsResult>;
  /** Setup jobs on servers, including ones still running from before DJL last quit. */
  sshJobs(): Promise<MachineSshJobsResult>;
  sshJobAck(id: string): Promise<void>;
  /** Resolves once the backend answers, for startup before it is listening. */
  waitUntilReady(timeoutMs: number): Promise<void>;
}

function protocolFor(rawUrl: string) {
  const url = new URL(rawUrl);
  if (url.protocol !== "ws:" || url.hostname !== "127.0.0.1")
    throw new Error("Invalid local backend endpoint");
  url.pathname = "/ws";
  const socket = Socket.layerWebSocket(url.toString()).pipe(
    Layer.provide(Socket.layerWebSocketConstructorGlobal),
  );
  return RpcClient.layerProtocolSocket().pipe(
    Layer.provide(Layer.mergeAll(socket, RpcSerialization.layerJson)),
  );
}

function errorMessage(cause: Cause.Cause<unknown>): string {
  const error = Cause.squash(cause);
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "This computer's DJL backend did not answer.";
}

type Client = RpcClient.FromGroup<typeof WsRpcGroup, RpcClientError.RpcClientError>;

export function createLocalBackendRpc(options: {
  /** The local backend's WebSocket URL, empty until it has one. */
  readonly url: () => string;
}): LocalBackendRpc {
  const call = async <A>(
    run: (client: Client) => Effect.Effect<A, unknown>,
    timeout: Duration.Input,
  ): Promise<A> => {
    const url = options.url();
    if (!url) throw new Error("This computer's DJL backend is still starting.");
    const effect = Effect.scoped(
      Effect.gen(function* () {
        const client = yield* RpcClient.make(WsRpcGroup);
        return yield* run(client);
      }),
    ).pipe(Effect.provide(protocolFor(url)), Effect.timeout(timeout));
    const exit = await Effect.runPromiseExit(effect);
    if (Exit.isSuccess(exit)) return exit.value;
    throw new Error(errorMessage(exit.cause));
  };
  const byServer = (serverId: string) => ({ serverId: ServerId.makeUnsafe(serverId) });

  const rpc: LocalBackendRpc = {
    listServers: () =>
      call(
        (client) =>
          client[WS_METHODS.serversList]({}).pipe(
            Effect.map((result) =>
              result.servers.map((server) => ({
                id: server.id,
                name: server.name,
                host: server.host,
                username: server.username,
              })),
            ),
          ),
        "15 seconds",
      ),
    sshInspect: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshInspect](byServer(serverId)), "60 seconds"),
    // Uploads and starts DJL on the host: minutes on a slow link.
    sshInstall: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshInstall](byServer(serverId)), "15 minutes"),
    sshConnect: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshConnect](byServer(serverId)), "60 seconds"),
    sshDisconnect: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshDisconnect](byServer(serverId)), "30 seconds"),
    sshStop: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshStop](byServer(serverId)), "60 seconds"),
    sshLogs: (serverId) =>
      call(
        (client) =>
          client[MACHINE_WS_METHODS.sshLogs](byServer(serverId)).pipe(
            Effect.map((result) => result.text),
          ),
        "60 seconds",
      ),
    sshTools: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshTools](byServer(serverId)), "60 seconds"),
    sshInstallTools: (serverId, tools) =>
      call(
        (client) =>
          client[MACHINE_WS_METHODS.sshToolsInstall]({
            ...byServer(serverId),
            tools: [...tools],
          }),
        "30 minutes",
      ),
    sshDesktopInspect: (serverId) =>
      call(
        (client) => client[MACHINE_WS_METHODS.sshDesktopInspect](byServer(serverId)),
        "60 seconds",
      ),
    sshDesktopInstall: (serverId, sudoPassword) =>
      call(
        (client) =>
          client[MACHINE_WS_METHODS.sshDesktopInstall]({
            ...byServer(serverId),
            ...(sudoPassword ? { sudoPassword } : {}),
          }),
        "30 minutes",
      ),
    sshDesktopStart: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshDesktopStart](byServer(serverId)), "2 minutes"),
    sshDesktopLock: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshDesktopLock](byServer(serverId)), "60 seconds"),
    sshDesktopStop: (serverId) =>
      call((client) => client[MACHINE_WS_METHODS.sshDesktopStop](byServer(serverId)), "60 seconds"),
    sshDesktopRemove: (serverId, sudoPassword) =>
      call(
        (client) =>
          client[MACHINE_WS_METHODS.sshDesktopRemove]({
            ...byServer(serverId),
            ...(sudoPassword ? { sudoPassword } : {}),
          }),
        "30 minutes",
      ),
    sshJobs: () => call((client) => client[MACHINE_WS_METHODS.sshJobs]({}), "30 seconds"),
    sshJobAck: (id) => call((client) => client[MACHINE_WS_METHODS.sshJobAck]({ id }), "30 seconds"),
    waitUntilReady: async (timeoutMs) => {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        try {
          await rpc.listServers();
          return;
        } catch (error) {
          if (Date.now() >= deadline) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1_000));
        }
      }
    },
  };
  return rpc;
}
