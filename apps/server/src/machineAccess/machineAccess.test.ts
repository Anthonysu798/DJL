import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { decodeMachineAccessLink } from "@djl/contracts";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { ServerConfigShape } from "../config";
import { isLegacyTokenAuthorized } from "../http";
import { servePaths } from "../serve/serveFiles";
import { serveRuntime } from "../serve/serveRuntime";
import { isTrustedAppOrigin, shouldRejectUntrustedRequestOrigin } from "../trustedOrigins";
import {
  ACCESS_LINK_TTL_MS,
  MachineAccessStore,
  machineAccessStore,
  resetMachineAccessStoresForTest,
} from "./machineAccessStore";
import { makeMachineHandlers } from "./machineHandlers";
import { buildAccessAddresses, buildHostCapabilities, listAccessAddresses } from "./machineInfo";
import { isOwnerCliRequest, makeClaimRateLimiter } from "./machineRoutes";
import { DEVICE_CANNOT_MANAGE_ACCESS_MESSAGE, makeMachineRpcHandlers } from "./machineRpcHandlers";
import { matchAccessToken } from "./accessTokens";
import { CurrentWsDeviceAccess, CurrentWsSessionRole } from "../wsConnectionSessions";
import { MACHINE_WS_METHODS } from "@djl/contracts";
import { Cause, Effect, Exit } from "effect";

let baseDir: string;
beforeEach(() => {
  baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "djl-machine-access-"));
  resetMachineAccessStoresForTest();
});
afterEach(() => {
  resetMachineAccessStoresForTest();
  fs.rmSync(baseDir, { recursive: true, force: true });
});

const OWNER = "a".repeat(64);
const makeConfig = (authToken: string = OWNER) =>
  ({ baseDir, authToken, mode: "web", port: 3995, host: "100.64.1.2" }) as ServerConfigShape;

describe("MachineAccessStore", () => {
  it("trades a one-time code for a device token and keeps only hashes on disk", () => {
    const store = machineAccessStore(baseDir);
    const link = store.createLink("laptop");
    const claimed = store.claim(link.code, "Work laptop");
    expect(claimed).not.toBeNull();
    expect(store.claim(link.code, "again")).toBeNull();
    expect(store.matchToken(claimed!.token)).toBe(claimed!.deviceId);

    const file = servePaths(baseDir).devices;
    const raw = fs.readFileSync(file, "utf8");
    expect(raw).not.toContain(claimed!.token);
    expect(raw).not.toContain(link.code);
    if (process.platform !== "win32") expect(fs.statSync(file).mode & 0o777).toBe(0o600);

    // A fresh process reads the same devices back.
    const reloaded = new MachineAccessStore(file);
    expect(reloaded.matchToken(claimed!.token)).toBe(claimed!.deviceId);
    expect(reloaded.list().devices).toMatchObject([
      { id: claimed!.deviceId, label: "Work laptop" },
    ]);
  });

  it("expires unused links after an hour", () => {
    let now = 1_000;
    const store = new MachineAccessStore(servePaths(baseDir).devices, () => now);
    const link = store.createLink();
    expect(link.expiresAt).toBe(1_000 + ACCESS_LINK_TTL_MS);
    now += ACCESS_LINK_TTL_MS + 1;
    expect(store.list().links).toEqual([]);
    expect(store.claim(link.code, "late")).toBeNull();
  });

  it("revokes links and devices, and tells connections a device was revoked", () => {
    const store = machineAccessStore(baseDir);
    const unused = store.createLink();
    expect(store.revokeLink(unused.id)).toBe(true);
    expect(store.claim(unused.code, "x")).toBeNull();

    const claimed = store.claim(store.createLink().code, "phone")!;
    const revoked: string[] = [];
    store.onDeviceRevoked((id) => revoked.push(id));
    expect(store.revokeDevice(claimed.deviceId)).toBe(true);
    expect(revoked).toEqual([claimed.deviceId]);
    expect(store.matchToken(claimed.token)).toBeNull();
    expect(store.revokeDevice(claimed.deviceId)).toBe(false);
  });
});

