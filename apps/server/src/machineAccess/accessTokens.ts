// FILE: accessTokens.ts
// Purpose: Recognises the `?token=` a request carries: the machine's owner token, or a device
//          token handed out through an access link. Used by the legacy token auth and by the
//          origin checks, so a desktop served from another origin can reach this machine.
// Layer: Server HTTP/security utility

import type { ServerConfigShape } from "../config";
import { hashesEqual, machineAccessStore, sha256Hex } from "./machineAccessStore";

export type AccessTokenMatch =
  | { readonly kind: "owner" }
  | { readonly kind: "device"; readonly deviceId: string };

export function matchAccessToken(
  config: Pick<ServerConfigShape, "authToken" | "baseDir">,
  url: URL,
): AccessTokenMatch | null {
  const token = url.searchParams.get("token");
  if (!token) return null;
  if (config.authToken && hashesEqual(sha256Hex(token), sha256Hex(config.authToken))) {
    return { kind: "owner" };
  }
  const deviceId = machineAccessStore(config.baseDir).matchToken(token);
  return deviceId ? { kind: "device", deviceId } : null;
}

export function hasValidAccessToken(
  config: Pick<ServerConfigShape, "authToken" | "baseDir">,
  url: URL | undefined,
): boolean {
  return url !== undefined && matchAccessToken(config, url) !== null;
}
