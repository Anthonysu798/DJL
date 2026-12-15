import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildGatewayEnv,
  DEFAULT_RELAY_URL,
  GATEWAY_EVENT_PREFIX,
  parseGatewayEventLine,
  PHONE_PAIRING_STARTING,
  reducePhonePairing,
  resolveGatewayEntry,
  resolveRelayUrl,
} from "./gateway";

const line = (event: unknown) => `${GATEWAY_EVENT_PREFIX}${JSON.stringify(event)}`;

describe("gateway event lines", () => {
  it("parses pairing and status events and ignores everything else", () => {
    expect(
      parseGatewayEventLine(
        line({ type: "pairing", pairingCode: "ABCD1234", expiresAt: 99, displayName: "vps" }),
      ),
    ).toEqual({ type: "pairing", pairingCode: "ABCD1234", expiresAt: 99, displayName: "vps" });
    expect(
      parseGatewayEventLine(
        line({
          type: "status",
          state: "running",
          connectionStatus: "connected",
          phoneConnected: true,
          deviceKind: "iphone",
        }),
      ),
    ).toMatchObject({
      type: "status",
      phoneConnected: true,
      deviceKind: "iphone",
      lastError: null,
    });
    expect(parseGatewayEventLine("[djl] relay connected")).toBeNull();
    expect(parseGatewayEventLine(`${GATEWAY_EVENT_PREFIX}{not json`)).toBeNull();
    expect(parseGatewayEventLine(line({ type: "pairing", pairingCode: "X" }))).toBeNull();
    expect(parseGatewayEventLine(line({ type: "other" }))).toBeNull();
  });

  it("turns events into phone pairing state", () => {
    const waiting = reducePhonePairing(PHONE_PAIRING_STARTING, {
      type: "pairing",
      pairingCode: "ABCD1234",
      expiresAt: 1_000,
      displayName: "vps",
    });
    expect(waiting).toMatchObject({
      status: "waiting",
      pairingCode: "ABCD1234",
      pairingExpiresAt: 1_000,
    });

    const status = {
      type: "status" as const,
      state: "running",
      connectionStatus: "connected",
      lastError: null,
      phonePaired: true,
      phoneConnected: true,
      deviceKind: "iphone",
    };
    const paired = reducePhonePairing(waiting, status);
    expect(paired).toMatchObject({ status: "paired", phoneName: "iphone" });
    expect(reducePhonePairing(paired, { ...status, phoneConnected: false })).toMatchObject({
      status: "waiting",
      phoneName: null,
    });
    expect(
      reducePhonePairing(waiting, { ...status, state: "error", lastError: "relay refused" }),
    ).toMatchObject({ status: "error", message: "relay refused" });
  });
});

describe("gateway launch", () => {
  it("finds serve-child.js in the bundle, or by walking up from the server", () => {
    const files = new Set([
      "/opt/djl/remote-gateway/bin/serve-child.js",
      "/repo/apps/remote-gateway/bin/serve-child.js",
    ]);
    const exists = (file: string) => files.has(file);
    expect(resolveGatewayEntry({ env: { DJL_BUNDLE_ROOT: "/opt/djl" }, exists })).toBe(
      "/opt/djl/remote-gateway/bin/serve-child.js",
    );
    expect(resolveGatewayEntry({ env: { DJL_BUNDLE_ROOT: "/missing" }, exists })).toBeNull();
    expect(resolveGatewayEntry({ env: {}, moduleDir: "/repo/apps/server/src/serve", exists })).toBe(
      "/repo/apps/remote-gateway/bin/serve-child.js",
    );
    expect(resolveGatewayEntry({ env: {}, moduleDir: "/repo/apps/server/dist", exists })).toBe(
      "/repo/apps/remote-gateway/bin/serve-child.js",
    );
  });

  it("the real repo has the entry next to the server", () => {
    expect(resolveGatewayEntry({ env: {} })).toBe(
      path.resolve(import.meta.dirname, "../../../remote-gateway/bin/serve-child.js"),
    );
  });

  it("lets the environment override the relay flag", () => {
    expect(resolveRelayUrl(undefined, {})).toBe(DEFAULT_RELAY_URL);
    expect(resolveRelayUrl("wss://flag/relay", {})).toBe("wss://flag/relay");
    expect(resolveRelayUrl("wss://flag/relay", { DJL_RELAY: "wss://env/relay" })).toBe(
      "wss://env/relay",
    );
    expect(
      resolveRelayUrl(undefined, { DJL_RELAY: "wss://a", DJL_REMOTE_RELAY_URL: "wss://b" }),
    ).toBe("wss://b");
  });

  it("points the gateway at this backend with the owner token and turns desktop features off", () => {
    const env = buildGatewayEnv({
      baseEnv: { PATH: "/usr/bin" },
      host: "0.0.0.0",
      port: 3995,
      ownerToken: "tok",
      relayUrl: DEFAULT_RELAY_URL,
      baseDir: "/home/u/.djl",
      machineName: "vps",
      version: "1.0.0",
      composerBuiltInsFile: null,
    });
    expect(env).toMatchObject({
      PATH: "/usr/bin",
      DJL_ELECTRON_BACKEND_ENDPOINT: "ws://127.0.0.1:3995/?token=tok",
      DJL_RELAY: DEFAULT_RELAY_URL,
      DJL_REMOTE_MODE: "relay",
      DJL_DEVICE_STATE_DIR: "/home/u/.djl/remote",
      DJL_DEVICE_STATE_KEYCHAIN_MOCK_FILE: "/home/u/.djl/remote/identity-mirror.json",
      DJL_BRIDGE_DISPLAY_NAME: "vps",
      DJL_SERVE: "1",
      DJL_DESKTOP_IPC_ENABLED: "0",
      DJL_DESKTOP_IPC_LIVE_SYNC: "0",
      DJL_REMOTE_THREAD_SCOPE_ENABLED: "0",
      DJL_REFRESH_ENABLED: "0",
      DJL_KEEP_MAC_AWAKE: "0",
    });
    expect(
      buildGatewayEnv({
        baseEnv: {},
        host: "fd7a:115c:a1e0::5",
        port: 1,
        ownerToken: "t",
        relayUrl: "wss://r",
        baseDir: "/b",
        machineName: "m",
        version: "v",
        composerBuiltInsFile: null,
      }).DJL_ELECTRON_BACKEND_ENDPOINT,
    ).toBe("ws://[fd7a:115c:a1e0::5]:1/?token=t");
  });
});