describe("device tokens in the legacy token auth", () => {
  const url = (token?: string) =>
    new URL(`http://100.64.1.2:3995/ws${token ? `?token=${token}` : ""}`);

  it("accepts the owner token and live device tokens, and nothing else", () => {
    const config = makeConfig();
    const claimed = machineAccessStore(baseDir).claim(
      machineAccessStore(baseDir).createLink().code,
      "desk",
    )!;
    const remote = "100.64.9.9";
    expect(isLegacyTokenAuthorized({ config, url: url(OWNER), remoteAddress: remote })).toBe(true);
    expect(
      isLegacyTokenAuthorized({ config, url: url(claimed.token), remoteAddress: remote }),
    ).toBe(true);
    expect(
      isLegacyTokenAuthorized({ config, url: url("b".repeat(64)), remoteAddress: remote }),
    ).toBe(false);
    // With an owner token set, loopback alone is not enough.
    expect(isLegacyTokenAuthorized({ config, url: url(), remoteAddress: "127.0.0.1" })).toBe(false);

    machineAccessStore(baseDir).revokeDevice(claimed.deviceId);
    expect(
      isLegacyTokenAuthorized({ config, url: url(claimed.token), remoteAddress: remote }),
    ).toBe(false);
  });

  it("keeps the loopback rule when no owner token is set, and adds device tokens", () => {
    const config = { ...makeConfig(), authToken: undefined } as ServerConfigShape;
    const claimed = machineAccessStore(baseDir).claim(
      machineAccessStore(baseDir).createLink().code,
      "desk",
    )!;
    expect(isLegacyTokenAuthorized({ config, url: url(), remoteAddress: "127.0.0.1" })).toBe(true);
    expect(isLegacyTokenAuthorized({ config, url: url(), remoteAddress: "10.0.0.2" })).toBe(false);
    expect(
      isLegacyTokenAuthorized({ config, url: url(claimed.token), remoteAddress: "10.0.0.2" }),
    ).toBe(true);
  });
});

describe("origin checks for a desktop showing another machine", () => {
  const foreignOrigin = "http://127.0.0.1:6033";
  const requestUrl = (token?: string) =>
    new URL(`http://100.64.1.2:3995/ws${token ? `?token=${token}` : ""}`);

  it("lets a valid token through from any origin", () => {
    const config = makeConfig();
    const claimed = machineAccessStore(baseDir).claim(
      machineAccessStore(baseDir).createLink().code,
      "desk",
    )!;
    for (const token of [OWNER, claimed.token]) {
      expect(
        shouldRejectUntrustedRequestOrigin({
          rawOrigin: foreignOrigin,
          requestOrigin: "http://100.64.1.2:3995",
          config,
          requestUrl: requestUrl(token),
        }),
      ).toBe(false);
    }
  });

  it("keeps rejecting foreign origins without a valid token", () => {
    const config = makeConfig();
    for (const url of [requestUrl(), requestUrl("c".repeat(64))]) {
      expect(
        shouldRejectUntrustedRequestOrigin({
          rawOrigin: foreignOrigin,
          requestOrigin: "http://100.64.1.2:3995",
          config,
          requestUrl: url,
        }),
      ).toBe(true);
      expect(
        isTrustedAppOrigin({
          origin: "https://evil.example",
          requestOrigin: "http://100.64.1.2:3995",
          config,
          requestUrl: url,
        }),
      ).toBe(false);
    }
  });
});

describe("access links", () => {
  it("encode the endpoint, a working code and the machine name", () => {
    serveRuntime.set({ machineName: "vps-1" });
    try {
      const handlers = makeMachineHandlers(makeConfig());
      const created = handlers.createLink({ address: "100.64.1.2", label: "laptop" });
      const decoded = decodeMachineAccessLink(created.link);
      expect(decoded).toEqual({
        endpoint: "http://100.64.1.2:3995",
        code: expect.any(String),
        name: "vps-1",
      });
      expect(handlers.list().links).toMatchObject([{ id: created.id, label: "laptop" }]);
      expect(machineAccessStore(baseDir).claim(decoded!.code, "laptop")).not.toBeNull();

      const v6 = decodeMachineAccessLink(
        handlers.createLink({ address: "fd7a:115c:a1e0::5" }).link,
      );
      expect(v6?.endpoint).toBe("http://[fd7a:115c:a1e0::5]:3995");
      expect(() => handlers.createLink({ address: "http://x:1/" })).toThrow(/bare IP/);
    } finally {
      serveRuntime.set({ machineName: null });
    }
  });
});

