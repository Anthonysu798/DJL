// FILE: machineRoutes.ts
// Purpose: HTTP routes for machine access:
//            POST /api/machine/claim  trades a one-time access link code for a device token
//                                     (no auth: the code is the secret; failures back off).
//            POST /api/machine/owner  runs a machine.* method for the local CLI (`djl pair`),
//                                     authorised by `Authorization: Bearer <owner token>`.
//            GET  /api/machine/ping   200 when `?token=` is accepted, 401 when it is not, so a
//                                     desktop can tell revoked access from a machine that is down.
// Layer: Server HTTP routes

import {
  MACHINE_WS_METHODS,
  MachineAccessByIdInput,
  MachineAccessCreateLinkInput,
  MachineClaimInput,
  type MachineClaimResult,
} from "@djl/contracts";
import { isLoopbackAddress } from "@djl/shared/loopback";
import { Effect, Layer, Schema } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/unstable/http";

import { ServerConfig } from "../config";
import { serverVersion } from "../serve/serveFiles";
import { serveRuntime } from "../serve/serveRuntime";
import { normalizeCorsOrigin } from "../trustedOrigins";
import { hasValidAccessToken } from "./accessTokens";
import { hashesEqual, machineAccessStore, sha256Hex } from "./machineAccessStore";
import { MachineAccessError, makeMachineHandlers } from "./machineHandlers";

export const MACHINE_CLAIM_ROUTE_PATH = "/api/machine/claim";
export const MACHINE_OWNER_ROUTE_PATH = "/api/machine/owner";
export const MACHINE_PING_ROUTE_PATH = "/api/machine/ping";

const decodeClaimInput = Schema.decodeUnknownEffect(MachineClaimInput);
const decodeCreateLinkInput = Schema.decodeUnknownEffect(MachineAccessCreateLinkInput);
const decodeByIdInput = Schema.decodeUnknownEffect(MachineAccessByIdInput);

const FREE_FAILURES = 3;
const MAX_BACKOFF_MS = 5 * 60 * 1000;

/** In-memory backoff for failed claims, per remote address. */
export function makeClaimRateLimiter(now: () => number = Date.now) {
  const entries = new Map<string, { failures: number; blockedUntil: number }>();
  return {
    retryAfterMs(key: string): number {
      const entry = entries.get(key);
      return entry ? Math.max(0, entry.blockedUntil - now()) : 0;
    },
    fail(key: string): void {
      const entry = entries.get(key) ?? { failures: 0, blockedUntil: 0 };
      entry.failures += 1;
      if (entry.failures > FREE_FAILURES) {
        entry.blockedUntil =
          now() + Math.min(1000 * 2 ** (entry.failures - FREE_FAILURES - 1), MAX_BACKOFF_MS);
      }
      entries.set(key, entry);
      if (entries.size > 10_000) entries.delete(entries.keys().next().value!);
    },
    succeed(key: string): void {
      entries.delete(key);
    },
  };
}

const claimLimiter = makeClaimRateLimiter();

function claimCorsHeaders(request: HttpServerRequest.HttpServerRequest): Record<string, string> {
  const origin = normalizeCorsOrigin(request.headers.origin);
  return origin ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
}

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  HttpServerResponse.jsonUnsafe(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

export const machineClaimRouteLayer = HttpRouter.add(
  "*",
  MACHINE_CLAIM_ROUTE_PATH,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const cors = claimCorsHeaders(request);
    if (request.method === "OPTIONS") {
      return HttpServerResponse.empty({
        status: 204,
        headers: {
          ...cors,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "600",
        },
      });
    }
    if (request.method !== "POST") {
      return json({ error: "Method Not Allowed" }, 405, { ...cors, Allow: "POST, OPTIONS" });
    }
    const key = request.remoteAddress ?? "unknown";
    const retryAfterMs = claimLimiter.retryAfterMs(key);
    if (retryAfterMs > 0) {
      return json({ error: "Too many attempts. Wait and try again." }, 429, {
        ...cors,
        "Retry-After": String(Math.ceil(retryAfterMs / 1000)),
      });
    }
    const input = yield* request.json.pipe(
      Effect.flatMap((body) => decodeClaimInput(body)),
      Effect.option,
    );
    if (input._tag === "None") {
      return json({ error: "Send JSON with a code and a label." }, 400, cors);
    }
    const config = yield* ServerConfig;
    const claimed = machineAccessStore(config.baseDir).claim(input.value.code, input.value.label);
    if (!claimed) {
      claimLimiter.fail(key);
      return json({ error: "This access link is invalid, used or expired." }, 403, cors);
    }
    claimLimiter.succeed(key);
    const result: MachineClaimResult = {
      deviceId: claimed.deviceId,
      token: claimed.token,
      machineName: serveRuntime.machineName(),
      version: serverVersion(),
    };
    return json(result, 200, cors);
  }),
);

