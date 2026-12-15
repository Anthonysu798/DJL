// FILE: trustedOrigins.ts
// Purpose: Shared origin checks for browser-facing HTTP/WS routes that expose
//          local machine data only to DJL's own app surfaces.
// Layer: Server HTTP/security utility
// Exports: normalizeCorsOrigin, isTrustedAppOrigin,
//          shouldRejectUntrustedRequestOrigin

import { DJL_DESKTOP_ORIGIN } from "@djl/shared/desktopIdentity";

import type { ServerConfigShape } from "./config";
import { hasValidAccessToken } from "./machineAccess/accessTokens";
import { isLoopbackHost, isWildcardHost } from "./startupAccess";

export const DESKTOP_APP_CORS_ORIGIN = DJL_DESKTOP_ORIGIN;

export function normalizeCorsOrigin(rawOrigin: string | ReadonlyArray<string> | undefined) {
  const value = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "null") {
    return null;
  }
  if (trimmed.replace(/\/+$/, "") === DESKTOP_APP_CORS_ORIGIN) {
    return DESKTOP_APP_CORS_ORIGIN;
  }
  try {
    const origin = new URL(trimmed).origin;
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

function normalizeHostForComparison(host: string): string {
  return (host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host).toLowerCase();
}

// Same-origin is trusted for local loopback, explicitly configured hosts, and
// wildcard binds where remote-reachable auth/session policy is the real gate.
function isTrustedRequestOriginHost(requestOrigin: string, config: ServerConfigShape): boolean {
  let requestHost: string;
  try {
    requestHost = new URL(requestOrigin).hostname;
  } catch {
    return false;
  }
  if (isLoopbackHost(requestHost)) {
    return true;
  }
  if (!config.host) {
    return false;
  }
  if (isWildcardHost(config.host)) {
    // Wildcard binds are explicit remote-reachable mode; same-origin browser
    // requests should pass this CSRF gate and let auth/session policy decide.
    return true;
  }
  return normalizeHostForComparison(requestHost) === normalizeHostForComparison(config.host);
}

export function isTrustedAppOrigin(input: {
  readonly origin: string | null;
  readonly requestOrigin: string;
  readonly config: ServerConfigShape;
  /**
   * The request URL. A valid owner or device `?token=` trusts any origin: a desktop shows
   * another machine from its own local origin, and the token already proves who it is.
   */
  readonly requestUrl?: URL;
}) {
  return (
    !input.origin ||
    hasValidAccessToken(input.config, input.requestUrl) ||
    (input.origin === input.requestOrigin &&
      isTrustedRequestOriginHost(input.requestOrigin, input.config)) ||
    input.origin === input.config.devUrl?.origin ||
    input.origin === DESKTOP_APP_CORS_ORIGIN
  );
}

// WebSocket handshakes must reject browser origins that are present but invalid,
// opaque (`Origin: null`), or unrelated. Requests without an Origin header are
// CLI/non-browser style and remain allowed for local tooling.
export function shouldRejectUntrustedRequestOrigin(input: {
  readonly rawOrigin: string | ReadonlyArray<string> | undefined;
  readonly requestOrigin: string;
  readonly config: ServerConfigShape;
  readonly requestUrl?: URL;
}) {
  if (input.rawOrigin === undefined) {
    return false;
  }
  const origin = normalizeCorsOrigin(input.rawOrigin);
  return (
    !origin ||
    !isTrustedAppOrigin({
      origin,
      requestOrigin: input.requestOrigin,
      config: input.config,
      ...(input.requestUrl ? { requestUrl: input.requestUrl } : {}),
    })
  );
}