describe("host capabilities", () => {
  const base = {
    machineName: "box",
    hostname: "box.local",
    arch: "x64",
    version: "1.0.0",
    phoneGatewayRunning: true,
  };

  it("describes a headless Linux serve machine", () => {
    expect(
      buildHostCapabilities({
        ...base,
        platform: "linux",
        mode: "web",
        serveMode: true,
        headless: true,
      }),
    ).toEqual({
      machineName: "box",
      hostname: "box.local",
      os: "linux",
      arch: "x64",
      version: "1.0.0",
      serveMode: true,
      headless: true,
      computerUse: false,
      dictation: false,
      localModels: false,
      phoneGateway: true,
    });
  });

  it("keeps Mac-only features on the Mac desktop and off without serve", () => {
    const mac = buildHostCapabilities({
      ...base,
      platform: "darwin",
      mode: "desktop",
      serveMode: false,
      headless: false,
    });
    expect(mac).toMatchObject({
      os: "darwin",
      computerUse: true,
      dictation: true,
      localModels: true,
      phoneGateway: false,
    });
    expect(
      buildHostCapabilities({
        ...base,
        platform: "freebsd",
        mode: "web",
        serveMode: true,
        headless: true,
      }).os,
    ).toBe("other");
  });
});

describe("access addresses", () => {
  const interfaces = {
    lo0: [{ address: "127.0.0.1", family: "IPv4", internal: true }],
    en0: [
      { address: "192.168.1.20", family: "IPv4", internal: false },
      { address: "fe80::1", family: "IPv6", internal: false },
    ],
    utun4: [{ address: "100.101.102.103", family: "IPv4", internal: false }],
    tailscale0: [{ address: "fd7a:115c:a1e0::9", family: "IPv6", internal: false }],
    eth1: [{ address: "203.0.113.5", family: "IPv4", internal: false }],
  } as unknown as ReturnType<typeof os.networkInterfaces>;

  it("lists Tailscale first, then LAN, public and loopback, without link-local", () => {
    expect(listAccessAddresses(interfaces).map((entry) => [entry.address, entry.kind])).toEqual([
      ["100.101.102.103", "tailscale"],
      ["fd7a:115c:a1e0::9", "tailscale"],
      ["192.168.1.20", "lan"],
      ["203.0.113.5", "public"],
      ["127.0.0.1", "loopback"],
    ]);
  });

  it("reports loopback-only machines as unreachable and a specific bind as the only address", () => {
    expect(buildAccessAddresses({ host: "127.0.0.1", port: 1, interfaces }).reachable).toBe(false);
    const bound = buildAccessAddresses({ host: "100.101.102.103", port: 2, interfaces });
    expect(bound.reachable).toBe(true);
    expect(bound.addresses.map((entry) => entry.address)).toEqual(["100.101.102.103"]);
    expect(buildAccessAddresses({ host: "0.0.0.0", port: 3, interfaces }).addresses).toHaveLength(
      5,
    );
  });
});

describe("claim rate limiter", () => {
  it("allows a few mistakes, then backs off, and forgets after a success", () => {
    let now = 0;
    const limiter = makeClaimRateLimiter(() => now);
    for (let i = 0; i < 3; i++) limiter.fail("ip");
    expect(limiter.retryAfterMs("ip")).toBe(0);
    limiter.fail("ip");
    expect(limiter.retryAfterMs("ip")).toBe(1_000);
    limiter.fail("ip");
    expect(limiter.retryAfterMs("ip")).toBe(2_000);
    now += 2_000;
    expect(limiter.retryAfterMs("ip")).toBe(0);
    limiter.succeed("ip");
    limiter.fail("ip");
    expect(limiter.retryAfterMs("ip")).toBe(0);
    expect(limiter.retryAfterMs("other")).toBe(0);
  });
});