/**
 * Only the machine's owner token (or loopback when it has none) may use the CLI endpoint; a
 * device token from an access link never does, since that endpoint manages access.
 */
export function isOwnerCliRequest(input: {
  readonly authToken: string | undefined;
  readonly authorization: string | undefined;
  readonly remoteAddress: string | undefined;
}): boolean {
  if (!input.authToken) return isLoopbackAddress(input.remoteAddress);
  const match = input.authorization ? /^Bearer\s+(\S+)$/i.exec(input.authorization.trim()) : null;
  const token = match?.[1];
  return token !== undefined && hashesEqual(sha256Hex(token), sha256Hex(input.authToken));
}

export const machineOwnerRouteLayer = HttpRouter.add(
  "POST",
  MACHINE_OWNER_ROUTE_PATH,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    // A command-line call: browsers must not reach it.
    if (request.headers.origin !== undefined) return json({ error: "Forbidden" }, 403);
    const config = yield* ServerConfig;
    const authorization = request.headers.authorization;
    const authorized = isOwnerCliRequest({
      authToken: config.authToken,
      authorization: typeof authorization === "string" ? authorization : undefined,
      remoteAddress: request.remoteAddress,
    });
    if (!authorized) return json({ error: "Unauthorized" }, 401);

    const body = yield* request.json.pipe(Effect.option);
    const record =
      body._tag === "Some" && body.value && typeof body.value === "object"
        ? (body.value as { method?: unknown; params?: unknown })
        : null;
    if (!record || typeof record.method !== "string") {
      return json({ error: "Send JSON with a method." }, 400);
    }
    const handlers = makeMachineHandlers(config);
    const params = record.params ?? {};
    const attempt = <A>(evaluate: () => A) =>
      Effect.try({ try: evaluate, catch: (cause) => cause });
    const run = Effect.fn(function* (method: string) {
      switch (method) {
        case MACHINE_WS_METHODS.hostCapabilities:
          return yield* attempt(() => handlers.capabilities());
        case MACHINE_WS_METHODS.phonePairing:
          return yield* attempt(() => handlers.phonePairing());
        case MACHINE_WS_METHODS.phonePairingRefresh:
          return yield* Effect.tryPromise({
            try: () => handlers.phonePairingRefresh(),
            catch: (cause) => cause,
          });
        case MACHINE_WS_METHODS.accessAddresses:
          return yield* attempt(() => handlers.accessAddresses());
        case MACHINE_WS_METHODS.accessCreateLink: {
          const input = yield* decodeCreateLinkInput(params);
          return yield* attempt(() => handlers.createLink(input));
        }
        case MACHINE_WS_METHODS.accessList:
          return yield* attempt(() => handlers.list());
        case MACHINE_WS_METHODS.accessRevokeLink: {
          const input = yield* decodeByIdInput(params);
          yield* attempt(() => handlers.revokeLink(input));
          return null;
        }
        case MACHINE_WS_METHODS.accessRevokeDevice: {
          const input = yield* decodeByIdInput(params);
          yield* attempt(() => handlers.revokeDevice(input));
          return null;
        }
        default:
          return yield* Effect.fail(new MachineAccessError(`Unknown method ${method}.`));
      }
    });
    return yield* run(record.method).pipe(
      Effect.map((result) => json({ result }, 200)),
      Effect.catch((cause) =>
        Effect.succeed(
          json({ error: cause instanceof Error ? cause.message : "The request failed." }, 400),
        ),
      ),
    );
  }),
);

export const machinePingRouteLayer = HttpRouter.add(
  "GET",
  MACHINE_PING_ROUTE_PATH,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const config = yield* ServerConfig;
    const url = HttpServerRequest.toURL(request);
    return hasValidAccessToken(config, url) ? json({ ok: true }, 200) : json({ ok: false }, 401);
  }),
);

export const machineRoutesLayer = Layer.mergeAll(
  machineClaimRouteLayer,
  machineOwnerRouteLayer,
  machinePingRouteLayer,
);
