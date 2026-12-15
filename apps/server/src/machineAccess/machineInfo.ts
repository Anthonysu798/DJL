// FILE: machineInfo.ts
// Purpose: What this machine is and can do (machine.capabilities), and the addresses another
//          device could reach it at, Tailscale first (machine.access.addresses).
// Layer: Server utility

import os from "node:os";

import type {
  MachineAccessAddress,
  MachineAccessAddressesResult,
  MachineHostCapabilities,
  MachineOs,
} from "@djl/contracts";

import { classifyAddress } from "../serve/addressKind";
import { isLoopbackHost, isWildcardHost } from "../startupAccess";

export function machineOs(platform: NodeJS.Platform): MachineOs {
  return platform === "darwin" || platform === "linux" || platform === "win32" ? platform : "other";
}

export function buildHostCapabilities(input: {
  readonly machineName: string;
  readonly hostname: string;
  readonly platform: NodeJS.Platform;
  readonly arch: string;
  readonly version: string;
  readonly mode: "web" | "desktop";
  readonly serveMode: boolean;
  readonly headless: boolean;
  readonly phoneGatewayRunning: boolean;
}): MachineHostCapabilities {
  const darwin = input.platform === "darwin";
  return {
    machineName: input.machineName.trim() || input.hostname || "DJL machine",
    hostname: input.hostname,
    os: machineOs(input.platform),
    arch: input.arch,
    version: input.version,
    serveMode: input.serveMode,
    headless: input.headless,
    // Computer use drives this Mac's own screen, so it needs the desktop app running here.
    computerUse: darwin && input.mode === "desktop" && !input.serveMode,
    dictation: darwin,
    localModels: darwin,
    phoneGateway: input.serveMode && input.phoneGatewayRunning,
  };
}

const KIND_ORDER: Record<MachineAccessAddress["kind"], number> = {
  tailscale: 0,
  lan: 1,
  public: 2,
  loopback: 3,
};

type NetworkInterfaces = ReturnType<typeof os.networkInterfaces>;

export function listAccessAddresses(
  interfaces: NetworkInterfaces = os.networkInterfaces(),
): MachineAccessAddress[] {
  const found: MachineAccessAddress[] = [];
  const seen = new Set<string>();
  for (const [interfaceName, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.internal) continue;
      const family = String(entry.family);
      if (family !== "IPv4" && family !== "4" && family !== "IPv6" && family !== "6") continue;
      // Link-local IPv6 needs a zone id and is useless in a link.
      if (entry.address.toLowerCase().startsWith("fe80:")) continue;
      const kind = /^tailscale/i.test(interfaceName) ? "tailscale" : classifyAddress(entry.address);
      if (!kind || kind === "loopback" || seen.has(entry.address)) continue;
      seen.add(entry.address);
      found.push({ address: entry.address, kind, interfaceName });
    }
  }
  found.push({ address: "127.0.0.1", kind: "loopback", interfaceName: null });
  return found.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}

export function buildAccessAddresses(input: {
  readonly host: string | undefined;
  readonly port: number;
  readonly interfaces?: NetworkInterfaces;
}): MachineAccessAddressesResult {
  const all = listAccessAddresses(input.interfaces);
  const host = input.host;
  // A specific non-wildcard bind is the only address that works; list just that one.
  const addresses =
    host && !isWildcardHost(host) && !isLoopbackHost(host)
      ? all
          .filter((entry) => entry.address === host)
          .concat(
            all.some((entry) => entry.address === host)
              ? []
              : [{ address: host, kind: classifyAddress(host) ?? "public", interfaceName: null }],
          )
      : all;
  return { port: input.port, reachable: !isLoopbackHost(host), addresses };
}

/** http://<address>:<port>, with IPv6 in brackets. */
export function machineEndpoint(address: string, port: number): string {
  const bare = address.startsWith("[") && address.endsWith("]") ? address.slice(1, -1) : address;
  return `http://${bare.includes(":") ? `[${bare}]` : bare}:${port}`;
}
