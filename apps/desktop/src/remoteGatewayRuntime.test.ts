import { describe, expect, it } from "vitest";

import {
  createInitialRemoteGatewayState,
  normalizeRemoteRelayUrl,
  reduceRemoteGatewayChildMessage,
  resolveRemoteRelayUrl,
  remoteOpenScreenMenuAction,
} from "./remoteGatewayRuntime";

describe("remote gateway runtime", () => {
  it("uses the managed VPS relay without a manual bridge installation", () => {
    expect(resolveRemoteRelayUrl({ DJL_CLOUD_API_URL: "https://api-staging.slcor.com" })).toBe(
      "wss://api-staging.slcor.com/relay",
    );
    expect(resolveRemoteRelayUrl({})).toBe("wss://api.slcor.com/relay");
    expect(resolveRemoteRelayUrl({ DJL_CLOUD_API_URL: "http://127.0.0.1:8787" })).toBe(
      "ws://127.0.0.1:8787/relay",
    );
    expect(
      resolveRemoteRelayUrl({ DJL_CLOUD_API_URL: "https://user:secret@evil.test" }),
    ).toBeNull();
  });
  it("accepts only credential-free WebSocket relay URLs", () => {
    expect(normalizeRemoteRelayUrl(" wss://relay.djl.app/relay/ ")).toBe(
      "wss://relay.djl.app/relay",
    );
    expect(normalizeRemoteRelayUrl("ws://127.0.0.1:8787/relay")).toBe("ws://127.0.0.1:8787/relay");
    expect(normalizeRemoteRelayUrl("https://relay.djl.app/relay")).toBeNull();
    expect(normalizeRemoteRelayUrl("wss://user:secret@relay.djl.app/relay")).toBeNull();
    expect(normalizeRemoteRelayUrl("wss://relay.djl.app/relay?secret=x")).toBeNull();
  });

  it("prefers runtime configuration over packaged metadata", () => {
    expect(
      resolveRemoteRelayUrl(
        { DJL_REMOTE_RELAY_URL: "wss://dev.example/relay" },
        { djlRemoteRelayUrl: "wss://release.example/relay" },
      ),
    ).toBe("wss://dev.example/relay");
  });

  it("starts enabled automatically and reports missing release configuration", () => {
    expect(createInitialRemoteGatewayState({ enabled: true, relayUrl: null })).toMatchObject({
      enabled: true,
      configured: false,
      status: "unavailable",
      message: null,
    });
  });

  it("is configured in LAN mode by an address alone, with no relay", () => {
    expect(
      createInitialRemoteGatewayState({
        enabled: true,
        relayUrl: null,
        mode: "lan",
        lanAddress: "100.101.4.7",
        lanPort: 3775,
      }),
    ).toMatchObject({
      configured: true,
      status: "starting",
      mode: "lan",
      lanAddress: "100.101.4.7",
      lanEndpoint: "ws://100.101.4.7:3775",
    });
    expect(
      createInitialRemoteGatewayState({
        enabled: true,
        relayUrl: "wss://relay.djl.app/relay",
        mode: "lan",
        lanAddress: null,
        lanPort: 3775,
      }),
    ).toMatchObject({ configured: false, status: "unavailable", lanEndpoint: null });
  });

  it("reduces pairing and authenticated phone status without exposing secrets", () => {
    const initial = createInitialRemoteGatewayState({
      enabled: true,
      relayUrl: "wss://relay.djl.app/relay",
    });
    const paired = reduceRemoteGatewayChildMessage(initial, {
      type: "pairing",
      pairingCode: "ABC-123",
      pairingPayload: {
        v: 2,
        relay: "wss://relay.djl.app/relay",
        sessionId: "session-id",
        macDeviceId: "mac-id",
        macIdentityPublicKey: "public-key",
        expiresAt: 123456,
        displayName: "Toni's Mac",
      },
      relaySessionSecret: "must-not-cross-ipc",
    });
    const connected = reduceRemoteGatewayChildMessage(paired, {
      type: "status",
      status: {
        state: "running",
        connectionStatus: "connected",
        codexLaunchState: "connected",
        activeDevice: { connected: true, phoneFingerprint: "a1b2c3", deviceKind: "iphone" },
      },
    });
    expect(connected).toMatchObject({
      status: "connected",
      pairingCode: "ABC-123",
      computerName: "Toni's Mac",
      phoneFingerprint: "a1b2c3",
      phoneDeviceKind: "iphone",
    });
    expect(JSON.stringify(connected)).not.toContain("must-not-cross-ipc");
  });
});

it("preserves state identity for unchanged gateway status to avoid redundant renderer IPC", () => {
  const initial = createInitialRemoteGatewayState({
    enabled: true,
    relayUrl: "wss://relay.example/relay",
  });
  const message = { type: "status", status: { state: "running", connectionStatus: "connected" } };
  const ready = reduceRemoteGatewayChildMessage(initial, message);
  expect(reduceRemoteGatewayChildMessage(ready, message)).toBe(ready);
  const offline = reduceRemoteGatewayChildMessage(ready, {
    type: "status",
    status: { connectionStatus: "offline" },
  });
  expect(offline).not.toBe(ready);
  expect(offline.status).toBe("offline");
});

describe("remoteOpenScreenMenuAction", () => {
  it("builds the menu action for an AI account sign-in and MultiPost accounts", () => {
    expect(
      remoteOpenScreenMenuAction({
        type: "open-screen",
        screen: "aiAccountSignIn",
        provider: "codex",
        accountId: "work",
      }),
    ).toBe("remote-open-screen:screen=aiAccountSignIn&provider=codex&accountId=work");
    expect(
      remoteOpenScreenMenuAction({
        type: "open-screen",
        screen: "multipostAccounts",
        threadId: "t-1",
      }),
    ).toBe("remote-open-screen:screen=multipostAccounts&threadId=t-1");
    expect(
      remoteOpenScreenMenuAction({ type: "open-screen", screen: "plugin", pluginId: "semrush" }),
    ).toBe("remote-open-screen:screen=plugin&pluginId=semrush");
  });

  it("rejects anything else", () => {
    for (const message of [
      { type: "open-thread", screen: "aiAccountSignIn", provider: "codex" },
      { type: "open-screen", screen: "settings", provider: "codex" },
      { type: "open-screen", screen: "aiAccountSignIn", provider: "x".repeat(81) },
      { type: "open-screen", screen: "aiAccountSignIn", provider: "a b" },
      { type: "open-screen", screen: "multipostAccounts" },
      { type: "open-screen", screen: "plugin" },
      { type: "open-screen", screen: "plugin", pluginId: "../settings" },
      null,
    ])
      expect(remoteOpenScreenMenuAction(message)).toBeNull();
  });
});