describe("who may manage access", () => {
  const run = <A, E>(effect: Effect.Effect<A, E>, deviceAccess: boolean) =>
    Effect.runSyncExit(
      effect.pipe(
        Effect.provideService(CurrentWsSessionRole, "owner"),
        Effect.provideService(CurrentWsDeviceAccess, deviceAccess),
      ),
    );
  const failureMessage = (exit: Exit.Exit<unknown, unknown>) =>
    Exit.isFailure(exit) ? (Cause.squash(exit.cause) as Error).message : null;

  it("tells owner and device tokens apart", () => {
    const config = makeConfig();
    const claimed = machineAccessStore(baseDir).claim(
      machineAccessStore(baseDir).createLink().code,
      "desk",
    )!;
    const url = (token: string) => new URL(`http://h/ws?token=${token}`);
    expect(matchAccessToken(config, url(OWNER))).toEqual({ kind: "owner" });
    expect(matchAccessToken(config, url(claimed.token))).toEqual({
      kind: "device",
      deviceId: claimed.deviceId,
    });
    expect(matchAccessToken(config, url("d".repeat(64)))).toBeNull();
  });

  it("lets the owner token manage links and devices", () => {
    const handlers = makeMachineRpcHandlers(makeConfig());
    const created = run(
      handlers[MACHINE_WS_METHODS.accessCreateLink]({ address: "100.64.1.2" }),
      false,
    );
    expect(Exit.isSuccess(created)).toBe(true);
    const listed = run(handlers[MACHINE_WS_METHODS.accessList](), false);
    expect(Exit.isSuccess(listed) && listed.value.links).toHaveLength(1);
  });

  it("refuses link and device management over a device token, but keeps the rest", () => {
    const store = machineAccessStore(baseDir);
    const other = store.claim(store.createLink().code, "other")!;
    const handlers = makeMachineRpcHandlers(makeConfig());
    for (const exit of [
      run(handlers[MACHINE_WS_METHODS.accessCreateLink]({ address: "100.64.1.2" }), true),
      run(handlers[MACHINE_WS_METHODS.accessList](), true),
      run(handlers[MACHINE_WS_METHODS.accessRevokeLink]({ id: "x" }), true),
      run(handlers[MACHINE_WS_METHODS.accessRevokeDevice]({ id: other.deviceId }), true),
    ]) {
      expect(failureMessage(exit)).toContain(DEVICE_CANNOT_MANAGE_ACCESS_MESSAGE);
    }
    expect(store.list().devices.map((device) => device.id)).toContain(other.deviceId);
    expect(store.list().links).toEqual([]);
    expect(Exit.isSuccess(run(handlers[MACHINE_WS_METHODS.hostCapabilities](), true))).toBe(true);
    const pairing = run(handlers[MACHINE_WS_METHODS.phonePairing](), true);
    expect(Exit.isSuccess(pairing) && pairing.value.status).toBe("off");
    expect(Exit.isSuccess(run(handlers[MACHINE_WS_METHODS.accessAddresses](), true))).toBe(true);
  });

  it("keeps clients out of phone pairing", () => {
    const handlers = makeMachineRpcHandlers(makeConfig());
    const exit = Effect.runSyncExit(
      handlers[MACHINE_WS_METHODS.phonePairing]().pipe(
        Effect.provideService(CurrentWsSessionRole, "client"),
      ),
    );
    expect(Exit.isFailure(exit)).toBe(true);
  });

  it("only accepts the owner token on the CLI endpoint, never a device token", () => {
    const claimed = machineAccessStore(baseDir).claim(
      machineAccessStore(baseDir).createLink().code,
      "desk",
    )!;
    const check = (authorization: string | undefined, authToken: string | undefined = OWNER) =>
      isOwnerCliRequest({ authToken, authorization, remoteAddress: "127.0.0.1" });
    expect(check(`Bearer ${OWNER}`)).toBe(true);
    expect(check(`Bearer ${claimed.token}`)).toBe(false);
    expect(check(undefined)).toBe(false);
    // No owner token at all (desktop mode without one): loopback, as before.
    expect(
      isOwnerCliRequest({ authToken: undefined, authorization: undefined, remoteAddress: "::1" }),
    ).toBe(true);
  });
});
