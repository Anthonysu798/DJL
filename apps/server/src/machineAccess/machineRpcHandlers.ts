// FILE: machineRpcHandlers.ts
// Purpose: WebSocket RPC handlers for machine.capabilities (anyone connected), phone pairing
//          (owner only: a pairing code lets someone in) and access links and devices (the real
//          owner token only: a desktop paired through a link may use the machine fully, but must
//          not hand out more links or cut off other devices).
// Layer: Server RPC handlers

import { MACHINE_WS_METHODS, WsRpcError } from "@djl/contracts";
import { Effect } from "effect";

import type { ServerConfigShape } from "../config";
import { CurrentWsDeviceAccess, CurrentWsSessionRole } from "../wsConnectionSessions";
import { makeMachineHandlers } from "./machineHandlers";

export const DEVICE_CANNOT_MANAGE_ACCESS_MESSAGE =
  "Manage access from the machine itself or a desktop connected over SSH.";

const toWsRpcError = (cause: unknown, fallback: string) =>
  new WsRpcError({ message: cause instanceof Error && cause.message ? cause.message : fallback });

export function makeMachineRpcHandlers(config: ServerConfigShape) {
  const handlers = makeMachineHandlers(config);
  const requireOwner = Effect.gen(function* () {
    if ((yield* CurrentWsSessionRole) !== "owner") {
      return yield* Effect.fail(
        new WsRpcError({
          message: "Only this machine's owner can manage phones and access links.",
        }),
      );
    }
  });
  const requireAccessManager = requireOwner.pipe(
    Effect.andThen(
      Effect.gen(function* () {
        if (yield* CurrentWsDeviceAccess) {
          return yield* Effect.fail(
            new WsRpcError({ message: DEVICE_CANNOT_MANAGE_ACCESS_MESSAGE }),
          );
        }
      }),
    ),
  );
  const guardedTry = <A>(
    guard: Effect.Effect<void, WsRpcError>,
    evaluate: () => A,
    fallback: string,
  ) =>
    guard.pipe(
      Effect.andThen(
        Effect.try({ try: evaluate, catch: (cause) => toWsRpcError(cause, fallback) }),
      ),
    );
  const ownerTry = <A>(evaluate: () => A, fallback: string) =>
    guardedTry(requireOwner, evaluate, fallback);
  // Access links and devices: the real owner token, never a device token from a link.
  const managerTry = <A>(evaluate: () => A, fallback: string) =>
    guardedTry(requireAccessManager, evaluate, fallback);

  return {
    [MACHINE_WS_METHODS.hostCapabilities]: () =>
      Effect.try({
        try: handlers.capabilities,
        catch: (cause) => toWsRpcError(cause, "Failed to read this machine's capabilities"),
      }),
    // A phone paired here stays trusted after the desktop that paired it is revoked, so pairing
    // is access management: the owner only, never a device let in by an access link.
    [MACHINE_WS_METHODS.phonePairing]: () =>
      managerTry(handlers.phonePairing, "Failed to read phone pairing"),
    [MACHINE_WS_METHODS.phonePairingRefresh]: () =>
      requireAccessManager.pipe(
        Effect.andThen(
          Effect.tryPromise({
            try: handlers.phonePairingRefresh,
            catch: (cause) => toWsRpcError(cause, "Failed to start a new pairing code"),
          }),
        ),
      ),
    [MACHINE_WS_METHODS.accessAddresses]: () =>
      ownerTry(handlers.accessAddresses, "Failed to list this machine's addresses"),
    [MACHINE_WS_METHODS.accessCreateLink]: (input: Parameters<typeof handlers.createLink>[0]) =>
      managerTry(() => handlers.createLink(input), "Failed to create an access link"),
    [MACHINE_WS_METHODS.accessList]: () =>
      managerTry(handlers.list, "Failed to list access links and devices"),
    [MACHINE_WS_METHODS.accessRevokeLink]: (input: { readonly id: string }) =>
      managerTry(() => handlers.revokeLink(input), "Failed to revoke the link"),
    [MACHINE_WS_METHODS.accessRevokeDevice]: (input: { readonly id: string }) =>
      managerTry(() => handlers.revokeDevice(input), "Failed to revoke the device"),
  };
}
