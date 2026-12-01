// FILE: remoteNetwork.ts
// Purpose: The addresses a phone can use to reach this computer in LAN mode (Wi-Fi or Tailscale).

import * as OS from "node:os";

import type { DesktopRemoteNetworkInterface, DesktopTailscaleStatus } from "@djl/contracts";

/** The fixed port of the gateway's LAN listener, so a saved pairing survives restarts. */
export const REMOTE_LAN_PORT = 3775;

const BRIDGE_INTERFACE =
  /^(?:docker|br-|virbr|vmnet|vboxnet|veth|lxcbr|cni|flannel|cali|bridge)|VMware Network Adapter|VirtualBox Host-Only|vEthernet/i;

function ipv4Octets(address: string): number[] | null {
  const parts = address.split(".").map(Number);
  return parts.length === 4 &&
    parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)
    ? parts
    : null;
}

/** Tailscale hands out addresses from the 100.64.0.0/10 carrier-grade NAT range. */
export function isTailscaleAddress(address: string): boolean {
  const octets = ipv4Octets(address);
  return octets !== null && octets[0] === 100 && octets[1]! >= 64 && octets[1]! <= 127;
}

function isUsableIPv4(address: string): boolean {
  const octets = ipv4Octets(address);
  if (!octets) return false;
  const [a, b] = octets as [number, number];
  // Link-local (no DHCP) and proxy fake-IP ranges never reach the phone.
  return !(a === 169 && b === 254) && !(a === 198 && (b === 18 || b === 19));
}

/**
 * IPv4 addresses on this computer a phone could reach, best first: Tailscale (works from
 * anywhere), then Wi-Fi/Ethernet, then virtual bridges, which almost never reach a phone.
 */
export function listRemoteNetworkInterfaces(
  interfaces: NodeJS.Dict<OS.NetworkInterfaceInfo[]> = OS.networkInterfaces(),
): DesktopRemoteNetworkInterface[] {
  const found: DesktopRemoteNetworkInterface[] = [];
  const seen = new Set<string>();
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.internal || entry.family !== "IPv4" || !isUsableIPv4(entry.address)) continue;
      if (seen.has(entry.address)) continue;
      seen.add(entry.address);
      const kind = isTailscaleAddress(entry.address)
        ? "tailscale"
        : BRIDGE_INTERFACE.test(name)
          ? "bridge"
          : "lan";
      found.push({ address: entry.address, name, kind });
    }
  }
  const rank = { tailscale: 0, lan: 1, bridge: 2 } as const;
  return found.toSorted((left, right) => rank[left.kind] - rank[right.kind]);
}

/** The saved address while this computer still has it, otherwise the best one available. */
export function resolveRemoteLanAddress(
  preferred: string | null,
  available: readonly DesktopRemoteNetworkInterface[],
): string | null {
  if (preferred && available.some((entry) => entry.address === preferred)) return preferred;
  return (
    available.find((entry) => entry.kind !== "bridge")?.address ?? available[0]?.address ?? null
  );
}

/** Where the Tailscale app lives once installed; Linux has only the daemon. */
export function tailscaleAppPath(platform: NodeJS.Platform, env: NodeJS.ProcessEnv): string | null {
  if (platform === "darwin") return "/Applications/Tailscale.app";
  if (platform === "win32") {
    return `${env.ProgramFiles || "C:\\Program Files"}\\Tailscale\\tailscale-ipn.exe`;
  }
  if (platform === "linux") return "/usr/sbin/tailscaled";
  return null;
}

/** Tailscale's official download page for this computer's system. */
export function tailscaleDownloadUrl(platform: NodeJS.Platform): string {
  if (platform === "darwin") return "https://tailscale.com/download/mac";
  if (platform === "win32") return "https://tailscale.com/download/windows";
  if (platform === "linux") return "https://tailscale.com/download/linux";
  return "https://tailscale.com/download";
}

/**
 * Whether Tailscale is installed here, and the address it gave this computer once signed in.
 * "Connected" needs no CLI: Tailscale is up exactly when this computer has a 100.64/10 address.
 */
export function readTailscaleStatus(input: {
  installed: boolean;
  interfaces: readonly DesktopRemoteNetworkInterface[];
}): DesktopTailscaleStatus {
  const address = input.interfaces.find((entry) => entry.kind === "tailscale")?.address ?? null;
  return { installed: input.installed || address !== null, address };
}
