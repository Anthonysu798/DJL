// FILE: machineHandlers.ts
// Purpose: The machine.* operations (capabilities, phone pairing, access links and devices),
//          shared by the WebSocket RPC handlers and the owner-token HTTP endpoint `djl pair` uses.
// Layer: Server application logic

import os from "node:os";

import {
  encodeMachineAccessLink,
  type MachineAccessAddressesResult,
  type MachineAccessCreateLinkInput,
  type MachineAccessLinkCreated,
  type MachineAccessListResult,
  type MachineHostCapabilities,
  type MachinePhonePairing,
} from "@djl/contracts";

import type { ServerConfigShape } from "../config";
import { serverVersion } from "../serve/serveFiles";
import { isHeadlessHost, serveRuntime } from "../serve/serveRuntime";
import { machineAccessStore } from "./machineAccessStore";
import { buildAccessAddresses, buildHostCapabilities, machineEndpoint } from "./machineInfo";

export class MachineAccessError extends Error {
  override readonly name = "MachineAccessError";
}

export const PHONE_PAIRING_OFF: MachinePhonePairing = {
  status: "off",
  pairingCode: null,
  pairingExpiresAt: null,
  phoneName: null,
  message: null,
};

const ADDRESS_PATTERN = /^(\[[0-9a-fA-F:.%]+\]|[0-9a-fA-F:.%]+|[A-Za-z0-9.-]+)$/;

export type MachineHandlersConfig = Pick<ServerConfigShape, "baseDir" | "port" | "host" | "mode">;

export function makeMachineHandlers(config: MachineHandlersConfig) {
  const store = machineAccessStore(config.baseDir);
  return {
    capabilities: (): MachineHostCapabilities =>
      buildHostCapabilities({
        machineName: serveRuntime.machineName(),
        hostname: os.hostname(),
        platform: process.platform,
        arch: process.arch,
        version: serverVersion(),
        mode: config.mode,
        serveMode: serveRuntime.serveMode,
        headless: isHeadlessHost(),
        phoneGatewayRunning: serveRuntime.gateway?.running() ?? false,
      }),
    phonePairing: (): MachinePhonePairing => serveRuntime.gateway?.pairing() ?? PHONE_PAIRING_OFF,
    phonePairingRefresh: async (): Promise<MachinePhonePairing> => {
      const gateway = serveRuntime.gateway;
      if (!gateway) {
        throw new MachineAccessError(
          "This machine has no phone gateway. Start it with `djl serve` (without --no-pairing).",
        );
      }
      return gateway.refresh();
    },
    accessAddresses: (): MachineAccessAddressesResult =>
      buildAccessAddresses({ host: config.host, port: config.port }),
    createLink: (input: MachineAccessCreateLinkInput): MachineAccessLinkCreated => {
      const address = input.address.trim();
      if (!ADDRESS_PATTERN.test(address)) {
        throw new MachineAccessError("Give a bare IP address or host name, without a port.");
      }
      const endpoint = machineEndpoint(address, config.port);
      try {
        new URL(endpoint);
      } catch {
        throw new MachineAccessError(`"${address}" is not a usable address.`);
      }
      const created = store.createLink(input.label);
      return {
        id: created.id,
        link: encodeMachineAccessLink({
          endpoint,
          code: created.code,
          name: serveRuntime.machineName(),
        }),
        expiresAt: created.expiresAt,
      };
    },
    list: (): MachineAccessListResult => store.list(),
    revokeLink: (input: { readonly id: string }): void => {
      if (!store.revokeLink(input.id)) throw new MachineAccessError("That link is already gone.");
    },
    revokeDevice: (input: { readonly id: string }): void => {
      if (!store.revokeDevice(input.id)) {
        throw new MachineAccessError("That device is already gone.");
      }
    },
  };
}

export type MachineHandlers = ReturnType<typeof makeMachineHandlers>;
