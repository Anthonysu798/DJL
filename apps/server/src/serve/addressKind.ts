// FILE: addressKind.ts
// Purpose: Classifies IP addresses as loopback, private LAN, Tailscale or public, for the
//          `djl serve` bind policy and the access addresses another device could use.
// Layer: Server utility

import net from "node:net";

export type AddressKind = "loopback" | "lan" | "tailscale" | "public";

function ipv4Octets(address: string): [number, number, number, number] | null {
  if (net.isIP(address) !== 4) return null;
  const parts = address.split(".").map(Number);
  return [parts[0]!, parts[1]!, parts[2]!, parts[3]!];
}

function stripBrackets(host: string): string {
  return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}

/** The kind of an IP literal or `localhost`, or null for a hostname or an unparsable value. */
export function classifyAddress(rawHost: string): AddressKind | null {
  let host = stripBrackets(rawHost.trim().toLowerCase());
  if (host === "localhost") return "loopback";
  const zone = host.indexOf("%");
  if (zone !== -1) host = host.slice(0, zone);
  if (host.startsWith("::ffff:") && net.isIP(host.slice(7)) === 4) host = host.slice(7);

  const v4 = ipv4Octets(host);
  if (v4) {
    const [a, b] = v4;
    if (a === 127) return "loopback";
    if (a === 100 && b >= 64 && b <= 127) return "tailscale";
    if (a === 10) return "lan";
    if (a === 172 && b >= 16 && b <= 31) return "lan";
    if (a === 192 && b === 168) return "lan";
    return "public";
  }
  if (net.isIP(host) !== 6) return null;
  if (host === "::1") return "loopback";
  if (host === "::") return "public";
  // Tailscale's IPv6 range fd7a:115c:a1e0::/48, then other unique-local (fc00::/7) addresses.
  const groups = expandIpv6(host);
  if (groups[0] === 0xfd7a && groups[1] === 0x115c && groups[2] === 0xa1e0) return "tailscale";
  if ((groups[0]! & 0xfe00) === 0xfc00) return "lan";
  return "public";
}

function expandIpv6(address: string): number[] {
  const [head = "", tail = ""] = address.split("::");
  const parse = (part: string) => (part ? part.split(":").map((group) => parseInt(group, 16)) : []);
  const left = parse(head);
  const right = address.includes("::") ? parse(tail) : [];
  const missing = 8 - left.length - right.length;
  return [...left, ...Array.from({ length: Math.max(0, missing) }, () => 0), ...right];
}

/**
 * Null when `djl serve` may listen on this host, else the reason it refuses. Loopback is
 * always fine; private LAN and Tailscale need nothing more; anything else (a public address,
 * 0.0.0.0, ::, a hostname) needs --allow-public.
 */
export function serveBindRefusal(host: string, allowPublic: boolean): string | null {
  const kind = classifyAddress(host);
  if (kind === "loopback" || kind === "lan" || kind === "tailscale") return null;
  if (allowPublic) return null;
  if (kind === null) {
    return `Refusing to listen on "${host}": give an IP address (a Tailscale or LAN address), or pass --allow-public.`;
  }
  return `Refusing to listen on ${host}: it can be reached from the internet. Bind to 127.0.0.1 (and use an SSH tunnel), a Tailscale or LAN address, or pass --allow-public if you really mean it.`;
}
