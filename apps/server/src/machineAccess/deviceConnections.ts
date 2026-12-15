// FILE: deviceConnections.ts
// Purpose: Ends a device's open WebSocket the moment its device token is revoked, with a close
//          frame (code 4001) sent by the server, so the RPC connection winds down the normal way.
// Layer: Server transport support

import { Effect } from "effect";
import type { HttpServerRequest } from "effect/unstable/http";
import * as Socket from "effect/unstable/socket/Socket";

import { machineAccessStore } from "./machineAccessStore";

export const DEVICE_REVOKED_CLOSE_CODE = 4001;

export interface DeviceRevocationWatch {
  /** The same request, whose WebSocket upgrade is remembered so revoking can close it. */
  readonly wrapRequest: (
    request: HttpServerRequest.HttpServerRequest,
  ) => HttpServerRequest.HttpServerRequest;
  readonly dispose: () => void;
}

const closeSocket = (socket: Socket.Socket) =>
  Effect.runFork(
    Effect.scoped(
      Effect.flatMap(socket.writer, (write) =>
        write(new Socket.CloseEvent(DEVICE_REVOKED_CLOSE_CODE, "Access revoked")),
      ),
    ).pipe(Effect.ignore),
  );

export function watchDeviceRevocation(baseDir: string, deviceId: string): DeviceRevocationWatch {
  let socket: Socket.Socket | undefined;
  let revoked = false;
  const unsubscribe = machineAccessStore(baseDir).onDeviceRevoked((id) => {
    if (id !== deviceId) return;
    revoked = true;
    if (socket) closeSocket(socket);
  });
  return {
    wrapRequest: (request) => {
      const upgrade = request.upgrade.pipe(
        Effect.tap((upgraded) =>
          Effect.sync(() => {
            socket = upgraded;
            if (revoked) closeSocket(upgraded);
          }),
        ),
      );
      return Object.create(request, {
        upgrade: { value: upgrade, enumerable: false },
      }) as HttpServerRequest.HttpServerRequest;
    },
    dispose: unsubscribe,
  };
}
