// FILE: botNetwork.ts
// Purpose: Keeps "import a bot from a link" from reaching this computer or the local network.
//          Every address a link resolves to must be global unicast, and the download connects
//          to the address that was checked (the lookup runs inside the connection), so a name
//          cannot switch to a private address between the check and the request.
// Layer: Server bots network guard

import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";

// One list per family: a BlockList also matches IPv4 addresses against IPv4-mapped IPv6 rules.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blockedV4.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  // Unspecified, loopback and IPv4-compatible addresses.
  ["::", 96],
  // IPv4-mapped, NAT64 and 6to4 forms carry an IPv4 address; refuse them outright.
  ["::ffff:0:0", 96],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["2002::", 16],
  // Teredo, discard-only, documentation.
  ["2001::", 32],
  ["100::", 64],
  ["2001:db8::", 32],
  // Unique-local, link-local, site-local, multicast.
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  blockedV6.addSubnet(network, prefix, "ipv6");
}

/** True for anything that is not a global unicast address, including unparseable input. */
export function isNonPublicAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "");
  const family = isIP(ip);
  if (family === 4) return blockedV4.check(ip, "ipv4");
  if (family === 6) return blockedV6.check(ip, "ipv6");
  return true;
}

export type ResolveAll = (
  hostname: string,
) => Promise<ReadonlyArray<{ readonly address: string; readonly family: number }>>;

const defaultResolveAll: ResolveAll = (hostname) => dnsLookup(hostname, { all: true });

/** A `net` lookup that refuses names resolving to any non-public address. */
export function makeGuardedLookup(resolveAll: ResolveAll = defaultResolveAll): LookupFunction {
  return (hostname, options, callback) => {
    resolveAll(hostname).then(
      (entries) => {
        if (entries.length === 0 || entries.some((entry) => isNonPublicAddress(entry.address))) {
          callback(new Error("Links to this computer or the local network can't be opened"), "", 4);
          return;
        }
        if ((options as { all?: boolean }).all) {
          (callback as unknown as (error: null, addresses: typeof entries) => void)(null, entries);
          return;
        }
        const first = entries[0]!;
        callback(null, first.address, first.family);
      },
      (error: Error) => callback(error, "", 4),
    );
  };
}

const guardedAgent = new Agent({ connect: { lookup: makeGuardedLookup() } });

/** `fetch` whose connections only reach global unicast addresses. */
export const guardedFetch = (url: string, init: RequestInit): Promise<Response> =>
  undiciFetch(url, { ...init, dispatcher: guardedAgent } as Parameters<
    typeof undiciFetch
  >[1]) as unknown as Promise<Response>;
